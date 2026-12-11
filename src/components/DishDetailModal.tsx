import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import type { MenuItem } from '../data/menuData';
import { formatFrancs } from '../utils/restaurantLogic';
import { DishImage } from './DishImage';

interface DishDetailModalProps {
  dish: MenuItem | null;
  onClose: () => void;
  onAddToCart: (dish: MenuItem, optionLabel: string, quantity: number) => void;
}

export function DishDetailModal({ dish, onClose, onAddToCart }: DishDetailModalProps) {
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (dish) {
      setSelectedOption(dish.options?.[0]?.label ?? 'Standard');
      setQuantity(1);
    }
  }, [dish]);

  useEffect(() => {
    if (!dish) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dish, onClose]);

  if (!dish) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dish-modal-title"
        className="w-full max-w-xl bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="text-xs font-medium text-slate-500 flex items-center gap-2">
            <span>{dish.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{dish.prepMinutes} min</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{dish.calories} kcal</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche du plat"
            className="w-10 h-10 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-5">
          {dish.image && (
            <div className="pt-2 pb-1">
              <DishImage
                src={dish.image}
                alt={dish.name}
                aspectClass="aspect-[16/10]"
                floating
              />
            </div>
          )}

          <div className="relative z-10">
            <div className="flex items-baseline justify-between gap-3">
              <h3 id="dish-modal-title" className="font-display text-2xl font-semibold text-slate-900">
                {dish.name}
              </h3>
              <span className="font-mono text-base font-bold text-[#1e40af] tabular-nums whitespace-nowrap shrink-0">
                {formatFrancs(dish.price)}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{dish.description}</p>
            <p className="mt-2 text-xs text-slate-500">{dish.provenance}</p>
          </div>

          <div className="pt-3 border-t border-slate-200/80 text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
            <span>
              Régime :{' '}
              <strong className="font-medium text-slate-900">
                {[
                  dish.vegetarian ? 'Végétarien' : 'Classique',
                  dish.glutenFree ? 'Sans gluten' : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </strong>
            </span>
            <span>
              Allergènes :{' '}
              <strong className="font-medium text-slate-900">
                {dish.allergens.length > 0 ? dish.allergens.join(', ') : 'Aucun allergène majeur'}
              </strong>
            </span>
          </div>

          {dish.options && dish.options.length > 0 && (
            <fieldset className="pt-3 border-t border-slate-200/80">
              <legend className="text-sm font-semibold text-slate-900 mb-2.5">
                Accompagnement ou format
              </legend>
              <div className="space-y-2">
                {dish.options.map((opt) => {
                  const checked = selectedOption === opt.label;
                  return (
                    <label
                      key={opt.label}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                        checked
                          ? 'border-[#005F6B] bg-[#E6F2F4]/40 text-slate-900'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="dish-option"
                          value={opt.label}
                          checked={checked}
                          onChange={() => setSelectedOption(opt.label)}
                          className="accent-[#005F6B]"
                        />
                        <span>{opt.label}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 border border-slate-200 bg-white rounded-lg p-1">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Diminuer la quantité"
              className="w-9 h-9 inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center font-mono text-sm font-medium tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              aria-label="Augmenter la quantité"
              className="w-9 h-9 inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onAddToCart(dish, selectedOption || 'Standard', quantity);
              onClose();
            }}
            className="flex-1 sm:flex-initial px-5 py-2.5 min-h-[44px] bg-[#86efac] hover:bg-[#4ade80] border border-[#4ade80] text-[#052e16] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Ajouter au plateau{quantity > 1 ? ` (×${quantity})` : ''} · {formatFrancs(dish.price * quantity)}
          </button>
        </div>
      </div>
    </div>
  );
}
