import {
  DISH_UNIT_PRICE_FR,
  type DietaryFilter,
  getProviderName,
  isProviderId,
  type MenuCategory,
  type MenuItem,
  PROVIDERS,
  type ProviderId,
  WEEKDAYS,
  type WeekdayKey,
} from '../data/menuData';
import { resolveOrderWeekTraceability } from './weeklyDateUtils';

export const BLUEPRINT_LIMITS = {
  referenceMaxLength: 40,
  referencePattern: /^[A-Z0-9-]+$/,
  customerNameMaxLength: 120,
  employeeIdMinLength: 4,
  employeeIdMaxLength: 16,
  employeeIdPattern: /^[A-Za-z0-9-]+$/,
  departmentMaxLength: 140,
  scheduleLabelMaxLength: 120,
  dishIdMaxLength: 64,
  dishIdPattern: /^[a-z0-9-]+$/,
  dishIdsMaxItems: 15,
  summaryMaxLength: 500,
  notesMaxLength: 400,
  emailMaxLength: 160,
  itemCountMax: 50,
} as const;

export interface CartItem {
  cartKey: string;
  item: MenuItem;
  optionLabel: string;
  unitPrice: number;
  quantity: number;
}

export interface CartTotals {
  itemCount: number;
  subtotalHT: number;
  tva: number;
  totalTTC: number;
}

export interface MenuFilterCriteria {
  day?: WeekdayKey | 'Toute la semaine';
  category: MenuCategory | 'Tous';
  dietary: DietaryFilter;
  search: string;
}

export interface OrderFormInput {
  employeeId: string;
  fullName: string;
  email: string;
  department: string;
  provider?: string;
  timeSlot: string;
}

export const TRAY_COUNT_OPTIONS = [1, 2, 3, 4, 5] as const;

export interface QuickMealBookingInput {
  employeeId: string;
  day: WeekdayKey;
  timeSlot: string;
  dishId: string;
  trayCount?: number;
  providerId?: ProviderId;
}

export interface EmployeeMealOrderRecord {
  reference: string;
  employeeId: string;
  day: WeekdayKey;
  weekDateLabel?: string;
  timeSlot: string;
  dishId: string;
  dishName: string;
  trayCount: number;
  providerId?: ProviderId;
  unitPrice: number;
  allergens: string[];
  autoVerificationStatus?: AutoVerificationStatus;
  adminVerified?: boolean;
  createdAt: string;
}

export interface BookingFormInput {
  mode: 'table' | 'catering';
  fullName: string;
  email: string;
  guests: number | string;
  date: string;
  formulaOrSlot: string;
  notes?: string;
}

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterMenuItems(items: MenuItem[], criteria: MenuFilterCriteria): MenuItem[] {
  const query = normalizeText(criteria.search);

  return items.filter((item) => {
    if (criteria.day && criteria.day !== 'Toute la semaine') {
      if (!item.availableDays.includes(criteria.day)) {
        return false;
      }
    }

    if (criteria.category !== 'Tous' && item.category !== criteria.category) {
      return false;
    }

    if (criteria.dietary === 'vegetarian' && !item.vegetarian) {
      return false;
    }

    if (criteria.dietary === 'gluten-free' && !item.glutenFree) {
      return false;
    }

    if (criteria.dietary === 'no-allergens' && item.hasAllergens) {
      return false;
    }

    if (query.length > 0) {
      const haystack = normalizeText(
        `${item.name} ${item.description} ${item.provenance} ${item.category} ${item.allergens.join(' ')}`
      );
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });
}

export function buildCartKey(itemId: string, optionLabel: string): string {
  return `${itemId}::${optionLabel}`;
}

export function addItemToCart(
  cart: CartItem[],
  item: MenuItem,
  selectedOptionLabel?: string
): CartItem[] {
  const matchedOption =
    item.options?.find((opt) => opt.label === selectedOptionLabel) ?? item.options?.[0];
  const optionLabel = matchedOption ? matchedOption.label : 'Standard';
  const unitPrice = Number((item.price + (matchedOption?.priceDelta ?? 0)).toFixed(2));
  const cartKey = buildCartKey(item.id, optionLabel);

  const existingIndex = cart.findIndex((entry) => entry.cartKey === cartKey);
  if (existingIndex === -1) {
    return [
      ...cart,
      {
        cartKey,
        item,
        optionLabel,
        unitPrice,
        quantity: 1,
      },
    ];
  }

  return cart.map((entry, idx) =>
    idx === existingIndex ? { ...entry, quantity: entry.quantity + 1 } : entry
  );
}

export function updateCartItemQuantity(
  cart: CartItem[],
  cartKey: string,
  delta: number
): CartItem[] {
  return cart
    .map((entry) =>
      entry.cartKey === cartKey ? { ...entry, quantity: entry.quantity + delta } : entry
    )
    .filter((entry) => entry.quantity > 0);
}

export function removeCartItem(cart: CartItem[], cartKey: string): CartItem[] {
  return cart.filter((entry) => entry.cartKey !== cartKey);
}

export function calculateCartTotals(cart: CartItem[]): CartTotals {
  const itemCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);
  const totalTTC = Math.round(
    cart.reduce((sum, entry) => sum + entry.unitPrice * entry.quantity, 0)
  );
  const subtotalHT = totalTTC;
  const tva = 0;

  return {
    itemCount,
    subtotalHT,
    tva,
    totalTTC,
  };
}

