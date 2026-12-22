import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  DISH_UNIT_PRICE_FR,
  isProviderId,
  type MenuItem,
  type WeekdayKey,
} from '../data/menuData';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  type AdminOrderRecord,
  type AdminOrderStatus,
  type AdminOrderType,
  type AutoVerificationStatus,
  BLUEPRINT_LIMITS,
  type CatalogDishForVerification,
  extractProviderFromNotes,
} from '../utils/restaurantLogic';

export interface FirestoreDishRecord extends CatalogDishForVerification {
  category: 'Plats';
  active: boolean;
  updatedAt: string;
}

export interface CreateReservationInput {
  reference: string;
  type: 'plat' | 'plateau';
  ownerUid: string;
  ownerEmail: string;
  customerName: string;
  employeeId: string;
  departmentOrLocation: string;
  day?: WeekdayKey;
  scheduleLabel: string;
  dishId: string;
  dishIds: string[];
  summary: string;
  itemCount: number;
  autoVerificationStatus: AutoVerificationStatus;
  notes?: string;
}

function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function sanitizeReference(value: string): string {
  const cleaned = value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '-');
  if (cleaned.length >= 4 && cleaned.length <= BLUEPRINT_LIMITS.referenceMaxLength) {
    return cleaned;
  }
  return `CNX-${Date.now().toString(36).toUpperCase()}`.slice(
    0,
    BLUEPRINT_LIMITS.referenceMaxLength
  );
}

function sanitizeDishId(value: string): string {
  const cleaned = value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
  if (cleaned.length >= 2 && cleaned.length <= BLUEPRINT_LIMITS.dishIdMaxLength) {
    return cleaned;
  }
  return 'plat-campus';
}

