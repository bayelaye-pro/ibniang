import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  buildWeeklyMenu,
  DISH_UNIT_PRICE_FR,
  getProviderName,
  MENU_ITEMS,
  type MenuCategory,
  type MenuItem,
  PROVIDERS,
  type WeekdayKey,
} from './data/menuData';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import {
  type AdminCodeMode,
  fetchAdminCodeStatus,
  setupInitialAdminCode,
  verifyAdminAccessCode,
} from './services/adminCodeApi';
import {
  checkIsUserAdmin,
  createReservationInDb,
  deleteReservationInDb,
  type FirestoreDishRecord,
  subscribeToActiveDishes,
  subscribeToAllReservations,
  subscribeToUserReservations,
  syncDishCatalogToFirestore,
  updateReservationVerificationOrStatusInDb,
} from './services/reservationsDb';
import {
  addItemToCart,
  type AdminOrderRecord,
  type AdminOrderStatus,
  calculateCartTotals,
  type CartItem,
  type CatalogDishForVerification,
  type EmployeeMealOrderRecord,
  filterMenuItems,
  removeCartItem,
  resolveOrderStatusByElapsedTime,
  updateCartItemQuantity,
  type VerificationReport,
  verifyReservationAgainstCatalog,
} from './utils/restaurantLogic';
import { getServiceWeekInfo } from './utils/weeklyDateUtils';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { MenuSection } from './components/MenuSection';
import { DishDetailModal } from './components/DishDetailModal';
import { BookingSection } from './components/BookingSection';
import {
  type AuthUserSummary,
  CartDrawer,
  type ConfirmedOrder,
} from './components/CartDrawer';
import { Footer } from './components/Footer';
import { AdminOrdersSection } from './components/AdminOrdersSection';
import { AdminAccessDeniedModal } from './components/AdminAccessDeniedModal';
import { ConcentrixMusicPlayer } from './components/ConcentrixMusicPlayer';

const CART_STORAGE_KEY = 'concentrix_restaurant_cart_v1';
const ADMIN_CODE_REAUTH_MS = 20_000;

