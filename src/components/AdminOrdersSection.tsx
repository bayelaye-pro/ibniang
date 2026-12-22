import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Lock,
  LogOut,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  DISH_UNIT_PRICE_FR,
  getProviderName,
  PROVIDERS,
  type ProviderId,
} from '../data/menuData';
import type { AdminCodeMode } from '../services/adminCodeApi';
import { createOrdersExcelArrayBuffer } from '../utils/excelExport';
import {
  type AdminOrderRecord,
  type AdminOrderStatus,
  type AdminOrderType,
  applyElapsedTimeOrderStatuses,
  AUTO_VERIFICATION_LABELS,
  type AutoVerificationStatus,
  type CatalogDishForVerification,
  computeAdminOrderStats,
  extractProviderFromNotes,
  type FieldErrors,
  filterAdminOrders,
  formatFrancs,
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  validateAdminAccessCodeInput,
  type VerificationReport,
  verifyReservationAgainstCatalog,
} from '../utils/restaurantLogic';
import {
  getServiceWeekInfo,
  resolveOrderWeekTraceability,
  type ServiceWeekInfo,
} from '../utils/weeklyDateUtils';
import type { AuthUserSummary } from './CartDrawer';
import { AdminOrdersChart } from './AdminOrdersChart';

interface AdminOrdersSectionProps {
  adminCodeMode: AdminCodeMode | 'loading';
  adminCodeVerified: boolean;
  adminCodeLoading?: boolean;
  adminCodeError?: string | null;
  onSubmitAdminCode: (code: string) => Promise<void> | void;
  onSetupInitialAdminCode: (code: string) => Promise<void> | void;
  onLockAdminAccess: () => void;
  authReady: boolean;
  user: AuthUserSummary | null;
  isAdmin: boolean;
  catalogDishes: CatalogDishForVerification[];
  isSyncingCatalog?: boolean;
  dbSyncNotice?: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncCatalog: () => void;
  orders: AdminOrderRecord[];
  onUpdateStatus: (reference: string, nextStatus: AdminOrderStatus) => void;
  onVerifyOrder: (reference: string, report: VerificationReport) => void;
  onDeleteOrder: (reference: string) => void;
  onBackToSite: () => void;
  weekInfo?: ServiceWeekInfo;
}

const TYPE_FILTERS: Array<{ value: AdminOrderType | 'all'; label: string }> = [
  { value: 'all', label: 'Toutes' },
  { value: 'plateau', label: 'Plateaux' },
  { value: 'plat', label: 'Plats semaine' },
];

const STATUS_OPTIONS: AdminOrderStatus[] = [
  'en_attente',
  'en_preparation',
  'prete',
  'servie',
  'annulee',
];

const STATUS_TEXT_CLASSES: Record<AdminOrderStatus, string> = {
  en_attente: 'text-amber-800 border-amber-300 bg-amber-50/70',
  en_preparation: 'text-[#005F6B] border-[#005F6B]/35 bg-[#E6F2F4]/60',
  prete: 'text-emerald-800 border-emerald-300 bg-emerald-50/70',
  servie: 'text-slate-700 border-slate-200 bg-slate-50',
  annulee: 'text-red-700 border-red-200 bg-red-50/70',
};

const VERIFICATION_BADGE_CLASSES: Record<AutoVerificationStatus, string> = {
  verifie: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  alerte_allergene: 'text-amber-900 bg-amber-50 border-amber-200',
  anomalie: 'text-red-800 bg-red-50 border-red-200',
};

