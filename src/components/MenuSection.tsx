import { AlertTriangle, Calendar, Check, ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';
import {
  type MenuCategory,
  type MenuItem,
  type WeekdayKey,
  type WeeklyDayMenu,
} from '../data/menuData';
import { formatFrancs } from '../utils/restaurantLogic';
import type { ServiceWeekInfo } from '../utils/weeklyDateUtils';
import { DishImage } from './DishImage';

interface MenuSectionProps {
  items: MenuItem[];
  weeklyMenu: WeeklyDayMenu[];
  weekInfo: ServiceWeekInfo;
  weekOffset: number;
  onWeekOffsetChange: (nextOffset: number) => void;
  selectedDay: WeekdayKey | 'Toute la semaine';
  category: MenuCategory | 'Tous';
  search: string;
  onDayChange: (day: WeekdayKey | 'Toute la semaine') => void;
  onCategoryChange: (cat: MenuCategory | 'Tous') => void;
  onSearchChange: (value: string) => void;
  onResetFilters: () => void;
  onSelectDish: (dish: MenuItem) => void;
  onQuickAdd: (dish: MenuItem) => void;
}

const CATEGORIES: Array<MenuCategory | 'Tous'> = [
  'Tous',
  'Plats',
];

const FEATURED_TITLE_BG_CLASSES: Record<string, string> = {
  thiep: 'bg-[#2dccb9]',
  mafe: 'bg-[#1ed6bb]',
  yassa: 'bg-[#08e1c1]',
  'mbaxalou-saloum': 'bg-[#a0f2e4]',
  sandwich: 'bg-[#26d6c6]',
  daxin: 'bg-[#18cdc3]',
};

export function MenuSection({
  items,
  weeklyMenu,
  weekInfo,
  weekOffset,
  onWeekOffsetChange,
  selectedDay,
  category,
  search,
  onDayChange,
  onCategoryChange,
  onSearchChange,
  onResetFilters,
  onSelectDish,
  onQuickAdd,
}: MenuSectionProps) {
  const featuredItems = items.filter((item) => item.featured && item.image);
  const showFeaturedGrid = featuredItems.length > 0;
  const activeDayMeta = weeklyMenu.find((entry) => entry.day === selectedDay);

  return (
    <section
      id="la-carte"
      className="py-16 lg:py-20 bg-[#07555b] border-b border-white/15"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        {/* Section Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 bg-[#053f44]/85 border border-white/15 rounded-xl p-5 sm:p-6 shadow-lg shadow-slate-950/25">
          <div>
            <p
              data-testid="menu-week-range"
              className="text-sm font-medium text-teal-100 mb-2 inline-flex items-center gap-2"
            >
              <Calendar className="w-4 h-4 text-[#ff7a18] shrink-0" aria-hidden="true" />
              <span>
                Menu hebdomadaire · {weekInfo.rangeLabel} ·{' '}
                <span className="font-mono text-white">S{String(weekInfo.isoWeekNumber).padStart(2, '0')}</span>
              </span>
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              La carte de la semaine & <span className="plats-orange-glow">PLATS</span>
            </h2>
          </div>

          <div
            role="group"
            aria-label="Changer de semaine"
            className="flex items-center gap-1.5 bg-[#0b2247] border border-blue-900 rounded-xl p-1 self-start md:self-auto shrink-0"
          >
            <button
              type="button"
              onClick={() => onWeekOffsetChange(weekOffset - 1)}
              aria-label="Semaine précédente"
              className="w-9 h-9 inline-flex items-center justify-center text-blue-100 hover:text-white hover:bg-blue-800/70 rounded-lg transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onWeekOffsetChange(0)}
              data-testid="menu-current-week-btn"
              className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                weekOffset === 0
                  ? 'bg-[#2563eb] text-white'
                  : 'text-blue-100 hover:text-white hover:bg-blue-800/70'
              }`}
            >
              {weekOffset === 0
                ? 'Semaine en cours'
                : `Semaine S${String(weekInfo.isoWeekNumber).padStart(2, '0')}`}
            </button>
            <button
              type="button"
              onClick={() => onWeekOffsetChange(weekOffset + 1)}
              aria-label="Semaine suivante"
              className="w-9 h-9 inline-flex items-center justify-center text-blue-100 hover:text-white hover:bg-blue-800/70 rounded-lg transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Weekly Day Selector */}
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Sélectionner un jour de la semaine"
            className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0b2247] border border-blue-900 rounded-xl"
          >
            <button
              type="button"
              aria-pressed={selectedDay === 'Toute la semaine'}
              onClick={() => onDayChange('Toute la semaine')}
              className={`px-3.5 py-2 min-h-[38px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedDay === 'Toute la semaine'
                  ? 'bg-[#2563eb] text-white'
                  : 'text-blue-100 hover:text-white hover:bg-blue-800/70'
              }`}
            >
              Toute la semaine
            </button>
            {weeklyMenu.map((dayEntry) => {
              const active = selectedDay === dayEntry.day;
              return (
                <button
                  key={dayEntry.day}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onDayChange(dayEntry.day)}
                  className={`px-3.5 py-2 min-h-[38px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#2563eb] text-white font-semibold'
                      : 'text-blue-100 hover:text-white hover:bg-blue-800/70'
                  }`}
                >
                  {dayEntry.day} · {dayEntry.dateLabel}
                </button>
              );
            })}
          </div>

          {activeDayMeta && (
            <p className="text-xs font-medium text-teal-50 bg-[#053f44]/85 border border-white/15 rounded-lg px-3 py-1.5">
              Thème du {activeDayMeta.day.toLowerCase()} :{' '}
              <span className="text-white font-semibold">{activeDayMeta.theme}</span>
            </p>
          )}
        </div>

        {/* Interactive Filter Toolbar */}
        <div className="bg-[#246a32] text-[#2556d0] border border-slate-200 rounded-xl p-4 mb-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {/* Category filter tabs */}
            <div
              role="group"
              aria-label="Filtrer par catégorie"
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                const activeBg = cat === 'Tous' ? 'bg-[#6eb3f1]' : 'bg-white';
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onCategoryChange(cat)}
                    className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? `${activeBg} text-slate-900 shadow-xs`
                        : cat === 'Tous'
                          ? 'bg-[#6eb3f1] text-slate-600 hover:text-slate-900'
                          : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search input */}
          <div className="relative w-full lg:w-72 shrink-0">
            <label htmlFor="menu-search" className="sr-only">
              Rechercher un plat, un ingrédient ou un allergène
            </label>
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="menu-search"
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Rechercher un plat, ingrédient..."
              className="w-full h-10 pl-9 pr-9 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#005F6B] focus:bg-white transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Effacer la recherche"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Empty State */}
        {items.length === 0 ? (
          <div
            data-testid="menu-empty-state"
            className="bg-white border border-blue-200 rounded-xl p-10 text-center"
          >
            <h3 className="font-display text-xl font-semibold text-slate-900 mb-2">
              Aucun plat ne correspond à ces critères
            </h3>
            <p className="text-sm text-slate-600 mb-6">
              Essayez un autre jour ou réinitialisez vos filtres pour consulter l’ensemble de la
              carte Concentrix.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="px-4 py-2.5 min-h-[40px] text-sm font-medium text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="space-y-12">
            {/* Signature Photo Cards */}
            {showFeaturedGrid && (
              <div>
                <div className="flex items-baseline justify-between mb-7 bg-[#053f44]/85 border border-white/15 rounded-lg px-4 py-2.5">
                  <h3 className="font-sans text-base font-semibold text-white">
                    Plats de la semaine en images
                  </h3>
                  <span className="text-xs text-teal-100 font-mono tabular-nums">
                    {featuredItems.length} plat{featuredItems.length > 1 ? 's' : ''} à la carte
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-9">
                  {featuredItems.map((item, idx) => {
                    const dietaryText = [
                      item.vegetarian ? 'Végétarien' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <article
                        key={item.id}
                        data-testid={`menu-card-${item.id}`}
                        className="group bg-white border border-blue-300/30 rounded-xl overflow-visible flex flex-col shadow-xl shadow-slate-950/30 transition-transform duration-200 ease-out"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectDish(item)}
                          aria-label={`Voir les détails de ${item.name}`}
                          className="block w-full px-3.5 -mt-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d4ed8] rounded-xl"
                        >
                          <DishImage
                            src={item.image}
                            alt={item.name}
                            aspectClass="aspect-[4/3]"
                            floating
                            floatingDelay={`${(idx % 3) * 0.45}s`}
                          />
                        </button>

                        <div className="relative z-10 p-5 flex-1 flex flex-col justify-between gap-4">
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                                <span className="whitespace-nowrap">{item.category}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums whitespace-nowrap">
                                  {item.prepMinutes} min
                                </span>
                                {dietaryText && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#005F6B] font-medium whitespace-nowrap">
                                      {dietaryText}
                                    </span>
                                  </>
                                )}
                              </div>
                              <span
                                data-testid={`menu-price-${item.id}`}
                                className="font-mono text-sm font-bold text-[#1e40af] tabular-nums whitespace-nowrap shrink-0"
                              >
                                {formatFrancs(item.price)}
                              </span>
                            </div>

                            <h4 className="text-base font-semibold text-slate-900 leading-snug mb-1.5">
                              <button
                                type="button"
                                onClick={() => onSelectDish(item)}
                                className={`text-left hover:text-[#005F6B] transition-colors cursor-pointer ${FEATURED_TITLE_BG_CLASSES[item.id] ?? ''}`}
                              >
                                {item.name}
                              </button>
                            </h4>

                            <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                              {item.description}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-blue-100 flex items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => onSelectDish(item)}
                              aria-label={`Détails de ${item.name}`}
                              className="text-xs font-medium text-slate-600 hover:text-[#1d4ed8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Détails · <span className="font-mono tabular-nums">{item.calories} kcal</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onQuickAdd(item)}
                              aria-label={`Ajouter ${item.name} au plateau`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-semibold text-[#052e16] bg-[#86efac] hover:bg-[#4ade80] border border-[#4ade80] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Ajouter</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Complete Editorial Menu List */}
            <div className="bg-white border border-blue-300/30 rounded-xl p-6 sm:p-8 shadow-xl shadow-slate-950/30">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-blue-200">
                <h3 className="font-sans text-base font-semibold text-slate-900">
                  {selectedDay === 'Toute la semaine'
                    ? 'Carte complète de la semaine'
                    : `Carte du ${selectedDay.toLowerCase()}`}
                </h3>
                <span
                  data-testid="menu-result-count"
                  className="text-xs text-slate-500 font-mono tabular-nums"
                >
                  {items.length} plat{items.length > 1 ? 's' : ''} affiché{items.length > 1 ? 's' : ''}
                </span>
              </div>

              <ul className="divide-y divide-slate-200/80">
                {items.map((item, idx) => {
                  const metaParts = [
                    item.category,
                    item.provenance,
                    item.vegetarian ? 'Végétarien' : null,
                  ].filter(Boolean);

                  return (
                    <li
                      key={item.id}
                      data-testid={`menu-row-${item.id}`}
                      className="py-4 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1 flex items-start gap-4">
                        {item.image && (
                          <button
                            type="button"
                            onClick={() => onSelectDish(item)}
                            aria-label={`Aperçu de ${item.name}`}
                            className="w-24 sm:w-28 shrink-0 overflow-visible cursor-pointer"
                          >
                            <DishImage
                              src={item.image}
                              alt={item.name}
                              aspectClass="aspect-[4/3]"
                              floating
                              floatingDelay={`${(idx % 3) * 0.45}s`}
                            />
                          </button>
                        )}
                        <div className="relative z-10 min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <button
                              type="button"
                              onClick={() => onSelectDish(item)}
                              className="text-base font-semibold text-slate-900 hover:text-[#005F6B] text-left transition-colors cursor-pointer"
                            >
                              {item.name}
                            </button>
                            <span className="text-xs text-slate-500">{metaParts.join(' · ')}</span>
                          </div>
                        <p className="mt-1 text-sm text-slate-600 max-w-2xl">{item.description}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                          <span className="inline-flex items-center gap-1.5">
                            {item.hasAllergens ? (
                              <>
                                <AlertTriangle
                                  className="w-3.5 h-3.5 text-amber-700 shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="text-amber-900 font-medium">
                                  Allergènes : {item.allergens.join(', ')}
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
                          </span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-500">
                            Jours : {item.availableDays.join(', ')}
                          </span>
                        </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2.5 shrink-0">
                        <span className="font-mono text-sm font-bold text-[#1e40af] tabular-nums whitespace-nowrap mr-1">
                          {formatFrancs(item.price)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectDish(item)}
                          aria-label={`Personnaliser ${item.name}`}
                          className="px-3 py-2 min-h-[40px] text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Détails
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickAdd(item)}
                          aria-label={`Ajouter ${item.name} au plateau`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#052e16] bg-[#86efac] hover:bg-[#4ade80] border border-[#4ade80] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Ajouter</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