export function formatFrancs(amount: number): string {
  return `${Math.round(amount)} fr`;
}

export function computeReservedDishesTotal(
  orders: Array<{
    itemCount?: number;
    unitPrice?: number;
    totalTTC?: number;
    status?: AdminOrderStatus;
    type?: AdminOrderType;
  }>
): number {
  let total = 0;
  for (const order of orders) {
    if (order.status === 'annulee') continue;
    if (order.type === 'table' || order.type === 'traiteur') continue;
    if (typeof order.totalTTC === 'number') {
      total += order.totalTTC;
      continue;
    }
    const count = typeof order.itemCount === 'number' && order.itemCount > 0 ? order.itemCount : 1;
    const unitPrice =
      typeof order.unitPrice === 'number' && order.unitPrice > 0
        ? order.unitPrice
        : DISH_UNIT_PRICE_FR;
    total += count * unitPrice;
  }
  return Math.round(total);
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPLOYEE_ID_REGEX = /^[A-Za-z0-9-]{4,16}$/;

export function isValidEmployeeId(value: string): boolean {
  return EMPLOYEE_ID_REGEX.test(value.trim());
}

export function extractProviderFromNotes(notes?: string): ProviderId | undefined {
  if (!notes) return undefined;
  const normalized = normalizeText(notes);
  for (const provider of PROVIDERS) {
    if (
      normalized.includes(normalizeText(`prestataire : ${provider.name}`)) ||
      normalized.includes(normalizeText(`prestataire: ${provider.name}`)) ||
      normalized.includes(normalizeText(`prestataire : ${provider.id}`))
    ) {
      return provider.id;
    }
  }
  return undefined;
}

export function validateQuickMealBooking(
  input: QuickMealBookingInput
): FieldErrors<'employeeId' | 'day' | 'timeSlot' | 'dishId' | 'trayCount' | 'providerId'> {
  const errors: FieldErrors<
    'employeeId' | 'day' | 'timeSlot' | 'dishId' | 'trayCount' | 'providerId'
  > = {};

  if (!isValidEmployeeId(input.employeeId)) {
    errors.employeeId =
      'Identifiant employé requis (4 à 16 caractères alphanumériques, ex. : 12549).';
  }

  if (!input.day) {
    errors.day = 'Sélectionnez un jour de la semaine.';
  }

  if (!input.timeSlot.trim()) {
    errors.timeSlot = 'Sélectionnez un créneau horaire.';
  }

  if (!input.dishId.trim()) {
    errors.dishId = 'Sélectionnez un plat au menu.';
  }

  if (
    input.trayCount !== undefined &&
    (!Number.isInteger(input.trayCount) || input.trayCount < 1 || input.trayCount > 5)
  ) {
    errors.trayCount = 'Sélectionnez un nombre de plateaux entre 1 et 5.';
  }

  if (input.providerId !== undefined && !isProviderId(input.providerId)) {
    errors.providerId = 'Sélectionnez un prestataire valide.';
  }

  return errors;
}

export function validateOrderForm(
  input: OrderFormInput
): FieldErrors<'employeeId' | 'fullName' | 'email' | 'department' | 'provider' | 'timeSlot'> {
  const errors: FieldErrors<
    'employeeId' | 'fullName' | 'email' | 'department' | 'provider' | 'timeSlot'
  > = {};

  if (!isValidEmployeeId(input.employeeId)) {
    errors.employeeId = 'Identifiant employé invalide (ex. : 12549).';
  }

  if (input.fullName.trim().length < 2) {
    errors.fullName = 'Veuillez saisir votre nom complet (2 caractères minimum).';
  }

  if (!EMAIL_REGEX.test(input.email.trim())) {
    errors.email = 'Veuillez saisir une adresse e-mail professionnelle valide.';
  }

  if (input.department.trim().length < 2) {
    errors.department = 'Indiquez votre service ou numéro de salle (ex. Marketing · Bât. B).';
  }

  if (input.provider !== undefined && !isProviderId(input.provider.trim())) {
    errors.provider = 'Sélectionnez un prestataire valide.';
  }

  if (!input.timeSlot.trim()) {
    errors.timeSlot = 'Sélectionnez un créneau de retrait.';
  }

  return errors;
}

export function validateBookingForm(
  input: BookingFormInput
): FieldErrors<'fullName' | 'email' | 'guests' | 'date' | 'formulaOrSlot'> {
  const errors: FieldErrors<'fullName' | 'email' | 'guests' | 'date' | 'formulaOrSlot'> = {};

  if (input.fullName.trim().length < 2) {
    errors.fullName = 'Veuillez saisir le nom du contact ou de l’équipe.';
  }

  if (!EMAIL_REGEX.test(input.email.trim())) {
    errors.email = 'Adresse e-mail professionnelle requise (ex. nom@concentrix.com).';
  }

  const parsedGuests = Number(input.guests);
  const maxGuests = input.mode === 'table' ? 24 : 250;
  if (!Number.isInteger(parsedGuests) || parsedGuests < 1 || parsedGuests > maxGuests) {
    errors.guests =
      input.mode === 'table'
        ? 'Indiquez entre 1 et 24 convives pour une réservation de table.'
        : 'Indiquez entre 1 et 250 convives pour un devis traiteur.';
  }

  if (!input.date.trim()) {
    errors.date = 'Sélectionnez une date souhaitée.';
  }

  if (!input.formulaOrSlot.trim()) {
    errors.formulaOrSlot =
      input.mode === 'table'
        ? 'Choisissez un créneau horaire.'
        : 'Choisissez une formule traiteur.';
  }

  return errors;
}

export function generateReferenceCode(prefix: string, seedNumber: number): string {
  const padded = String(Math.abs(seedNumber) % 10000).padStart(4, '0');
  return `${prefix}-2026-${padded}`;
}

export type AdminOrderType = 'plateau' | 'plat' | 'table' | 'traiteur';

export type AdminOrderStatus =
  | 'en_attente'
  | 'en_preparation'
  | 'prete'
  | 'servie'
  | 'annulee';

export interface AdminOrderLineItem {
  name: string;
  optionLabel: string;
  quantity: number;
  unitPrice: number;
}

export type AutoVerificationStatus = 'verifie' | 'alerte_allergene' | 'anomalie';

export interface VerificationReport {
  autoStatus: AutoVerificationStatus;
  dishIdentified: boolean;
  dayMatched: boolean;
  badgeValid: boolean;
  noDuplicate: boolean;
  allergens: string[];
  details: string[];
}

export const AUTO_VERIFICATION_LABELS: Record<AutoVerificationStatus, string> = {
  verifie: 'Vérifié auto',
  alerte_allergene: 'Allergènes signalés',
  anomalie: 'Anomalie détectée',
};

export interface AdminOrderRecord {
  reference: string;
  type: AdminOrderType;
  status: AdminOrderStatus;
  customerName: string;
  employeeId?: string;
  email?: string;
  ownerUid?: string;
  ownerEmail?: string;
  departmentOrLocation?: string;
  providerId?: ProviderId;
  day?: WeekdayKey;
  scheduleLabel: string;
  dishId?: string;
  dishIds?: string[];
  summary: string;
  itemCount: number;
  totalTTC?: number;
  notes?: string;
  items?: AdminOrderLineItem[];
  autoVerificationStatus?: AutoVerificationStatus;
  adminVerified?: boolean;
  verifiedByEmail?: string;
  createdAt: string;
}

export const ORDER_TYPE_LABELS: Record<AdminOrderType, string> = {
  plateau: 'Plateau',
  plat: 'Plat semaine',
  table: 'Table',
  traiteur: 'Traiteur',
};

export const ORDER_STATUS_LABELS: Record<AdminOrderStatus, string> = {
  en_attente: 'En attente',
  en_preparation: 'En préparation',
  prete: 'Prête',
  servie: 'Servie',
  annulee: 'Annulée',
};

export const INITIAL_ADMIN_ORDERS: AdminOrderRecord[] = [
  {
    reference: 'CNX-2026-0412',
    type: 'plateau',
    status: 'en_preparation',
    customerName: 'Claire Moreau',
    employeeId: 'CNX-4821',
    email: 'claire.moreau@concentrix.com',
    departmentOrLocation: 'Design · Bât. A',
    scheduleLabel: '12h15 – 12h45',
    dishId: 'thiep',
    dishIds: ['thiep'],
    summary: 'THIEP — Thiéboudienne au poisson',
    itemCount: 1,
    totalTTC: DISH_UNIT_PRICE_FR,
    autoVerificationStatus: 'alerte_allergene',
    adminVerified: true,
    items: [
      {
        name: 'THIEP — Thiéboudienne au poisson',
        optionLabel: 'THIEP rouge traditionnel',
        quantity: 1,
        unitPrice: DISH_UNIT_PRICE_FR,
      },
    ],
    createdAt: '2026-12-07T09:18:00.000Z',
  },
  {
    reference: 'EMP-2026-0115',
    type: 'plat',
    status: 'prete',
    customerName: 'Moussa Diagne',
    employeeId: 'CNX-3109',
    departmentOrLocation: 'Comptoir Atrium',
    day: 'Lundi',
    scheduleLabel: 'Lundi · 12h45 – 13h15',
    dishId: 'mafe',
    dishIds: ['mafe'],
    summary: 'MAFE — Bœuf mijoté à l’arachide',
    itemCount: 1,
    totalTTC: DISH_UNIT_PRICE_FR,
    autoVerificationStatus: 'alerte_allergene',
    adminVerified: true,
    createdAt: '2026-12-07T08:45:00.000Z',
  },
  {
    reference: 'TR-2026-0116',
    type: 'traiteur',
    status: 'en_attente',
    customerName: 'Sophie Laurent',
    email: 'sophie.laurent@concentrix.com',
    departmentOrLocation: 'Salle Bâtiment C · 3e étage',
    scheduleLabel: '2026-12-10 · Plateaux Bento Réunion',
    summary: 'Plateaux Bento Réunion (Livraison en salle) · 24 convives',
    itemCount: 24,
    notes: '2 plateaux sans gluten et 4 options végétariennes.',
    createdAt: '2026-12-07T08:12:00.000Z',
  },
  {
    reference: 'RES-2026-0117',
    type: 'table',
    status: 'servie',
    customerName: 'Marc Delacroix',
    email: 'marc.delacroix@concentrix.com',
    departmentOrLocation: 'Salons Privés Direction',
    scheduleLabel: '2026-12-07 · 12h15 – 12h45',
    summary: 'Table d’équipe · 6 convives',
    itemCount: 6,
    notes: 'Accueil partenaire client.',
    createdAt: '2026-12-06T16:30:00.000Z',
  },
  {
    reference: 'CNX-2026-0408',
    type: 'plateau',
    status: 'servie',
    customerName: 'Inès Benali',
    employeeId: 'CNX-5920',
    email: 'ines.benali@concentrix.com',
    departmentOrLocation: 'Relations Clients · Bât. B',
    scheduleLabel: '11h45 – 12h15',
    dishId: 'yassa',
    dishIds: ['yassa'],
    summary: 'YASSA — Poulet mariné citron vert & oignons',
    itemCount: 1,
    totalTTC: DISH_UNIT_PRICE_FR,
    autoVerificationStatus: 'alerte_allergene',
    adminVerified: true,
    items: [
      {
        name: 'YASSA — Poulet mariné citron vert & oignons',
        optionLabel: 'Poulet Yassa & riz jasmin',
        quantity: 1,
        unitPrice: DISH_UNIT_PRICE_FR,
      },
    ],
    createdAt: '2026-12-06T11:10:00.000Z',
  },
];

export interface AdminOrderFilterCriteria {
  type: AdminOrderType | 'all';
  status: AdminOrderStatus | 'all';
  weekKey?: string | 'all';
  providerId?: ProviderId | 'all';
  search: string;
}

export interface AdminOrderStats {
  totalOrders: number;
  pendingCount: number;
  inProgressOrReadyCount: number;
  servedCount: number;
  cancelledCount: number;
  totalRevenueTTC: number;
}

export function filterAdminOrders(
  orders: AdminOrderRecord[],
  criteria: AdminOrderFilterCriteria
): AdminOrderRecord[] {
  const query = normalizeText(criteria.search);

  return orders.filter((order) => {
    if (criteria.type !== 'all' && order.type !== criteria.type) {
      return false;
    }

    if (criteria.status !== 'all' && order.status !== criteria.status) {
      return false;
    }

    const resolvedProviderId = order.providerId ?? extractProviderFromNotes(order.notes);
    if (criteria.providerId && criteria.providerId !== 'all') {
      if (resolvedProviderId !== criteria.providerId) {
        return false;
      }
    }

    if (criteria.weekKey && criteria.weekKey !== 'all') {
      const trace = resolveOrderWeekTraceability(order.scheduleLabel, order.createdAt);
      if (trace.weekKey !== criteria.weekKey) {
        return false;
      }
    }

    if (query.length > 0) {
      const trace = resolveOrderWeekTraceability(order.scheduleLabel, order.createdAt);
      const haystack = normalizeText(
        [
          order.reference,
          order.customerName,
          order.employeeId ?? '',
          order.email ?? '',
          order.departmentOrLocation ?? '',
          resolvedProviderId ? getProviderName(resolvedProviderId) : '',
          order.scheduleLabel,
          trace.compactLabel,
          order.summary,
          order.notes ?? '',
        ].join(' ')
      );
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });
}

export function computeAdminOrderStats(orders: AdminOrderRecord[]): AdminOrderStats {
  let pendingCount = 0;
  let inProgressOrReadyCount = 0;
  let servedCount = 0;
  let cancelledCount = 0;

  for (const order of orders) {
    if (order.status === 'en_attente') pendingCount += 1;
    else if (order.status === 'en_preparation' || order.status === 'prete')
      inProgressOrReadyCount += 1;
    else if (order.status === 'servie') servedCount += 1;
    else if (order.status === 'annulee') cancelledCount += 1;
  }

  return {
    totalOrders: orders.length,
    pendingCount,
    inProgressOrReadyCount,
    servedCount,
    cancelledCount,
    totalRevenueTTC: computeReservedDishesTotal(orders),
  };
}

export type OrderChartDayLabel = WeekdayKey | 'Week-end';

export interface OrdersByDayChartDatum {
  day: OrderChartDayLabel;
  shortDay: string;
  en_attente: number;
  en_preparation: number;
  prete: number;
  servie: number;
  annulee: number;
  total: number;
}

const SHORT_DAY_LABELS: Record<OrderChartDayLabel, string> = {
  Lundi: 'Lun',
  Mardi: 'Mar',
  Mercredi: 'Mer',
  Jeudi: 'Jeu',
  Vendredi: 'Ven',
  'Week-end': 'W-E',
};

const JS_DAY_TO_LABEL: Record<number, OrderChartDayLabel> = {
  0: 'Week-end',
  1: 'Lundi',
  2: 'Mardi',
  3: 'Mercredi',
  4: 'Jeudi',
  5: 'Vendredi',
  6: 'Week-end',
};

export function resolveOrderWeekday(
  order: Pick<AdminOrderRecord, 'day' | 'scheduleLabel' | 'createdAt'>
): OrderChartDayLabel {
  if (order.day && WEEKDAYS.includes(order.day)) {
    return order.day;
  }

  const normalizedSchedule = normalizeText(order.scheduleLabel ?? '');
  for (const weekday of WEEKDAYS) {
    if (normalizedSchedule.includes(normalizeText(weekday))) {
      return weekday;
    }
  }

  const createdDate = new Date(order.createdAt);
  if (!Number.isNaN(createdDate.getTime())) {
    return JS_DAY_TO_LABEL[createdDate.getUTCDay()] ?? 'Lundi';
  }

  return 'Lundi';
}

export function buildOrdersByDayAndStatusChartData(
  orders: AdminOrderRecord[]
): OrdersByDayChartDatum[] {
  const buckets = new Map<OrderChartDayLabel, OrdersByDayChartDatum>();

  for (const weekday of WEEKDAYS) {
    buckets.set(weekday, {
      day: weekday,
      shortDay: SHORT_DAY_LABELS[weekday],
      en_attente: 0,
      en_preparation: 0,
      prete: 0,
      servie: 0,
      annulee: 0,
      total: 0,
    });
  }

  for (const order of orders) {
    const dayLabel = resolveOrderWeekday(order);
    let bucket = buckets.get(dayLabel);
    if (!bucket) {
      bucket = {
        day: dayLabel,
        shortDay: SHORT_DAY_LABELS[dayLabel],
        en_attente: 0,
        en_preparation: 0,
        prete: 0,
        servie: 0,
        annulee: 0,
        total: 0,
      };
      buckets.set(dayLabel, bucket);
    }

    bucket[order.status] += 1;
    bucket.total += 1;
  }

  return Array.from(buckets.values());
}

export const ORDER_READY_THRESHOLD_MINUTES = 30;
export const ORDER_SERVED_THRESHOLD_MINUTES = 40;

export function resolveOrderStatusByElapsedTime(
  order: Pick<AdminOrderRecord, 'status' | 'createdAt'>,
  nowMs = Date.now()
): AdminOrderStatus {
  if (order.status === 'annulee' || order.status === 'servie') {
    return order.status;
  }
  const createdMs = Date.parse(order.createdAt);
  if (!Number.isFinite(createdMs)) {
    return order.status;
  }
  const elapsedMinutes = (nowMs - createdMs) / 60_000;
  if (elapsedMinutes >= ORDER_SERVED_THRESHOLD_MINUTES) {
    return 'servie';
  }
  if (elapsedMinutes >= ORDER_READY_THRESHOLD_MINUTES) {
    return 'prete';
  }
  return order.status;
}

export function applyElapsedTimeOrderStatuses(
  orders: AdminOrderRecord[],
  nowMs = Date.now()
): AdminOrderRecord[] {
  return orders.map((order) => {
    const resolvedStatus = resolveOrderStatusByElapsedTime(order, nowMs);
    return resolvedStatus === order.status ? order : { ...order, status: resolvedStatus };
  });
}

export function updateAdminOrderStatus(
  orders: AdminOrderRecord[],
  reference: string,
  nextStatus: AdminOrderStatus
): AdminOrderRecord[] {
  return orders.map((order) =>
    order.reference === reference ? { ...order, status: nextStatus } : order
  );
}

export function deleteAdminOrder(
  orders: AdminOrderRecord[],
  reference: string
): AdminOrderRecord[] {
  return orders.filter((order) => order.reference !== reference);
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function formatOrdersCsv(orders: AdminOrderRecord[]): string {
  const header = [
    'Référence',
    'Semaine',
    'Type',
    'Statut',
    'Prestataire',
    'Collaborateur / Contact',
    'Identifiant employé',
    'E-mail',
    'Lieu / Service',
    'Créneau / Date',
    'Détails',
    'Quantité / Convives',
    'Montant (fr)',
  ].join(';');

  const rows = orders.map((order) => {
    const trace = resolveOrderWeekTraceability(order.scheduleLabel, order.createdAt);
    const resolvedProviderId = order.providerId ?? extractProviderFromNotes(order.notes);
    const providerLabel = resolvedProviderId ? getProviderName(resolvedProviderId) : '—';
    const amountLabel =
      order.type === 'plat' || order.type === 'plateau'
        ? formatFrancs(order.totalTTC ?? order.itemCount * DISH_UNIT_PRICE_FR)
        : '—';

    return [
      escapeCsvCell(order.reference),
      escapeCsvCell(trace.compactLabel),
      escapeCsvCell(ORDER_TYPE_LABELS[order.type]),
      escapeCsvCell(ORDER_STATUS_LABELS[order.status]),
      escapeCsvCell(providerLabel),
      escapeCsvCell(order.customerName),
      escapeCsvCell(order.employeeId ?? ''),
      escapeCsvCell(order.email ?? ''),
      escapeCsvCell(order.departmentOrLocation ?? ''),
      escapeCsvCell(order.scheduleLabel),
      escapeCsvCell(order.summary),
      String(order.itemCount),
      escapeCsvCell(amountLabel),
    ].join(';');
  });

  return [header, ...rows].join('\n');
}

export interface CatalogDishForVerification {
  id: string;
  name: string;
  allergens: string[];
  hasAllergens: boolean;
  availableDays: WeekdayKey[];
}

export function verifyReservationAgainstCatalog(
  order: AdminOrderRecord,
  catalog: CatalogDishForVerification[],
  allOrders: AdminOrderRecord[]
): VerificationReport {
  const details: string[] = [];

  // Identify canonical dish IDs from explicit dishIds/dishId or summary fallback
  const candidateIds =
    order.dishIds && order.dishIds.length > 0
      ? order.dishIds
      : order.dishId
        ? [order.dishId]
        : [];

  let matchedDishes: CatalogDishForVerification[] = candidateIds
    .map((id) => catalog.find((d) => d.id === id))
    .filter((d): d is CatalogDishForVerification => Boolean(d));

  if (candidateIds.length === 0 && order.summary) {
    const normalizedSummary = normalizeText(order.summary);
    matchedDishes = catalog.filter((d) =>
      normalizedSummary.includes(normalizeText(d.name.split('—')[0].trim()))
    );
  }

  const dishIdentified =
    candidateIds.length > 0
      ? matchedDishes.length === candidateIds.length
      : matchedDishes.length > 0;

  if (dishIdentified) {
    details.push(
      `Plat identifié : ${matchedDishes.map((d) => d.id.toUpperCase()).join(', ')}`
    );
  } else {
    details.push('Plat non reconnu dans le référentiel officiel.');
  }

  const badgeValid =
    order.type === 'table' || order.type === 'traiteur'
      ? true
      : Boolean(order.employeeId && isValidEmployeeId(order.employeeId));
  if (!badgeValid) {
    details.push('Badge collaborateur manquant ou invalide.');
  } else if (order.employeeId) {
    details.push(`Badge ${order.employeeId} conforme`);
  }

  let dayMatched = true;
  if (order.day && matchedDishes.length > 0) {
    dayMatched = matchedDishes.every((d) => d.availableDays.includes(order.day!));
    details.push(
      dayMatched
        ? `Disponible le ${order.day.toLowerCase()}`
        : `Plat non prévu au menu du ${order.day.toLowerCase()}`
    );
  }

  const noDuplicate =
    order.type !== 'plat' || !order.employeeId || !order.day || !order.dishId
      ? true
      : !allOrders.some(
          (other) =>
            other.reference !== order.reference &&
            other.status !== 'annulee' &&
            other.type === 'plat' &&
            other.employeeId?.toUpperCase() === order.employeeId?.toUpperCase() &&
            other.day === order.day &&
            other.dishId === order.dishId
        );
  if (!noDuplicate) {
    details.push('Doublon détecté pour ce badge sur le même jour et le même plat.');
  }

  const allergenSet = new Set<string>();
  for (const dish of matchedDishes) {
    for (const allergen of dish.allergens) {
      allergenSet.add(allergen);
    }
  }
  const allergens = Array.from(allergenSet);

  let autoStatus: AutoVerificationStatus = 'verifie';
  if (!dishIdentified || !badgeValid || !dayMatched || !noDuplicate) {
    autoStatus = 'anomalie';
  } else if (allergens.length > 0) {
    autoStatus = 'alerte_allergene';
    details.push(`Allergènes déclarés : ${allergens.join(', ')}`);
  } else {
    details.push('Aucun allergène majeur détecté');
  }

  return {
    autoStatus,
    dishIdentified,
    dayMatched,
    badgeValid,
    noDuplicate,
    allergens,
    details,
  };
}

export function validateAdminAccessCodeInput(
  code: string,
  confirmCode = '',
  requireConfirmation = false
): FieldErrors<'code' | 'confirmCode'> {
  const errors: FieldErrors<'code' | 'confirmCode'> = {};
  const trimmed = code.trim();

  if (trimmed.length < 4 || trimmed.length > 64) {
    errors.code = 'Le code administrateur doit contenir entre 4 et 64 caractères.';
  }

  if (requireConfirmation && trimmed !== confirmCode.trim()) {
    errors.confirmCode = 'La confirmation ne correspond pas au code saisi.';
  }

  return errors;
}