function formatDateTime(iso: string): string {
  try {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function AdminOrdersSection({
  adminCodeMode,
  adminCodeVerified,
  adminCodeLoading = false,
  adminCodeError = null,
  onSubmitAdminCode,
  onSetupInitialAdminCode,
  onLockAdminAccess,
  authReady,
  user,
  isAdmin,
  catalogDishes,
  isSyncingCatalog = false,
  dbSyncNotice = null,
  onSignIn,
  onSignOut,
  onSyncCatalog,
  orders,
  onUpdateStatus,
  onVerifyOrder,
  onDeleteOrder,
  onBackToSite,
  weekInfo,
}: AdminOrdersSectionProps) {
  const activeWeekInfo = useMemo(
    () => weekInfo ?? getServiceWeekInfo(),
    [weekInfo]
  );

  const [codeInput, setCodeInput] = useState('');
  const [confirmCodeInput, setConfirmCodeInput] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [codeFormErrors, setCodeFormErrors] = useState<FieldErrors<'code' | 'confirmCode'>>({});

  const [typeFilter, setTypeFilter] = useState<AdminOrderType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<AdminOrderStatus | 'all'>('all');
  const [weekFilter, setWeekFilter] = useState<string | 'all'>('all');
  const [providerFilter, setProviderFilter] = useState<ProviderId | 'all'>('all');
  const [search, setSearch] = useState('');
  const [selectedOrderRef, setSelectedOrderRef] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const dishOrders = useMemo(
    () =>
      applyElapsedTimeOrderStatuses(
        orders.filter((order) => order.type === 'plat' || order.type === 'plateau'),
        nowMs
      ),
    [orders, nowMs]
  );

  const weekOptions = useMemo(() => {
    const map = new Map<string, string>();
    map.set(activeWeekInfo.weekKey, activeWeekInfo.compactRangeLabel);
    for (const order of dishOrders) {
      const trace = resolveOrderWeekTraceability(order.scheduleLabel, order.createdAt);
      if (trace.weekKey !== 'unknown' && !map.has(trace.weekKey)) {
        map.set(trace.weekKey, trace.compactLabel);
      }
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([weekKey, compactLabel]) => ({ weekKey, compactLabel }));
  }, [dishOrders, activeWeekInfo]);

  const stats = useMemo(() => computeAdminOrderStats(dishOrders), [dishOrders]);

  const filteredOrders = useMemo(
    () =>
      filterAdminOrders(dishOrders, {
        type: typeFilter,
        status: statusFilter,
        weekKey: weekFilter,
        providerId: providerFilter,
        search,
      }),
    [dishOrders, typeFilter, statusFilter, weekFilter, providerFilter, search]
  );

  const selectedOrder = useMemo(
    () => dishOrders.find((o) => o.reference === selectedOrderRef) ?? null,
    [dishOrders, selectedOrderRef]
  );

  const verificationByRef = useMemo(() => {
    const map = new Map<string, VerificationReport>();
    for (const order of dishOrders) {
      map.set(
        order.reference,
        verifyReservationAgainstCatalog(order, catalogDishes, dishOrders)
      );
    }
    return map;
  }, [dishOrders, catalogDishes]);

  useEffect(() => {
    if (!selectedOrder) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedOrderRef(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedOrder]);

  const handleExportExcel = () => {
    const excelBuffer = createOrdersExcelArrayBuffer(filteredOrders);
    const blob = new Blob([excelBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'concentrix-commandes-restaurant.xlsx');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleResetFilters = () => {
    setTypeFilter('all');
    setStatusFilter('all');
    setWeekFilter('all');
    setProviderFilter('all');
    setSearch('');
  };

  const handleCodeFormSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const isSetup = adminCodeMode === 'unclaimed';
    const validation = validateAdminAccessCodeInput(codeInput, confirmCodeInput, isSetup);
    if (Object.keys(validation).length > 0) {
      setCodeFormErrors(validation);
      return;
    }

    setCodeFormErrors({});
    if (isSetup) {
      await onSetupInitialAdminCode(codeInput.trim());
    } else {
      await onSubmitAdminCode(codeInput.trim());
    }
    setCodeInput('');
    setConfirmCodeInput('');
  };

  if (!adminCodeVerified) {
    if (adminCodeMode === 'loading') {
      return (
        <section
          id="administration"
          aria-label="Espace administrateur des commandes"
          className="py-12 lg:py-16 bg-[#07555b] flex-1"
        >
          <div className="max-w-[720px] mx-auto px-4 sm:px-6">
            <div className="bg-white border border-blue-300/30 rounded-xl p-8 text-center shadow-xl shadow-slate-950/30">
              <p className="text-sm text-slate-600">
                Vérification de l’accès administrateur en cours...
              </p>
            </div>
          </div>
        </section>
      );
    }

    const isInitialSetup = adminCodeMode === 'unclaimed';

    return (
      <section
        id="administration"
        aria-label="Espace administrateur des commandes"
        className="py-12 lg:py-16 bg-[#07555b] flex-1"
      >
        <div className="max-w-[620px] mx-auto px-4 sm:px-6">
          <div
            data-testid={isInitialSetup ? 'admin-code-setup-gate' : 'admin-code-gate'}
            className="bg-white border border-blue-300/30 rounded-xl p-8 space-y-5 shadow-xl shadow-slate-950/30 text-slate-900"
          >
            <div className="flex items-start gap-3">
              <KeyRound className="w-6 h-6 text-[#1d4ed8] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Campus Concentrix / Administration / Accès protégé
                </p>
                <h1 className="font-display text-2xl font-semibold text-slate-900 mt-1">
                  {isInitialSetup
                    ? 'Définir le code d’accès administrateur'
                    : 'Code d’accès administrateur requis'}
                </h1>
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              {isInitialSetup
                ? 'Aucun code d’accès administrateur n’est encore configuré sur le serveur. Définissez votre code personnel (4 caractères minimum) pour accéder au tableau de bord.'
                : 'Saisissez votre code d’accès administrateur pour ouvrir le tableau de bord des commandes. Par sécurité, ce code est redemandé toutes les 20 secondes.'}
            </p>

            <form onSubmit={handleCodeFormSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="admin-access-code"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  {isInitialSetup ? 'Nouveau code administrateur' : 'Code administrateur'}
                </label>
                <div className="relative">
                  <input
                    id="admin-access-code"
                    type={showCode ? 'text' : 'password'}
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    autoComplete={isInitialSetup ? 'new-password' : 'current-password'}
                    placeholder="Saisissez le code administrateur"
                    aria-invalid={Boolean(codeFormErrors.code)}
                    className={`w-full h-11 pl-3.5 pr-11 text-sm font-mono rounded-lg border bg-white text-slate-900 focus:outline-none focus:border-[#005F6B] ${
                      codeFormErrors.code ? 'border-red-500' : 'border-slate-200'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCode((prev) => !prev)}
                    aria-label={showCode ? 'Masquer le code' : 'Afficher le code'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center text-slate-500 hover:text-slate-800 rounded cursor-pointer"
                  >
                    {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {codeFormErrors.code && (
                  <p className="mt-1 text-xs text-red-600" role="alert">
                    {codeFormErrors.code}
                  </p>
                )}
              </div>

              {isInitialSetup && (
                <div>
                  <label
                    htmlFor="admin-access-code-confirm"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Confirmer le code administrateur
                  </label>
                  <input
                    id="admin-access-code-confirm"
                    type={showCode ? 'text' : 'password'}
                    value={confirmCodeInput}
                    onChange={(e) => setConfirmCodeInput(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Confirmez le code administrateur"
                    aria-invalid={Boolean(codeFormErrors.confirmCode)}
                    className={`w-full h-11 px-3.5 text-sm font-mono rounded-lg border bg-white text-slate-900 focus:outline-none focus:border-[#005F6B] ${
                      codeFormErrors.confirmCode ? 'border-red-500' : 'border-slate-200'
                    }`}
                  />
                  {codeFormErrors.confirmCode && (
                    <p className="mt-1 text-xs text-red-600" role="alert">
                      {codeFormErrors.confirmCode}
                    </p>
                  )}
                </div>
              )}

              {adminCodeError && (
                <p
                  role="alert"
                  className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3"
                >
                  {adminCodeError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={adminCodeLoading}
                  className="px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {adminCodeLoading
                    ? 'Vérification...'
                    : isInitialSetup
                      ? 'Enregistrer le code et continuer'
                      : 'Valider le code'}
                </button>
                <button
                  type="button"
                  onClick={onBackToSite}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Retour à la carte</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>
    );
  }

  if (!authReady) {
    return (
      <section
        id="administration"
        aria-label="Espace administrateur des commandes"
        className="py-12 lg:py-16 bg-[#07555b] flex-1"
      >
        <div className="max-w-[720px] mx-auto px-4 sm:px-6">
          <div className="bg-white border border-blue-300/30 rounded-xl p-8 text-center shadow-xl shadow-slate-950/30">
            <p className="text-sm text-slate-600">
              Vérification de la session administrateur en cours...
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (!user || !user.emailVerified) {
    return (
      <section
        id="administration"
        aria-label="Espace administrateur des commandes"
        className="py-12 lg:py-16 bg-[#07555b] flex-1"
      >
        <div className="max-w-[680px] mx-auto px-4 sm:px-6">
          <div
            data-testid="admin-auth-gate"
            className="bg-white border border-blue-300/30 rounded-xl p-8 space-y-5 shadow-xl shadow-slate-950/30 text-slate-900"
          >
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-6 h-6 text-[#1d4ed8] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Campus Concentrix / Administration / Base de données
                </p>
                <h1 className="font-display text-2xl font-semibold text-slate-900 mt-1">
                  Connexion Administrateur requise
                </h1>
              </div>
            </div>
            <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2 inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Code administrateur validé — finalisez la connexion avec votre compte Google.</span>
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">
              Connectez-vous avec votre compte Google administrateur pour accéder à la base de
              données des plats réservés, contrôler la correspondance automatique avec le
              référentiel et gérer les statuts de préparation.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors cursor-pointer"
              >
                Se connecter avec Google
              </button>
              <button
                type="button"
                onClick={onLockAdminAccess}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-medium text-slate-700 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Verrouiller</span>
              </button>
              <button
                type="button"
                onClick={onBackToSite}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-medium text-slate-700 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Retour à la carte</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section
        id="administration"
        aria-label="Espace administrateur des commandes"
        className="py-12 lg:py-16 bg-[#07555b] flex-1"
      >
        <div className="max-w-[680px] mx-auto px-4 sm:px-6">
          <div
            data-testid="admin-unauthorized-state"
            className="bg-white border border-blue-300/30 rounded-xl p-8 space-y-5 shadow-xl shadow-slate-950/30 text-slate-900"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Campus Concentrix / Administration
                </p>
                <h1 className="font-display text-2xl font-semibold text-slate-900 mt-1">
                  Accès réservé à l’administrateur Concentrix
                </h1>
              </div>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Le compte <strong className="font-medium text-slate-900">{user.email}</strong> ne
              dispose pas des droits d’administration sur la base de données des commandes.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-medium text-slate-700 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Se déconnecter</span>
              </button>
              <button
                type="button"
                onClick={onBackToSite}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Retour à la carte</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const selectedVerification = selectedOrder
    ? verificationByRef.get(selectedOrder.reference) ?? null
    : null;

  return (
    <section
      id="administration"
      aria-label="Espace administrateur des commandes"
      className="py-10 lg:py-14 bg-[#07555b] flex-1"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-6">
        {/* Top Bar Contract: Breadcrumb on left, concise actions on right */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 bg-[#053f44]/85 border border-white/15 rounded-xl shadow-lg shadow-slate-950/25">
          <div>
            <h1
              className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Tableau de bord des commandes
            </h1>
            <p
              data-testid="admin-active-week"
              className="text-xs text-blue-100/90 mt-1 font-mono"
            >
              {activeWeekInfo.rangeLabel} · S{String(activeWeekInfo.isoWeekNumber).padStart(2, '0')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onSyncCatalog}
              disabled={isSyncingCatalog}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-slate-700 bg-white border border-blue-200 hover:border-blue-300 hover:text-slate-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Database className="w-4 h-4 shrink-0 text-[#1d4ed8]" aria-hidden="true" />
              <span>
                {isSyncingCatalog
                  ? 'Synchronisation...'
                  : `Catalogue (${catalogDishes.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredOrders.length === 0}
              aria-label="Exporter les commandes en fichier Excel (.xlsx)"
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-slate-700 bg-white border border-blue-200 hover:border-blue-300 hover:text-slate-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0 text-[#15803d]" aria-hidden="true" />
              <span>Exporter Excel</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Se déconnecter du compte administrateur"
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-slate-600 bg-white border border-blue-200 hover:text-slate-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Retour à la carte</span>
            </button>
          </div>
        </div>

        {dbSyncNotice && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium rounded-lg px-4 py-2.5">
            {dbSyncNotice}
          </div>
        )}

        {/* 5-Column Flat KPI Strip (single elevation, hairline dividers) */}
        <div
          data-testid="admin-kpi-strip"
          className="bg-white border border-blue-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-blue-200"
        >
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Total commandes</p>
            <p
              data-testid="admin-stat-total"
              className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums"
            >
              {stats.totalOrders}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">En attente</p>
            <p
              data-testid="admin-stat-pending"
              className="mt-1 font-mono text-2xl font-semibold text-amber-700 tabular-nums"
            >
              {stats.pendingCount}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">En préparation / Prêtes</p>
            <p
              data-testid="admin-stat-active"
              className="mt-1 font-mono text-2xl font-semibold text-[#005F6B] tabular-nums"
            >
              {stats.inProgressOrReadyCount}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Servies</p>
            <p
              data-testid="admin-stat-served"
              className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums"
            >
              {stats.servedCount}
            </p>
          </div>
          <div className="p-5 sm:col-span-2 lg:col-span-1">
            <p className="text-xs font-medium text-slate-500">Prix total des plats réservés</p>
            <p
              data-testid="admin-stat-total-price"
              className="mt-1 font-mono text-2xl font-bold text-[#1e40af] tabular-nums"
            >
              {formatFrancs(stats.totalRevenueTTC)}
            </p>
          </div>
        </div>

        {/* Summary Chart by Day and Status (Recharts) */}
        <AdminOrdersChart orders={dishOrders} onBackToSite={onBackToSite} />

        {/* Filter & Search Toolbar */}
        <div className="bg-white border border-blue-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Order type segmented filter */}
            <div
              role="group"
              aria-label="Filtrer par type de commande"
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {TYPE_FILTERS.map((opt) => {
                const active = typeFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTypeFilter(opt.value)}
                    className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Status filter select */}
            <div>
              <label htmlFor="admin-status-filter" className="sr-only">
                Filtrer par statut
              </label>
              <select
                id="admin-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as AdminOrderStatus | 'all')}
                className="h-[40px] px-3 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:border-[#005F6B] cursor-pointer"
              >
                <option value="all">Tous les statuts</option>
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {ORDER_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            {/* Week traceability filter select */}
            <div>
              <label htmlFor="admin-week-filter" className="sr-only">
                Filtrer par semaine
              </label>
              <select
                id="admin-week-filter"
                value={weekFilter}
                onChange={(e) => setWeekFilter(e.target.value)}
                className="h-[40px] px-3 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:border-[#005F6B] cursor-pointer"
              >
                <option value="all">Toutes les semaines</option>
                {weekOptions.map((opt) => (
                  <option key={opt.weekKey} value={opt.weekKey}>
                    {opt.compactLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* Provider filter select */}
            <div>
              <label htmlFor="admin-provider-filter" className="sr-only">
                Filtrer par prestataire
              </label>
              <select
                id="admin-provider-filter"
                value={providerFilter}
                onChange={(e) => setProviderFilter(e.target.value as ProviderId | 'all')}
                className="h-[40px] px-3 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:border-[#005F6B] cursor-pointer"
              >
                <option value="all">Tous les prestataires</option>
                {PROVIDERS.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Live Search */}
          <div className="relative w-full lg:w-80 shrink-0">
            <label htmlFor="admin-order-search" className="sr-only">
              Rechercher une commande par référence, nom, badge ou plat
            </label>
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="admin-order-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Référence, badge CNX, nom, plat..."
              className="w-full h-10 pl-9 pr-9 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#005F6B] focus:bg-white transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Effacer la recherche des commandes"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Orders Table / Empty State */}
        {dishOrders.length === 0 ? (
          <div
            data-testid="admin-empty-all"
            className="bg-white border border-blue-200 rounded-xl p-10 text-center space-y-4"
          >
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Aucune commande enregistrée en base
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Chaque plat réservé par un collaborateur est automatiquement identifié par son code
              catalogue et enregistré ici pour vérification.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onSyncCatalog}
                disabled={isSyncingCatalog}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] text-sm font-medium text-slate-700 border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
              >
                <Database className="w-4 h-4" aria-hidden="true" />
                <span>Synchroniser le catalogue</span>
              </button>
              <button
                type="button"
                onClick={onBackToSite}
                className="px-4 py-2.5 min-h-[40px] text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors cursor-pointer"
              >
                Parcourir la carte
              </button>
            </div>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div
            data-testid="admin-empty-filtered"
            className="bg-white border border-blue-200 rounded-xl p-10 text-center space-y-4"
          >
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Aucune commande ne correspond à ces filtres
            </h2>
            <p className="text-sm text-slate-600">
              Modifiez le type, le statut ou la recherche pour afficher les commandes disponibles.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-4 py-2.5 min-h-[40px] text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="bg-white border border-blue-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Liste des commandes & réservations
              </h2>
              <span
                data-testid="admin-result-count"
                className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0"
              >
                {filteredOrders.length} commande{filteredOrders.length > 1 ? 's' : ''}
              </span>
            </div>

            {/* Desktop High-Density Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Référence</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Collaborateur / Contact</th>
                    <th className="py-3 px-4">Plat & ID Catalogue</th>
                    <th className="py-3 px-4">Vérification auto</th>
                    <th className="py-3 px-4">Statut</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 text-sm">
                  {filteredOrders.map((order) => {
                    const report = verificationByRef.get(order.reference);
                    const effectiveStatus = order.autoVerificationStatus ?? report?.autoStatus ?? 'verifie';
                    const trace = resolveOrderWeekTraceability(order.scheduleLabel, order.createdAt);
                    const resolvedProviderId =
                      order.providerId ?? extractProviderFromNotes(order.notes);
                    const providerLabel = resolvedProviderId
                      ? getProviderName(resolvedProviderId)
                      : null;
                    const dishCodeLabel =
                      order.dishIds && order.dishIds.length > 0
                        ? order.dishIds.map((id) => id.toUpperCase()).join(', ')
                        : order.dishId?.toUpperCase() ?? '—';

                    return (
                      <tr
                        key={order.reference}
                        data-testid={`admin-order-row-${order.reference}`}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-[#005F6B]">
                            {order.reference}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                            {formatDateTime(order.createdAt)}
                          </div>
                          <div className="font-mono text-[10px] font-medium text-[#1e40af] mt-0.5">
                            {trace.compactLabel}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top whitespace-nowrap text-xs font-medium text-slate-700">
                          {ORDER_TYPE_LABELS[order.type]}
                          <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                            {order.itemCount} art.
                            {(order.type === 'plat' || order.type === 'plateau') && (
                              <span className="text-[#1e40af] font-semibold">
                                {' '}
                                · {formatFrancs(order.totalTTC ?? order.itemCount * DISH_UNIT_PRICE_FR)}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          <div className="font-medium text-slate-900">{order.customerName}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {[order.employeeId, order.departmentOrLocation]
                              .filter(Boolean)
                              .join(' · ') || 'Campus Concentrix'}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top max-w-xs">
                          <div className="text-slate-900 line-clamp-2">{order.summary}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            <span className="font-mono font-medium text-[#005F6B]">
                              ID {dishCodeLabel}
                            </span>{' '}
                            · {order.scheduleLabel}
                            {providerLabel && (
                              <span className="font-medium text-slate-700"> · {providerLabel}</span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border ${VERIFICATION_BADGE_CLASSES[effectiveStatus]}`}
                          >
                            {AUTO_VERIFICATION_LABELS[effectiveStatus]}
                          </span>
                          <div className="text-[11px] text-slate-500 mt-1">
                            {order.adminVerified ? 'Confirmé en base' : 'À confirmer'}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <select
                            aria-label={`Statut de la commande ${order.reference}`}
                            value={order.status}
                            onChange={(e) =>
                              onUpdateStatus(order.reference, e.target.value as AdminOrderStatus)
                            }
                            className={`h-9 px-2.5 text-xs font-semibold rounded-md border cursor-pointer focus:outline-none focus:border-[#005F6B] ${STATUS_TEXT_CLASSES[order.status]}`}
                          >
                            {STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st} className="bg-white text-slate-900">
                                {ORDER_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedOrderRef(order.reference)}
                              aria-label={`Détails de la commande ${order.reference}`}
                              className="w-9 h-9 inline-flex items-center justify-center text-slate-600 hover:text-[#005F6B] hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteOrder(order.reference)}
                              aria-label={`Supprimer la commande ${order.reference}`}
                              className="w-9 h-9 inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (zero horizontal overflow) */}
            <ul className="md:hidden divide-y divide-slate-200">
              {filteredOrders.map((order) => {
                const report = verificationByRef.get(order.reference);
                const effectiveStatus = order.autoVerificationStatus ?? report?.autoStatus ?? 'verifie';
                const trace = resolveOrderWeekTraceability(order.scheduleLabel, order.createdAt);
                const resolvedProviderId =
                  order.providerId ?? extractProviderFromNotes(order.notes);
                const providerLabel = resolvedProviderId
                  ? getProviderName(resolvedProviderId)
                  : null;
                const dishCodeLabel =
                  order.dishIds && order.dishIds.length > 0
                    ? order.dishIds.map((id) => id.toUpperCase()).join(', ')
                    : order.dishId?.toUpperCase() ?? '—';

                return (
                  <li
                    key={order.reference}
                    data-testid={`admin-order-mobile-${order.reference}`}
                    className="p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-semibold text-[#005F6B]">
                          {order.reference} · {ORDER_TYPE_LABELS[order.type]}
                        </p>
                        <p className="font-mono text-[11px] font-medium text-[#1e40af]">
                          {trace.compactLabel}
                        </p>
                        <p className="font-semibold text-slate-900 mt-0.5">{order.customerName}</p>
                        <p className="text-xs text-slate-500">
                          {[order.employeeId, order.departmentOrLocation].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border shrink-0 ${VERIFICATION_BADGE_CLASSES[effectiveStatus]}`}
                      >
                        {AUTO_VERIFICATION_LABELS[effectiveStatus]}
                      </span>
                    </div>

                    <div className="text-sm text-slate-700">{order.summary}</div>
                    <div className="text-xs text-slate-500">
                      <span className="font-mono font-medium text-[#005F6B]">
                        ID {dishCodeLabel}
                      </span>{' '}
                      · {order.scheduleLabel} · {formatDateTime(order.createdAt)}
                      {providerLabel && (
                        <span className="font-medium text-slate-700"> · {providerLabel}</span>
                      )}
                      {(order.type === 'plat' || order.type === 'plateau') && (
                        <span className="font-mono font-semibold text-[#1e40af]">
                          {' '}
                          · {formatFrancs(order.totalTTC ?? order.itemCount * DISH_UNIT_PRICE_FR)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <select
                        aria-label={`Statut mobile de la commande ${order.reference}`}
                        value={order.status}
                        onChange={(e) =>
                          onUpdateStatus(order.reference, e.target.value as AdminOrderStatus)
                        }
                        className={`h-11 px-3 text-xs font-semibold rounded-lg border cursor-pointer flex-1 ${STATUS_TEXT_CLASSES[order.status]}`}
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st} className="bg-white text-slate-900">
                            {ORDER_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => setSelectedOrderRef(order.reference)}
                        aria-label={`Voir la commande ${order.reference}`}
                        className="w-11 h-11 inline-flex items-center justify-center border border-slate-200 text-slate-700 rounded-lg shrink-0 cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteOrder(order.reference)}
                        aria-label={`Supprimer la commande ${order.reference}`}
                        className="w-11 h-11 inline-flex items-center justify-center border border-slate-200 text-slate-500 hover:text-red-600 rounded-lg shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrderRef(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Détails de la commande ${selectedOrder.reference}`}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold text-[#005F6B]">
                  {selectedOrder.reference} · {ORDER_TYPE_LABELS[selectedOrder.type]}
                </p>
                <h2 className="font-display text-xl font-semibold text-slate-900 mt-0.5">
                  {selectedOrder.customerName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderRef(null)}
                aria-label="Fermer les détails de la commande"
                className="w-10 h-10 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-sm">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-200">
                <div>
                  <dt className="text-xs text-slate-500">Créneau / Date</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">
                    {selectedOrder.scheduleLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Traçabilité semaine</dt>
                  <dd className="font-mono font-semibold text-[#1e40af] mt-0.5">
                    {resolveOrderWeekTraceability(
                      selectedOrder.scheduleLabel,
                      selectedOrder.createdAt
                    ).compactLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Enregistrée le</dt>
                  <dd className="font-mono text-slate-900 tabular-nums mt-0.5">
                    {formatDateTime(selectedOrder.createdAt)}
                  </dd>
                </div>
                {selectedOrder.employeeId && (
                  <div>
                    <dt className="text-xs text-slate-500">Identifiant employé</dt>
                    <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                      {selectedOrder.employeeId}
                    </dd>
                  </div>
                )}
                {(() => {
                  const modalProviderId =
                    selectedOrder.providerId ?? extractProviderFromNotes(selectedOrder.notes);
                  if (!modalProviderId) return null;
                  return (
                    <div>
                      <dt className="text-xs text-slate-500">Prestataire</dt>
                      <dd className="font-medium text-slate-900 mt-0.5">
                        {getProviderName(modalProviderId)}
                      </dd>
                    </div>
                  );
                })()}
                {selectedOrder.email && (
                  <div>
                    <dt className="text-xs text-slate-500">E-mail</dt>
                    <dd className="text-slate-900 mt-0.5 break-all">{selectedOrder.email}</dd>
                  </div>
                )}
                {selectedOrder.departmentOrLocation && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500">Service / Salle</dt>
                    <dd className="text-slate-900 mt-0.5">{selectedOrder.departmentOrLocation}</dd>
                  </div>
                )}
              </dl>

              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-2">Contenu commandé</h3>
                {selectedOrder.items && selectedOrder.items.length > 0 ? (
                  <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                    {selectedOrder.items.map((item, idx) => (
                      <li
                        key={`${item.name}-${idx}`}
                        className="px-3.5 py-2.5 flex items-baseline justify-between gap-3"
                      >
                        <div>
                          <p className="font-medium text-slate-900">
                            <span className="font-mono text-xs text-slate-500 mr-1.5">
                              {item.quantity}×
                            </span>
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500">{item.optionLabel}</p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#1e40af] tabular-nums whitespace-nowrap shrink-0">
                          {formatFrancs((item.unitPrice || DISH_UNIT_PRICE_FR) * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-slate-900 font-medium">{selectedOrder.summary}</p>
                )}

                {(selectedOrder.type === 'plat' || selectedOrder.type === 'plateau') && (
                  <div className="mt-3 px-3.5 py-2.5 bg-blue-50/70 border border-blue-200 rounded-lg flex items-baseline justify-between text-sm">
                    <span className="font-semibold text-slate-900">
                      Prix total des plats réservés
                    </span>
                    <span className="font-mono font-bold text-[#1e40af] tabular-nums">
                      {formatFrancs(
                        selectedOrder.totalTTC ?? selectedOrder.itemCount * DISH_UNIT_PRICE_FR
                      )}
                    </span>
                  </div>
                )}

                {selectedOrder.notes && (
                  <p className="mt-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <strong className="font-semibold text-slate-900">Note :</strong>{' '}
                    {selectedOrder.notes}
                  </p>
                )}
              </div>

              {selectedVerification && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#005F6B]" aria-hidden="true" />
                      <span>Vérification automatique administrateur</span>
                    </h3>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${
                        VERIFICATION_BADGE_CLASSES[
                          selectedOrder.autoVerificationStatus ?? selectedVerification.autoStatus
                        ]
                      }`}
                    >
                      {
                        AUTO_VERIFICATION_LABELS[
                          selectedOrder.autoVerificationStatus ?? selectedVerification.autoStatus
                        ]
                      }
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {selectedVerification.details.map((line, i) => (
                      <li key={i}>• {line}</li>
                    ))}
                  </ul>
                  <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600">
                      {selectedOrder.adminVerified
                        ? `Confirmé en base${selectedOrder.verifiedByEmail ? ` par ${selectedOrder.verifiedByEmail}` : ''}`
                        : 'En attente de confirmation en base'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onVerifyOrder(selectedOrder.reference, selectedVerification)}
                      className="px-2.5 py-1.5 text-xs font-semibold text-[#005F6B] border border-[#005F6B]/30 hover:bg-[#E6F2F4]/70 rounded-md cursor-pointer"
                    >
                      Re-vérifier maintenant
                    </button>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-2">
                  Mettre à jour le statut
                </h3>
                <div className="flex flex-wrap gap-2">
                  {STATUS_OPTIONS.map((st) => {
                    const active = selectedOrder.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onUpdateStatus(selectedOrder.reference, st)}
                        className={`px-3 py-2 min-h-[38px] text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? STATUS_TEXT_CLASSES[st]
                            : 'border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                        }`}
                      >
                        {ORDER_STATUS_LABELS[st]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  const ref = selectedOrder.reference;
                  setSelectedOrderRef(null);
                  onDeleteOrder(ref);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Supprimer</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedOrderRef(null)}
                className="px-4 py-2 min-h-[40px] text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