export default function App() {
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((entry) => ({
            ...entry,
            unitPrice: DISH_UNIT_PRICE_FR,
            item: entry?.item ? { ...entry.item, price: DISH_UNIT_PRICE_FR } : entry?.item,
          }));
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [adminCodeMode, setAdminCodeMode] = useState<AdminCodeMode | 'loading'>('loading');
  const [adminCodeToken, setAdminCodeToken] = useState<string | null>(null);
  const [adminCodeLoading, setAdminCodeLoading] = useState(false);
  const [adminCodeError, setAdminCodeError] = useState<string | null>(null);

  const [firestoreDishes, setFirestoreDishes] = useState<FirestoreDishRecord[]>([]);
  const [userReservations, setUserReservations] = useState<AdminOrderRecord[]>([]);
  const [adminOrders, setAdminOrders] = useState<AdminOrderRecord[]>([]);

  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);
  const [bookingSubmitError, setBookingSubmitError] = useState<string | null>(null);
  const [isSubmittingCart, setIsSubmittingCart] = useState(false);
  const [cartSubmitError, setCartSubmitError] = useState<string | null>(null);
  const [isSyncingCatalog, setIsSyncingCatalog] = useState(false);
  const [dbSyncNotice, setDbSyncNotice] = useState<string | null>(null);

  const seededCatalogRef = useRef(false);
  const autoVerifiedKeysRef = useRef<Set<string>>(new Set());

  const adminCodeVerified = Boolean(adminCodeToken);

  const [activeView, setActiveView] = useState<'campus' | 'admin'>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('admin') === '1' || window.location.hash === '#administration') {
        return 'admin';
      }
    } catch {
      // Ignore URL errors
    }
    return 'campus';
  });

  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState<WeekdayKey | 'Toute la semaine'>(
    'Toute la semaine'
  );
  const [category, setCategory] = useState<MenuCategory | 'Tous'>('Tous');
  const [search, setSearch] = useState('');

  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [lastOrder, setLastOrder] = useState<ConfirmedOrder | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showAdminDeniedPopup, setShowAdminDeniedPopup] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!dbSyncNotice) return;
    const timer = window.setTimeout(() => setDbSyncNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [dbSyncNotice]);

  // Require re-entering the administration access code every 20 seconds
  useEffect(() => {
    if (!adminCodeToken) return;
    const timer = window.setTimeout(() => {
      setAdminCodeToken(null);
      setAdminOrders([]);
      setAdminCodeError('Délai de 20 secondes écoulé — veuillez ressaisir le code administrateur.');
    }, ADMIN_CODE_REAUTH_MS);
    return () => window.clearTimeout(timer);
  }, [adminCodeToken]);

  // Listen to Firebase Auth changes & resolve admin privileges
  useEffect(() => {
    let isCancelled = false;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (isCancelled) return;

      if (!fbUser) {
        setUser(null);
        setIsAdmin(false);
        setFirestoreDishes([]);
        setUserReservations([]);
        setAdminOrders([]);
        setAuthReady(true);
        return;
      }

      const summary: AuthUserSummary = {
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName,
        emailVerified: fbUser.emailVerified,
      };
      setUser(summary);

      const adminFlag = await checkIsUserAdmin(
        fbUser.uid,
        fbUser.email,
        fbUser.emailVerified
      );
      if (isCancelled) return;
      setIsAdmin(adminFlag);
      setAuthReady(true);
    });

    return () => {
      isCancelled = true;
      unsubscribe();
    };
  }, []);

  // Show access-denied popup if a signed-in non-admin agent attempts to stay on / open admin view
  useEffect(() => {
    if (activeView === 'admin' && authReady && user && !isAdmin) {
      setShowAdminDeniedPopup(true);
    }
  }, [activeView, authReady, user, isAdmin]);

  // Fetch server-side admin access code mode whenever admin view is opened
  useEffect(() => {
    if (activeView !== 'admin') return;
    let isCancelled = false;

    setAdminCodeError(null);
    fetchAdminCodeStatus()
      .then((res) => {
        if (!isCancelled) {
          setAdminCodeMode(res.mode);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setAdminCodeMode('claimed');
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [activeView]);

  // Subscribe to Firestore catalog dishes when authenticated
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    const unsubscribe = subscribeToActiveDishes((dishes) => {
      setFirestoreDishes(dishes);
      if (isAdmin && adminCodeVerified && dishes.length === 0 && !seededCatalogRef.current) {
        seededCatalogRef.current = true;
        void syncDishCatalogToFirestore(MENU_ITEMS).catch(() => {
          // Handled via handleFirestoreError logging
        });
      }
    });

    return () => unsubscribe();
  }, [authReady, user, isAdmin, adminCodeVerified]);

  // Subscribe to reservations scoped by role & admin code verification
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    if (isAdmin && adminCodeVerified) {
      const unsubscribeAll = subscribeToAllReservations((orders) => {
        setAdminOrders(orders);
      });
      return () => unsubscribeAll();
    }

    const unsubscribeOwn = subscribeToUserReservations(user.uid, (orders) => {
      setUserReservations(orders);
    });
    return () => unsubscribeOwn();
  }, [authReady, user, isAdmin, adminCodeVerified]);

  const effectiveCatalog: CatalogDishForVerification[] = useMemo(
    () => (firestoreDishes.length > 0 ? firestoreDishes : MENU_ITEMS),
    [firestoreDishes]
  );

  // Automatic Admin Verification + 30/40 min elapsed-time status sync in Firestore
  useEffect(() => {
    if (!isAdmin || !adminCodeVerified || !user?.emailVerified || !user.email) return;
    const adminEmail = user.email;

    const syncOrders = () => {
      const now = Date.now();
      for (const order of adminOrders) {
        const report = verifyReservationAgainstCatalog(order, effectiveCatalog, adminOrders);
        const resolvedStatus = resolveOrderStatusByElapsedTime(order, now);
        const needsVerification =
          !order.adminVerified || order.autoVerificationStatus !== report.autoStatus;
        const needsStatusSync = resolvedStatus !== order.status;

        if (!needsVerification && !needsStatusSync) continue;

        const dedupeKey = `${order.reference}:${report.autoStatus}:${resolvedStatus}`;
        if (autoVerifiedKeysRef.current.has(dedupeKey)) continue;

        autoVerifiedKeysRef.current.add(dedupeKey);
        void updateReservationVerificationOrStatusInDb(order.reference, {
          ...(needsVerification
            ? {
                autoVerificationStatus: report.autoStatus,
                adminVerified: true,
                verifiedByEmail: adminEmail,
              }
            : {}),
          ...(needsStatusSync ? { status: resolvedStatus } : {}),
        }).catch(() => {
          autoVerifiedKeysRef.current.delete(dedupeKey);
        });
      }
    };

    syncOrders();
    const timer = window.setInterval(syncOrders, 30_000);
    return () => window.clearInterval(timer);
  }, [isAdmin, adminCodeVerified, user, adminOrders, effectiveCatalog]);

  const weekInfo = useMemo(() => getServiceWeekInfo(new Date(), weekOffset), [weekOffset]);
  const weeklyMenu = useMemo(() => buildWeeklyMenu(new Date(), weekOffset), [weekOffset]);

  const filteredItems = useMemo(
    () => filterMenuItems(MENU_ITEMS, { day: selectedDay, category, dietary: 'all', search }),
    [selectedDay, category, search]
  );

  const totals = useMemo(() => calculateCartTotals(cart), [cart]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!message.includes('popup-closed-by-user')) {
        setToastMessage('Impossible d’ouvrir la connexion Google.');
      }
    }
  };

  const handleSignOut = async () => {
    setAdminCodeToken(null);
    setAdminOrders([]);
    await signOutUser();
    setToastMessage('Session déconnectée et accès administrateur verrouillé.');
  };

  const handleLockAdminAccess = () => {
    setAdminCodeToken(null);
    setAdminOrders([]);
    setAdminCodeError(null);
  };

  const handleSubmitAdminCode = async (code: string) => {
    setAdminCodeLoading(true);
    setAdminCodeError(null);
    try {
      const res = await verifyAdminAccessCode(code);
      setAdminCodeMode(res.mode);
      setAdminCodeToken(res.token);
    } catch (error) {
      setAdminCodeError(
        error instanceof Error ? error.message : 'Code administrateur incorrect.'
      );
    } finally {
      setAdminCodeLoading(false);
    }
  };

  const handleSetupInitialAdminCode = async (code: string) => {
    setAdminCodeLoading(true);
    setAdminCodeError(null);
    try {
      const res = await setupInitialAdminCode(code);
      setAdminCodeMode(res.mode);
      setAdminCodeToken(res.token);
    } catch (error) {
      setAdminCodeError(
        error instanceof Error
          ? error.message
          : 'Impossible d’enregistrer le code administrateur.'
      );
    } finally {
      setAdminCodeLoading(false);
    }
  };

  const handleSyncCatalog = async () => {
    setIsSyncingCatalog(true);
    try {
      await syncDishCatalogToFirestore(MENU_ITEMS);
      setDbSyncNotice(
        `Référentiel de ${MENU_ITEMS.length} plats synchronisé avec la base de données.`
      );
    } catch {
      setToastMessage('Erreur lors de la synchronisation du catalogue.');
    } finally {
      setIsSyncingCatalog(false);
    }
  };

  const handleModalAdd = (dish: MenuItem, optionLabel: string, quantity: number) => {
    setCart((prev) => {
      let next = prev;
      for (let i = 0; i < quantity; i++) {
        next = addItemToCart(next, dish, optionLabel);
      }
      return next;
    });
    setLastOrder(null);
    setToastMessage(`Ajouté au plateau : ${dish.name} (×${quantity})`);
  };

  const handleNavigate = (href: string) => {
    if (href === '#administration') {
      if (authReady && user && !isAdmin) {
        setShowAdminDeniedPopup(true);
        return;
      }
      setActiveView('admin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setActiveView('campus');
    const targetId = href.replace(/^#/, '');
    window.setTimeout(() => {
      if (!targetId || targetId === 'accueil') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }, 40);
  };

  const handleRegisterEmployeeOrder = async (order: EmployeeMealOrderRecord) => {
    if (!user || !user.emailVerified || !user.email) {
      throw new Error('Connexion Google requise.');
    }
    setIsSubmittingBooking(true);
    setBookingSubmitError(null);

    try {
      const datedDayLabel = order.weekDateLabel
        ? `${order.day} ${order.weekDateLabel}`
        : order.day;

      const trayCount = Math.min(5, Math.max(1, Math.round(order.trayCount || 1)));
      const summary = trayCount > 1 ? `${trayCount}× ${order.dishName}` : order.dishName;

      const candidateOrder: AdminOrderRecord = {
        reference: order.reference,
        type: 'plat',
        status: 'en_attente',
        customerName: user.displayName || `Collaborateur ${order.employeeId}`,
        employeeId: order.employeeId,
        ownerUid: user.uid,
        ownerEmail: user.email,
        departmentOrLocation: 'Comptoir Atrium',
        day: order.day,
        scheduleLabel: `${datedDayLabel} · ${order.timeSlot}`,
        dishId: order.dishId,
        dishIds: [order.dishId],
        summary,
        itemCount: trayCount,
        providerId: order.providerId,
        createdAt: order.createdAt,
      };
      const existingList = isAdmin ? adminOrders : userReservations;
      const report = verifyReservationAgainstCatalog(
        candidateOrder,
        effectiveCatalog,
        existingList
      );

      const allergenNote =
        order.allergens.length > 0
          ? `Allergènes déclarés : ${order.allergens.join(', ')}`
          : 'Sans allergène majeur';
      const providerNote = order.providerId
        ? `Prestataire : ${getProviderName(order.providerId)} · `
        : '';

      await createReservationInDb({
        reference: order.reference,
        type: 'plat',
        ownerUid: user.uid,
        ownerEmail: user.email,
        customerName: candidateOrder.customerName,
        employeeId: order.employeeId,
        departmentOrLocation: 'Comptoir Atrium',
        day: order.day,
        scheduleLabel: candidateOrder.scheduleLabel,
        dishId: order.dishId,
        dishIds: [order.dishId],
        summary,
        itemCount: trayCount,
        autoVerificationStatus: report.autoStatus,
        notes: `${providerNote}${allergenNote}`,
      });
      setToastMessage(`Plat ${order.dishId.toUpperCase()} enregistré en base.`);
    } catch {
      setBookingSubmitError(
        'Impossible d’enregistrer la réservation en base de données. Réessayez.'
      );
      throw new Error('Firestore create failed');
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  const handleCartOrderConfirmed = async (order: ConfirmedOrder) => {
    if (!user || !user.emailVerified || !user.email) {
      return;
    }
    setIsSubmittingCart(true);
    setCartSubmitError(null);

    try {
      const primaryDishId = order.dishIds[0] ?? 'thiep';
      const itemsSummary = order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ');
      const summary =
        order.trayCount > 1 ? `${order.trayCount} plateaux (${itemsSummary})` : itemsSummary;
      const scheduleLabel = `${order.pickupDay} ${order.pickupDateLabel} · ${order.timeSlot}`;
      const resolvedProviderId = PROVIDERS.find(
        (p) => p.name.toLowerCase() === order.provider.trim().toLowerCase() || p.id === order.provider
      )?.id;
      const candidateOrder: AdminOrderRecord = {
        reference: order.reference,
        type: 'plateau',
        status: 'en_attente',
        customerName: order.fullName,
        employeeId: order.employeeId,
        ownerUid: user.uid,
        ownerEmail: user.email,
        departmentOrLocation: order.department,
        day: order.pickupDay,
        scheduleLabel,
        dishId: primaryDishId,
        dishIds: order.dishIds,
        summary,
        itemCount: order.itemCount,
        providerId: resolvedProviderId,
        createdAt: new Date().toISOString(),
      };
      const existingList = isAdmin ? adminOrders : userReservations;
      const report = verifyReservationAgainstCatalog(
        candidateOrder,
        effectiveCatalog,
        existingList
      );

      await createReservationInDb({
        reference: order.reference,
        type: 'plateau',
        ownerUid: user.uid,
        ownerEmail: user.email,
        customerName: order.fullName,
        employeeId: order.employeeId,
        departmentOrLocation: order.department,
        day: order.pickupDay,
        scheduleLabel,
        dishId: primaryDishId,
        dishIds: order.dishIds,
        summary,
        itemCount: order.itemCount,
        autoVerificationStatus: report.autoStatus,
        notes: `Prestataire : ${order.provider}`,
      });

      setLastOrder(order);
      setCart([]);
      setToastMessage(`Plateau ${order.reference} enregistré en base.`);
    } catch {
      setCartSubmitError(
        'Impossible d’enregistrer le plateau en base de données. Réessayez.'
      );
    } finally {
      setIsSubmittingCart(false);
    }
  };

  const handleDeleteOrderEverywhere = async (reference: string) => {
    try {
      await deleteReservationInDb(reference);
      setToastMessage(`Commande ${reference} supprimée.`);
    } catch {
      setToastMessage('Impossible de supprimer cette commande.');
    }
  };

  const handleUpdateAdminOrderStatus = async (
    reference: string,
    nextStatus: AdminOrderStatus
  ) => {
    try {
      await updateReservationVerificationOrStatusInDb(reference, {
        status: nextStatus,
      });
    } catch {
      setToastMessage('Erreur lors de la mise à jour du statut.');
    }
  };

  const handleVerifyOrder = async (reference: string, report: VerificationReport) => {
    try {
      await updateReservationVerificationOrStatusInDb(reference, {
        autoVerificationStatus: report.autoStatus,
        adminVerified: true,
        verifiedByEmail: user?.email ?? undefined,
      });
      setDbSyncNotice(`Commande ${reference} vérifiée et confirmée en base.`);
    } catch {
      setToastMessage('Erreur lors de la vérification en base.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#07555b] text-white">
      <Navbar
        cartCount={totals.itemCount}
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenCart={() => {
          setToastMessage(null);
          setIsCartOpen(true);
        }}
      />

      <main className="flex-1 flex flex-col">
        {activeView === 'admin' ? (
          <AdminOrdersSection
            adminCodeMode={adminCodeMode}
            adminCodeVerified={adminCodeVerified}
            adminCodeLoading={adminCodeLoading}
            adminCodeError={adminCodeError}
            onSubmitAdminCode={handleSubmitAdminCode}
            onSetupInitialAdminCode={handleSetupInitialAdminCode}
            onLockAdminAccess={handleLockAdminAccess}
            authReady={authReady}
            user={user}
            isAdmin={isAdmin}
            catalogDishes={effectiveCatalog}
            isSyncingCatalog={isSyncingCatalog}
            dbSyncNotice={dbSyncNotice}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSyncCatalog={handleSyncCatalog}
            orders={adminOrders}
            onUpdateStatus={handleUpdateAdminOrderStatus}
            onVerifyOrder={handleVerifyOrder}
            onDeleteOrder={handleDeleteOrderEverywhere}
            onBackToSite={() => handleNavigate('#la-carte')}
            weekInfo={weekInfo}
          />
        ) : (
          <>
            <HeroSection />

            <MenuSection
              items={filteredItems}
              weeklyMenu={weeklyMenu}
              weekInfo={weekInfo}
              weekOffset={weekOffset}
              onWeekOffsetChange={setWeekOffset}
              selectedDay={selectedDay}
              category={category}
              search={search}
              onDayChange={setSelectedDay}
              onCategoryChange={setCategory}
              onSearchChange={setSearch}
              onResetFilters={() => {
                setSelectedDay('Toute la semaine');
                setCategory('Tous');
                setSearch('');
              }}
              onSelectDish={setSelectedDish}
            />

            <BookingSection
              user={user}
              authReady={authReady}
              weeklyMenu={weeklyMenu}
              weekInfo={weekInfo}
              isSubmitting={isSubmittingBooking}
              submitError={bookingSubmitError}
              onSignIn={handleSignIn}
              cartItemCount={totals.itemCount}
              cartTotalPrice={totals.totalTTC}
              onRegisterEmployeeOrder={handleRegisterEmployeeOrder}
            />
          </>
        )}
      </main>

      <Footer onNavigate={handleNavigate} />

      <DishDetailModal
        dish={selectedDish}
        onClose={() => setSelectedDish(null)}
        onAddToCart={handleModalAdd}
      />

      <CartDrawer
        isOpen={isCartOpen}
        cart={cart}
        weekInfo={weekInfo}
        user={user}
        isSubmitting={isSubmittingCart}
        submitError={cartSubmitError}
        onSignIn={handleSignIn}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={(cartKey, delta) =>
          setCart((prev) => updateCartItemQuantity(prev, cartKey, delta))
        }
        onRemoveItem={(cartKey) => setCart((prev) => removeCartItem(prev, cartKey))}
        onOrderConfirmed={handleCartOrderConfirmed}
        lastOrder={lastOrder}
        onStartNewOrder={() => {
          setLastOrder(null);
          setIsCartOpen(false);
        }}
      />

      <ConcentrixMusicPlayer />

      <AdminAccessDeniedModal
        isOpen={showAdminDeniedPopup}
        userEmail={user?.email}
        onClose={() => {
          setShowAdminDeniedPopup(false);
          if (activeView === 'admin') {
            setActiveView('campus');
          }
        }}
        onSignOut={() => {
          setShowAdminDeniedPopup(false);
          void handleSignOut();
        }}
      />

      {/* Subtle feedback toast when adding dishes or syncing DB */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 bg-[#0f294a] text-white text-sm px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 border border-blue-700"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => {
              setToastMessage(null);
              setIsCartOpen(true);
            }}
            className="text-xs font-semibold text-blue-200 hover:underline whitespace-nowrap cursor-pointer"
          >
            Voir le plateau
          </button>
        </div>
      )}
    </div>
  );
}