function sanitizeEmployeeId(value: string): string {
  const cleaned = value.trim().toUpperCase().replace(/[^A-Za-z0-9-]/g, '');
  if (
    cleaned.length >= BLUEPRINT_LIMITS.employeeIdMinLength &&
    cleaned.length <= BLUEPRINT_LIMITS.employeeIdMaxLength
  ) {
    return cleaned;
  }
  return 'CNX-0000';
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function mapDocToReservation(id: string, data: Record<string, unknown>): AdminOrderRecord {
  const rawType = data.type;
  const type: AdminOrderType =
    rawType === 'plat' || rawType === 'plateau' || rawType === 'table' || rawType === 'traiteur'
      ? rawType
      : 'plat';

  const rawStatus = data.status;
  const status: AdminOrderStatus =
    rawStatus === 'en_attente' ||
    rawStatus === 'en_preparation' ||
    rawStatus === 'prete' ||
    rawStatus === 'servie' ||
    rawStatus === 'annulee'
      ? rawStatus
      : 'en_attente';

  const rawAutoStatus = data.autoVerificationStatus;
  const autoVerificationStatus: AutoVerificationStatus | undefined =
    rawAutoStatus === 'verifie' ||
    rawAutoStatus === 'alerte_allergene' ||
    rawAutoStatus === 'anomalie'
      ? rawAutoStatus
      : undefined;

  const dishIds = Array.isArray(data.dishIds)
    ? data.dishIds.filter((entry): entry is string => typeof entry === 'string')
    : undefined;

  const itemCount = typeof data.itemCount === 'number' ? data.itemCount : 1;
  const derivedTotal =
    typeof data.totalTTC === 'number'
      ? data.totalTTC
      : type === 'plat' || type === 'plateau'
        ? itemCount * DISH_UNIT_PRICE_FR
        : undefined;

  const notes = typeof data.notes === 'string' ? data.notes : undefined;
  const providerId = isProviderId(data.providerId)
    ? data.providerId
    : extractProviderFromNotes(notes);

  return {
    reference: typeof data.reference === 'string' ? data.reference : id,
    type,
    status,
    customerName: typeof data.customerName === 'string' ? data.customerName : 'Collaborateur',
    employeeId: typeof data.employeeId === 'string' ? data.employeeId : undefined,
    email: typeof data.ownerEmail === 'string' ? data.ownerEmail : undefined,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    ownerEmail: typeof data.ownerEmail === 'string' ? data.ownerEmail : undefined,
    departmentOrLocation:
      typeof data.departmentOrLocation === 'string' ? data.departmentOrLocation : undefined,
    providerId,
    day: typeof data.day === 'string' ? (data.day as WeekdayKey) : undefined,
    scheduleLabel: typeof data.scheduleLabel === 'string' ? data.scheduleLabel : '',
    dishId: typeof data.dishId === 'string' ? data.dishId : dishIds?.[0],
    dishIds,
    summary: typeof data.summary === 'string' ? data.summary : '',
    itemCount,
    totalTTC: derivedTotal,
    notes,
    autoVerificationStatus,
    adminVerified: typeof data.adminVerified === 'boolean' ? data.adminVerified : false,
    verifiedByEmail: typeof data.verifiedByEmail === 'string' ? data.verifiedByEmail : undefined,
    createdAt: timestampToIso(data.createdAt),
  };
}

export async function checkIsUserAdmin(
  uid: string,
  email: string | null,
  emailVerified: boolean
): Promise<boolean> {
  if (!uid || !emailVerified) return false;
  if (email && email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase()) {
    return true;
  }

  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function syncDishCatalogToFirestore(catalog: MenuItem[]): Promise<void> {
  const path = 'dishes';
  try {
    const batch = writeBatch(db);
    for (const item of catalog) {
      const safeId = sanitizeDishId(item.id);
      const dishRef = doc(db, 'dishes', safeId);
      batch.set(dishRef, {
        id: safeId,
        name: clampString(item.name, 140),
        category: 'Plats',
        allergens: item.allergens.slice(0, 10).map((a) => clampString(a, 60)),
        hasAllergens: Boolean(item.hasAllergens),
        availableDays: item.availableDays.slice(0, 5),
        active: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToActiveDishes(
  onData: (dishes: FirestoreDishRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'dishes';
  const q = query(collection(db, 'dishes'), where('active', '==', true), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: FirestoreDishRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: typeof data.id === 'string' ? data.id : docSnap.id,
          name: typeof data.name === 'string' ? data.name : docSnap.id,
          category: 'Plats',
          allergens: Array.isArray(data.allergens)
            ? data.allergens.filter((a): a is string => typeof a === 'string')
            : [],
          hasAllergens: Boolean(data.hasAllergens),
          availableDays: Array.isArray(data.availableDays)
            ? (data.availableDays as WeekdayKey[])
            : [],
          active: data.active !== false,
          updatedAt: timestampToIso(data.updatedAt),
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribeToUserReservations(
  uid: string,
  onData: (orders: AdminOrderRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'reservations';
  const q = query(collection(db, 'reservations'), where('ownerUid', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((docSnap) => mapDocToReservation(docSnap.id, docSnap.data()))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribeToAllReservations(
  onData: (orders: AdminOrderRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'reservations';
  const q = query(collection(db, 'reservations'), orderBy('createdAt', 'desc'), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((docSnap) =>
        mapDocToReservation(docSnap.id, docSnap.data())
      );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function createReservationInDb(input: CreateReservationInput): Promise<void> {
  const reference = sanitizeReference(input.reference);
  const path = `reservations/${reference}`;

  const safeDishIds = (input.dishIds.length > 0 ? input.dishIds : [input.dishId])
    .slice(0, BLUEPRINT_LIMITS.dishIdsMaxItems)
    .map(sanitizeDishId);

  const safePrimaryDishId = sanitizeDishId(input.dishId || safeDishIds[0]);

  const payload: Record<string, unknown> = {
    reference,
    type: input.type,
    status: 'en_attente',
    ownerUid: clampString(input.ownerUid, 128),
    ownerEmail: clampString(input.ownerEmail, BLUEPRINT_LIMITS.emailMaxLength),
    customerName: clampString(input.customerName, BLUEPRINT_LIMITS.customerNameMaxLength),
    employeeId: sanitizeEmployeeId(input.employeeId),
    departmentOrLocation: clampString(
      input.departmentOrLocation,
      BLUEPRINT_LIMITS.departmentMaxLength
    ),
    scheduleLabel: clampString(input.scheduleLabel, BLUEPRINT_LIMITS.scheduleLabelMaxLength),
    dishId: safePrimaryDishId,
    dishIds: safeDishIds,
    summary: clampString(input.summary, BLUEPRINT_LIMITS.summaryMaxLength),
    itemCount: Math.max(
      1,
      Math.min(BLUEPRINT_LIMITS.itemCountMax, Math.round(input.itemCount || 1))
    ),
    autoVerificationStatus: input.autoVerificationStatus,
    adminVerified: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.day && input.day.length >= 5 && input.day.length <= 20) {
    payload.day = input.day;
  }

  if (input.notes && input.notes.trim().length > 0) {
    payload.notes = clampString(input.notes, BLUEPRINT_LIMITS.notesMaxLength);
  }

  try {
    await setDoc(doc(db, 'reservations', reference), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateReservationVerificationOrStatusInDb(
  reference: string,
  updates: {
    status?: AdminOrderStatus;
    autoVerificationStatus?: AutoVerificationStatus;
    adminVerified?: boolean;
    verifiedByEmail?: string;
    notes?: string;
  }
): Promise<void> {
  const safeRef = sanitizeReference(reference);
  const path = `reservations/${safeRef}`;

  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.status !== undefined) {
    payload.status = updates.status;
  }
  if (updates.autoVerificationStatus !== undefined) {
    payload.autoVerificationStatus = updates.autoVerificationStatus;
  }
  if (updates.adminVerified !== undefined) {
    payload.adminVerified = Boolean(updates.adminVerified);
  }
  if (updates.verifiedByEmail && updates.verifiedByEmail.trim().length > 0) {
    payload.verifiedByEmail = clampString(
      updates.verifiedByEmail,
      BLUEPRINT_LIMITS.emailMaxLength
    );
  }
  if (updates.notes !== undefined && updates.notes.trim().length > 0) {
    payload.notes = clampString(updates.notes, BLUEPRINT_LIMITS.notesMaxLength);
  }

  try {
    await updateDoc(doc(db, 'reservations', safeRef), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReservationInDb(reference: string): Promise<void> {
  const safeRef = sanitizeReference(reference);
  const path = `reservations/${safeRef}`;

  try {
    await deleteDoc(doc(db, 'reservations', safeRef));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
