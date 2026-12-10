import { useEffect, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Trash2 } from 'lucide-react';
import {
  TIME_SLOTS,
  WEEKDAYS,
  WEEKLY_MENU,
  type WeekdayKey,
} from '../data/menuData';
import {
  AUTO_VERIFICATION_LABELS,
  type EmployeeMealOrderRecord,
  type FieldErrors,
  generateReferenceCode,
  validateQuickMealBooking,
} from '../utils/restaurantLogic';
import type { AuthUserSummary } from './CartDrawer';

interface BookingSectionProps {
  user: AuthUserSummary | null;
  authReady: boolean;
  isSubmitting?: boolean;
  submitError?: string | null;
  onSignIn: () => void;
  employeeOrders: EmployeeMealOrderRecord[];
  onRegisterEmployeeOrder: (order: EmployeeMealOrderRecord) => Promise<void> | void;
  onDeleteEmployeeOrder: (reference: string) => Promise<void> | void;
}

export function BookingSection({
  user,
  authReady,
  isSubmitting = false,
  submitError = null,
  onSignIn,
  employeeOrders,
  onRegisterEmployeeOrder,
  onDeleteEmployeeOrder,
}: BookingSectionProps) {
  // Quick meal reservation with employee ID
  const [employeeId, setEmployeeId] = useState('');
  const [mealDay, setMealDay] = useState<WeekdayKey>('Lundi');
  const [mealSlot, setMealSlot] = useState(TIME_SLOTS[1]);
  const availableDayDishes =
    WEEKLY_MENU.find((d) => d.day === mealDay)?.dishes ?? WEEKLY_MENU[0].dishes;
  const [dishId, setDishId] = useState(availableDayDishes[0]?.id ?? '');
  const [mealErrors, setMealErrors] = useState<
    FieldErrors<'employeeId' | 'day' | 'timeSlot' | 'dishId'>
  >({});
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [confirmedMealOrder, setConfirmedMealOrder] =
    useState<EmployeeMealOrderRecord | null>(null);
  const [sequence, setSequence] = useState(118);

  useEffect(() => {
    if (!availableDayDishes.some((d) => d.id === dishId)) {
      setDishId(availableDayDishes[0]?.id ?? '');
    }
  }, [mealDay, availableDayDishes, dishId]);

  useEffect(() => {
    if (user?.emailVerified) {
      setAuthNotice(null);
    }
  }, [user]);

  const selectedDish = availableDayDishes.find((d) => d.id === dishId) ?? availableDayDishes[0];

  const handleQuickMealSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const validation = validateQuickMealBooking({
      employeeId,
      day: mealDay,
      timeSlot: mealSlot,
      dishId,
    });

    if (Object.keys(validation).length > 0 || !selectedDish) {
      setMealErrors(validation);
      return;
    }

    setMealErrors({});

    if (!user || !user.emailVerified) {
      setAuthNotice(
        'Connexion Google requise pour enregistrer ce plat dans la base de données et déclencher la vérification administrateur.'
      );
      return;
    }

    setAuthNotice(null);
    const nextSeq = sequence + 1;
    setSequence(nextSeq);

    const record: EmployeeMealOrderRecord = {
      reference: generateReferenceCode('EMP', nextSeq + (Date.now() % 100)),
      employeeId: employeeId.trim().toUpperCase(),
      day: mealDay,
      timeSlot: mealSlot,
      dishId: selectedDish.id,
      dishName: selectedDish.name,
      unitPrice: selectedDish.price,
      allergens: selectedDish.allergens,
      createdAt: new Date().toISOString(),
    };

    try {
      await onRegisterEmployeeOrder(record);
      setConfirmedMealOrder(record);
    } catch {
      // Error surfaced via submitError
    }
  };

  return (
    <section id="reserver" className="py-16 lg:py-20 bg-[#0b2247]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          {/* Left framing copy + Saved Employee Orders */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-6">
            <div>
              <p className="text-sm font-semibold text-blue-300 mb-2">
                Réservations & Commandes Collaborateurs
              </p>
              <h2
                className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white mb-4"
                style={{ textWrap: 'balance' }}
              >
                Réservez votre plat
              </h2>
              <p className="text-base text-blue-100 leading-relaxed mb-6">
                Enregistrez directement votre déjeuner de la semaine avec votre identifiant
                employé Concentrix.
              </p>
              <div className="space-y-2.5 pt-4 border-t border-blue-800/80 text-sm text-blue-100">
                <p>
                  <strong className="font-semibold text-white">Horaires du restaurant :</strong>{' '}
                  Lundi au vendredi, 11h45 – 14h30
                </p>
                <p>
                  <strong className="font-semibold text-white">Format identifiant :</strong>{' '}
                  Badge collaborateur (ex. <span className="font-mono">CNX-4821</span>)
                </p>
                <p>
                  <strong className="font-semibold text-white">Contact direct brigade :</strong>{' '}
                  table@concentrix-campus.fr
                </p>
              </div>
            </div>

            {employeeOrders.length > 0 && (
              <div
                data-testid="saved-employee-orders"
                className="bg-white border border-blue-300/30 rounded-xl p-5 shadow-xl shadow-slate-950/30 text-slate-900"
              >
                <div className="flex items-baseline justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Commandes collaborateurs enregistrées
                  </h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {employeeOrders.length}
                  </span>
                </div>
                <ul className="divide-y divide-slate-200/80 max-h-64 overflow-y-auto">
                  {employeeOrders.map((order) => (
                    <li
                      key={order.reference}
                      className="py-3 flex items-start justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-medium text-[#005F6B]">
                          {order.reference} · {order.employeeId} · ID {order.dishId.toUpperCase()}
                        </p>
                        <p className="font-medium text-slate-900 truncate">{order.dishName}</p>
                        <p className="text-xs text-slate-500">
                          {order.day} · {order.timeSlot}
                        </p>
                        <p className="text-[11px] font-medium mt-1 text-slate-700">
                          {order.adminVerified ? 'Confirmé en base' : 'En attente de vérification'}{' '}
                          {order.autoVerificationStatus
                            ? `· ${AUTO_VERIFICATION_LABELS[order.autoVerificationStatus]}`
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteEmployeeOrder(order.reference)}
                        aria-label={`Annuler la commande ${order.reference}`}
                        className="w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-red-600 rounded-md shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Right interactive form card */}
          <div className="lg:col-span-7">
            <div className="bg-white border border-blue-300/30 rounded-xl p-6 sm:p-8 shadow-xl shadow-slate-950/30 text-slate-900">
              <h3 className="text-base font-semibold text-slate-900 mb-5">Réserver un plat</h3>

              {confirmedMealOrder ? (
                  <div
                    data-testid="meal-order-confirmation"
                    className="border border-emerald-200 bg-emerald-50/50 rounded-xl p-6 space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      <CheckCircle2
                        className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-xs font-mono font-medium text-emerald-800">
                          Commande {confirmedMealOrder.reference} enregistrée
                        </p>
                        <h3 className="text-lg font-semibold text-slate-900 mt-1">
                          Plat réservé pour l’identifiant {confirmedMealOrder.employeeId}
                        </h3>
                        <p className="text-sm text-slate-600 mt-1">
                          Présentez votre badge collaborateur au comptoir Atrium le{' '}
                          <strong className="font-medium text-slate-900">
                            {confirmedMealOrder.day}
                          </strong>{' '}
                          sur le créneau{' '}
                          <strong className="font-medium text-slate-900">
                            {confirmedMealOrder.timeSlot}
                          </strong>
                          .
                        </p>
                      </div>
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-emerald-200/80 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Identifiant employé</dt>
                        <dd className="font-mono font-semibold text-slate-900">
                          {confirmedMealOrder.employeeId}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Jour & Créneau</dt>
                        <dd className="font-medium text-slate-900">
                          {confirmedMealOrder.day} · {confirmedMealOrder.timeSlot}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-slate-500">Plat sélectionné</dt>
                        <dd className="font-medium text-slate-900">{confirmedMealOrder.dishName}</dd>
                      </div>
                    </dl>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setConfirmedMealOrder(null)}
                        className="px-4 py-2 min-h-[40px] text-sm font-medium text-[#005F6B] border border-[#005F6B]/30 hover:bg-[#E6F2F4]/60 rounded-lg transition-colors cursor-pointer"
                      >
                        Enregistrer une autre commande
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleQuickMealSubmit} noValidate className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="quick-employee-id"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          Identifiant employé Concentrix
                        </label>
                        <input
                          id="quick-employee-id"
                          type="text"
                          value={employeeId}
                          onChange={(e) => setEmployeeId(e.target.value)}
                          placeholder="Ex. CNX-4821"
                          aria-invalid={Boolean(mealErrors.employeeId)}
                          className={`w-full h-11 px-3.5 text-sm font-mono rounded-lg border bg-white text-slate-900 focus:outline-none focus:border-[#005F6B] ${
                            mealErrors.employeeId ? 'border-red-500' : 'border-slate-200'
                          }`}
                        />
                        {mealErrors.employeeId && (
                          <p className="mt-1 text-xs text-red-600" role="alert">
                            {mealErrors.employeeId}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="quick-meal-day"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          Jour de la semaine
                        </label>
                        <select
                          id="quick-meal-day"
                          value={mealDay}
                          onChange={(e) => setMealDay(e.target.value as WeekdayKey)}
                          className="w-full h-11 px-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-[#005F6B]"
                        >
                          {WEEKDAYS.map((day) => (
                            <option key={day} value={day}>
                              {day}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="quick-meal-slot"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          Créneau horaire
                        </label>
                        <select
                          id="quick-meal-slot"
                          value={mealSlot}
                          onChange={(e) => setMealSlot(e.target.value)}
                          aria-invalid={Boolean(mealErrors.timeSlot)}
                          className="w-full h-11 px-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-[#005F6B]"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                        {mealErrors.timeSlot && (
                          <p className="mt-1 text-xs text-red-600" role="alert">
                            {mealErrors.timeSlot}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="quick-meal-dish"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          Choisir un plat du {mealDay.toLowerCase()}
                        </label>
                        <select
                          id="quick-meal-dish"
                          value={dishId}
                          onChange={(e) => setDishId(e.target.value)}
                          aria-invalid={Boolean(mealErrors.dishId)}
                          className="w-full h-11 px-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-[#005F6B]"
                        >
                          {availableDayDishes.map((dish) => (
                            <option key={dish.id} value={dish.id}>
                              [{dish.category}] {dish.name}
                            </option>
                          ))}
                        </select>
                        {mealErrors.dishId && (
                          <p className="mt-1 text-xs text-red-600" role="alert">
                            {mealErrors.dishId}
                          </p>
                        )}
                      </div>
                    </div>

                    {selectedDish && (
                      <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1.5 text-sm">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-slate-900">{selectedDish.name}</span>
                          <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                            {selectedDish.category} · {selectedDish.calories} kcal
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{selectedDish.description}</p>
                        <p className="text-xs flex items-center gap-1.5 pt-1">
                          {selectedDish.hasAllergens ? (
                            <>
                              <AlertTriangle
                                className="w-3.5 h-3.5 text-amber-700 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="text-amber-900 font-medium">
                                Allergènes : {selectedDish.allergens.join(', ')}
                              </span>
                            </>
                          ) : (
                            <>
                              <Check
                                className="w-3.5 h-3.5 text-[#005F6B] shrink-0"
                                aria-hidden="true"
                              />
                              <span className="text-[#005F6B] font-medium">
                                Sans allergène majeur
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    )}

                    {authReady && (!user || !user.emailVerified) && (
                      <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs text-slate-700 leading-relaxed">
                          <strong className="font-semibold text-slate-900 block mb-0.5">
                            Identification collaborateur par compte Google
                          </strong>
                          Connectez-vous pour enregistrer chaque plat en base et permettre sa
                          vérification automatique par l’administrateur.
                        </div>
                        <button
                          type="button"
                          onClick={onSignIn}
                          className="px-4 py-2 min-h-[38px] bg-white hover:bg-blue-100 text-slate-900 border border-blue-300 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Se connecter avec Google
                        </button>
                      </div>
                    )}

                    {authNotice && (
                      <p
                        role="alert"
                        className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3"
                      >
                        {authNotice}
                      </p>
                    )}

                    {submitError && (
                      <p
                        role="alert"
                        className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3"
                      >
                        {submitError}
                      </p>
                    )}

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full sm:w-auto px-6 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {isSubmitting ? 'Enregistrement en base...' : 'Enregistrer la commande'}
                      </button>
                      {user?.emailVerified && (
                        <span className="text-xs text-slate-500">
                          Enregistré sous <span className="font-medium">{user.email}</span>
                        </span>
                      )}
                    </div>
                  </form>
                )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
