import { useEffect, useState } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  DISH_UNIT_PRICE_FR,
  PROVIDERS,
  TIME_SLOTS,
  type WeekdayKey,
} from '../data/menuData';
import {
  type CartItem,
  calculateCartTotals,
  type FieldErrors,
  formatFrancs,
  generateReferenceCode,
  TRAY_COUNT_OPTIONS,
  validateOrderForm,
} from '../utils/restaurantLogic';
import type { ServiceWeekInfo } from '../utils/weeklyDateUtils';

export interface AuthUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}

export interface ConfirmedOrder {
  reference: string;
  employeeId: string;
  fullName: string;
  email: string;
  department: string;
  provider: string;
  pickupDay: WeekdayKey;
  pickupDateLabel: string;
  timeSlot: string;
  trayCount: number;
  totalTTC: number;
  itemCount: number;
  dishIds: string[];
  items: Array<{
    name: string;
    optionLabel: string;
    quantity: number;
    unitPrice: number;
  }>;
}

interface CartDrawerProps {
  isOpen: boolean;
  cart: CartItem[];
  weekInfo: ServiceWeekInfo;
  user: AuthUserSummary | null;
  isSubmitting?: boolean;
  submitError?: string | null;
  onSignIn: () => void;
  onClose: () => void;
  onUpdateQuantity: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onOrderConfirmed: (order: ConfirmedOrder) => Promise<void> | void;
  lastOrder: ConfirmedOrder | null;
  onStartNewOrder: () => void;
}

export function CartDrawer({
  isOpen,
  cart,
  weekInfo,
  user,
  isSubmitting = false,
  submitError = null,
  onSignIn,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onOrderConfirmed,
  lastOrder,
  onStartNewOrder,
}: CartDrawerProps) {
  const [employeeId, setEmployeeId] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('');
  const [pickupDay, setPickupDay] = useState<WeekdayKey>('Lundi');
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[1]);
  const [trayCount, setTrayCount] = useState<number>(1);
  const [provider, setProvider] = useState<string>('presta1');
  const [errors, setErrors] = useState<
    FieldErrors<'employeeId' | 'fullName' | 'email' | 'department' | 'provider' | 'timeSlot'>
  >({});

  useEffect(() => {
    if (user?.email && !email) {
      setEmail(user.email);
    }
    if (user?.displayName && !fullName) {
      setFullName(user.displayName);
    }
  }, [user, email, fullName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const totals = calculateCartTotals(cart);
  const effectiveItemCount = totals.itemCount * trayCount;
  const effectiveTotalTTC = totals.totalTTC * trayCount;

  const handleCheckout = async (event: React.FormEvent) => {
    event.preventDefault();
    const validationErrors = validateOrderForm({
      employeeId,
      fullName,
      email,
      department,
      provider,
      timeSlot,
    });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    if (!user || !user.emailVerified) {
      return;
    }

    const selectedDayInfo =
      weekInfo.days.find((d) => d.day === pickupDay) ?? weekInfo.days[0];
    setErrors({});
    const reference = generateReferenceCode(
      'CNX',
      400 + Math.floor(effectiveTotalTTC * 13) + (Date.now() % 100)
    );
    const dishIds = Array.from(new Set(cart.map((entry) => entry.item.id)));
    await onOrderConfirmed({
      reference,
      employeeId: employeeId.trim().toUpperCase(),
      fullName: fullName.trim(),
      email: email.trim(),
      department: department.trim(),
      provider: PROVIDERS.find((p) => p.id === provider)?.name || provider,
      pickupDay: selectedDayInfo.day,
      pickupDateLabel: selectedDayInfo.numericDateLabel,
      timeSlot,
      trayCount,
      totalTTC: effectiveTotalTTC,
      itemCount: effectiveItemCount,
      dishIds,
      items: cart.map((entry) => ({
        name: entry.item.name,
        optionLabel: entry.optionLabel,
        quantity: entry.quantity,
        unitPrice: entry.unitPrice,
      })),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mon plateau repas Concentrix"
        className="w-full max-w-md bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col"
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#005F6B]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-slate-900">Mon Plateau</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le plateau"
            className="w-10 h-10 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {lastOrder && cart.length === 0 ? (
            <div
              data-testid="order-confirmation"
              className="border border-emerald-200 bg-emerald-50/50 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-mono text-xs font-medium text-emerald-800">
                    Commande {lastOrder.reference} confirmée
                  </p>
                  <h3 className="text-lg font-semibold text-slate-900 mt-1">
                    Préparation programmée
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Votre plateau sera prêt le{' '}
                    <strong className="font-medium text-slate-900">
                      {lastOrder.pickupDay} {lastOrder.pickupDateLabel}
                    </strong>{' '}
                    pour le créneau{' '}
                    <strong className="font-medium text-slate-900">{lastOrder.timeSlot}</strong> au
                    comptoir Atrium.
                  </p>
                </div>
              </div>

              <dl className="pt-4 border-t border-emerald-200/80 space-y-2 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Identifiant employé</dt>
                  <dd className="font-mono font-semibold text-slate-900">{lastOrder.employeeId}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Collaborateur</dt>
                  <dd className="font-medium text-slate-900">{lastOrder.fullName}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Service / Salle</dt>
                  <dd className="font-medium text-slate-900">{lastOrder.department}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Prestataire</dt>
                  <dd className="font-medium text-slate-900">{lastOrder.provider}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Nombre de plateaux</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {lastOrder.trayCount}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Plats réservés</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {lastOrder.itemCount}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 pt-2 border-t border-emerald-200/80">
                  <dt className="font-semibold text-slate-900">Prix total des plats réservés</dt>
                  <dd
                    data-testid="order-confirmation-total"
                    className="font-mono font-bold text-[#1e40af] tabular-nums"
                  >
                    {formatFrancs(lastOrder.totalTTC)}
                  </dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={onStartNewOrder}
                className="w-full py-2.5 min-h-[42px] text-sm font-semibold text-[#005F6B] border border-[#005F6B]/30 hover:bg-[#E6F2F4]/60 rounded-lg transition-colors cursor-pointer"
              >
                Nouvelle commande
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div data-testid="cart-empty-state" className="py-16 text-center space-y-4">
              <p className="text-base font-medium text-slate-900">Votre plateau est vide</p>
              <p className="text-sm text-slate-600 max-w-xs mx-auto">
                Ajoutez vos plats du jour depuis la carte Concentrix.
              </p>
              <a
                href="#la-carte"
                onClick={onClose}
                className="inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#005F6B] hover:bg-[#004A54] rounded-lg transition-colors"
              >
                Parcourir la carte
              </a>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Itemized List */}
              <ul className="divide-y divide-slate-200 border-b border-slate-200">
                {cart.map((entry) => (
                  <li key={entry.cartKey} className="py-4 flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                        {entry.item.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">{entry.optionLabel}</p>
                      <p className="text-xs font-mono font-semibold text-[#1e40af] mt-1 tabular-nums">
                        {formatFrancs(entry.unitPrice)} / plat
                        {entry.quantity > 1
                          ? ` · Sous-total ${formatFrancs(entry.unitPrice * entry.quantity)}`
                          : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(entry.cartKey, -1)}
                        aria-label={`Diminuer la quantité de ${entry.item.name}`}
                        className="w-8 h-8 inline-flex items-center justify-center border border-slate-200 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono text-xs font-medium tabular-nums">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(entry.cartKey, 1)}
                        aria-label={`Augmenter la quantité de ${entry.item.name}`}
                        className="w-8 h-8 inline-flex items-center justify-center border border-slate-200 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(entry.cartKey)}
                        aria-label={`Retirer ${entry.item.name} du plateau`}
                        className="w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Summary */}
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Tarif unitaire</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {formatFrancs(DISH_UNIT_PRICE_FR)} / plat
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Nombre de plateaux</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {trayCount} plateau{trayCount > 1 ? 'x' : ''}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Plats réservés (total)</span>
                  <span data-testid="cart-total" className="font-mono font-medium text-slate-900 tabular-nums">
                    {effectiveItemCount}
                  </span>
                </div>
                <div className="flex justify-between items-baseline text-base font-semibold text-slate-900 pt-2.5 border-t border-slate-200">
                  <span>Prix total des plats réservés</span>
                  <span
                    data-testid="cart-total-price"
                    className="font-mono text-lg font-bold text-[#1e40af] tabular-nums"
                  >
                    {formatFrancs(effectiveTotalTTC)}
                  </span>
                </div>
              </div>

              {/* Collaborator checkout form */}
              <form
                onSubmit={handleCheckout}
                noValidate
                className="space-y-3.5 pt-4 border-t border-slate-200"
              >
                <h3 className="text-sm font-semibold text-slate-900">
                  Informations de retrait collaborateur
                </h3>

                <div>
                  <label
                    htmlFor="order-employee-id"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Identifiant employé
                  </label>
                  <input
                    id="order-employee-id"
                    type="text"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    placeholder="Ex. : 12549"
                    aria-invalid={Boolean(errors.employeeId)}
                    className={`w-full h-10 px-3 text-sm font-mono rounded-lg border bg-white text-slate-900 focus:outline-none focus:border-[#005F6B] ${
                      errors.employeeId ? 'border-red-500' : 'border-slate-200'
                    }`}
                  />
                  {errors.employeeId && (
                    <p className="mt-1 text-xs text-red-600" role="alert">
                      {errors.employeeId}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="order-name"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Nom complet
                  </label>
                  <input
                    id="order-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ex. Thomas Bernard"
                    aria-invalid={Boolean(errors.fullName)}
                    className={`w-full h-10 px-3 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:border-[#005F6B] ${
                      errors.fullName ? 'border-red-500' : 'border-slate-200'
                    }`}
                  />
                  {errors.fullName && (
                    <p className="mt-1 text-xs text-red-600" role="alert">
                      {errors.fullName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="order-email"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    E-mail Concentrix
                  </label>
                  <input
                    id="order-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="thomas.bernard@concentrix.com"
                    aria-invalid={Boolean(errors.email)}
                    className={`w-full h-10 px-3 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:border-[#005F6B] ${
                      errors.email ? 'border-red-500' : 'border-slate-200'
                    }`}
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-red-600" role="alert">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="order-department"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Service / Bâtiment
                  </label>
                  <input
                    id="order-department"
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Opérations · Bât. A"
                    aria-invalid={Boolean(errors.department)}
                    className={`w-full h-10 px-3 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:border-[#005F6B] ${
                      errors.department ? 'border-red-500' : 'border-slate-200'
                    }`}
                  />
                  {errors.department && (
                    <p className="mt-1 text-xs text-red-600" role="alert">
                      {errors.department}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="order-provider"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Prestataire
                  </label>
                  <select
                    id="order-provider"
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    aria-invalid={Boolean(errors.provider)}
                    className={`w-full h-10 px-2.5 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:border-[#005F6B] ${
                      errors.provider ? 'border-red-500' : 'border-slate-200'
                    }`}
                  >
                    {PROVIDERS.map((prov) => (
                      <option key={prov.id} value={prov.id}>
                        {prov.name}
                      </option>
                    ))}
                  </select>
                  {errors.provider && (
                    <p className="mt-1 text-xs text-red-600" role="alert">
                      {errors.provider}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="order-tray-count"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Nombre de plateaux (1 à 5)
                  </label>
                  <select
                    id="order-tray-count"
                    value={trayCount}
                    onChange={(e) => setTrayCount(Number(e.target.value))}
                    className="w-full h-10 px-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-[#005F6B]"
                  >
                    {TRAY_COUNT_OPTIONS.map((count) => (
                      <option key={count} value={count}>
                        {count} plateau{count > 1 ? 'x' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="order-pickup-day"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Date de retrait ({weekInfo.compactRangeLabel})
                    </label>
                    <select
                      id="order-pickup-day"
                      value={pickupDay}
                      onChange={(e) => setPickupDay(e.target.value as WeekdayKey)}
                      className="w-full h-10 px-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-[#005F6B]"
                    >
                      {weekInfo.days.map((dayInfo) => (
                        <option key={dayInfo.day} value={dayInfo.day}>
                          {dayInfo.day} · {dayInfo.numericDateLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="order-slot"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Créneau de retrait
                    </label>
                    <select
                      id="order-slot"
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      aria-invalid={Boolean(errors.timeSlot)}
                      className="w-full h-10 px-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-[#005F6B]"
                    >
                      {TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {submitError && (
                  <p
                    role="alert"
                    className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3"
                  >
                    {submitError}
                  </p>
                )}

                {!user || !user.emailVerified ? (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                    <p className="text-xs text-slate-700 leading-relaxed">
                      Connectez-vous avec Google pour enregistrer votre plateau en base de données
                      et identifier chaque plat pour l’administration.
                    </p>
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="w-full py-2.5 min-h-[40px] bg-white hover:bg-slate-100 text-slate-900 border border-slate-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      Se connecter avec Google
                    </button>
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 min-h-[44px] bg-[#005F6B] hover:bg-[#004A54] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isSubmitting
                      ? 'Enregistrement en base...'
                      : `Valider ma commande (${trayCount} plateau${trayCount > 1 ? 'x' : ''} · ${effectiveItemCount} plat${effectiveItemCount > 1 ? 's' : ''} · ${formatFrancs(effectiveTotalTTC)})`}
                  </button>
                )}
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
