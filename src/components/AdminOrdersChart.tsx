import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  type AdminOrderRecord,
  type AdminOrderStatus,
  buildOrdersByDayAndStatusChartData,
  ORDER_STATUS_LABELS,
  type OrdersByDayChartDatum,
} from '../utils/restaurantLogic';

interface AdminOrdersChartProps {
  orders: AdminOrderRecord[];
  onBackToSite?: () => void;
}

type ChartDisplayMode = 'stacked' | 'grouped';

const STATUS_SERIES: Array<{
  key: AdminOrderStatus;
  label: string;
  color: string;
  swatchClass: string;
}> = [
  {
    key: 'en_attente',
    label: ORDER_STATUS_LABELS.en_attente,
    color: '#d97706',
    swatchClass: 'bg-amber-600',
  },
  {
    key: 'en_preparation',
    label: ORDER_STATUS_LABELS.en_preparation,
    color: '#005F6B',
    swatchClass: 'bg-[#005F6B]',
  },
  {
    key: 'prete',
    label: ORDER_STATUS_LABELS.prete,
    color: '#16a34a',
    swatchClass: 'bg-emerald-600',
  },
  {
    key: 'servie',
    label: ORDER_STATUS_LABELS.servie,
    color: '#1d4ed8',
    swatchClass: 'bg-blue-700',
  },
  {
    key: 'annulee',
    label: ORDER_STATUS_LABELS.annulee,
    color: '#dc2626',
    swatchClass: 'bg-red-600',
  },
];

interface TooltipPayloadEntry {
  dataKey?: string;
  value?: number;
  payload?: OrdersByDayChartDatum;
}

function CustomChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const dayTotal = payload[0]?.payload?.total ?? 0;

  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-md px-3.5 py-2.5 text-xs text-slate-900 min-w-[190px]">
      <div className="flex items-center justify-between gap-4 pb-1.5 mb-1.5 border-b border-slate-100">
        <span className="font-semibold text-slate-900">{label}</span>
        <span className="font-mono font-semibold text-slate-700 tabular-nums">
          {dayTotal} cmd
        </span>
      </div>
      <ul className="space-y-1">
        {STATUS_SERIES.map((series) => {
          const item = payload.find((entry) => entry.dataKey === series.key);
          const count = typeof item?.value === 'number' ? item.value : 0;
          return (
            <li key={series.key} className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span
                  className={`w-2.5 h-2.5 rounded-xs shrink-0 ${series.swatchClass}`}
                  aria-hidden="true"
                />
                <span>{series.label}</span>
              </span>
              <span className="font-mono font-medium text-slate-900 tabular-nums">{count}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AdminOrdersChart({ orders, onBackToSite }: AdminOrdersChartProps) {
  const [displayMode, setDisplayMode] = useState<ChartDisplayMode>('stacked');

  const chartData = useMemo(() => buildOrdersByDayAndStatusChartData(orders), [orders]);

  return (
    <div
      data-testid="admin-orders-chart-card"
      className="bg-white border border-blue-200 rounded-xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Récapitulatif des commandes par jour et par statut
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {orders.length} commande{orders.length > 1 ? 's' : ''} suivie
            {orders.length > 1 ? 's' : ''} · Répartition Lundi – Vendredi
          </p>
        </div>

        <div
          role="group"
          aria-label="Mode d’affichage du graphique"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
        >
          <button
            type="button"
            aria-pressed={displayMode === 'stacked'}
            onClick={() => setDisplayMode('stacked')}
            className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              displayMode === 'stacked'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Empilé
          </button>
          <button
            type="button"
            aria-pressed={displayMode === 'grouped'}
            onClick={() => setDisplayMode('grouped')}
            className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              displayMode === 'grouped'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Groupé
          </button>
        </div>
      </div>

      {/* Explicit accessible text legend */}
      <ul
        aria-label="Légende des statuts de commande"
        className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 pb-2 border-b border-slate-100"
      >
        {STATUS_SERIES.map((series) => (
          <li key={series.key} className="inline-flex items-center gap-2 whitespace-nowrap">
            <span
              className={`w-2.5 h-2.5 rounded-xs shrink-0 ${series.swatchClass}`}
              aria-hidden="true"
            />
            <span>{series.label}</span>
          </li>
        ))}
      </ul>

      {orders.length === 0 ? (
        <div
          data-testid="admin-orders-chart-empty"
          className="h-[240px] flex flex-col items-center justify-center text-center px-4 space-y-3"
        >
          <p className="text-sm font-medium text-slate-700">
            Aucune commande à tracer pour cette semaine.
          </p>
          <p className="text-xs text-slate-500 max-w-md">
            Dès qu’un collaborateur enregistre un plat ou valide un plateau, la répartition par jour
            et par statut apparaît ici automatiquement.
          </p>
          {onBackToSite && (
            <button
              type="button"
              onClick={onBackToSite}
              className="px-4 py-2 min-h-[38px] text-xs font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors cursor-pointer"
            >
              Voir la carte des plats
            </button>
          )}
        </div>
      ) : (
        <div data-testid="admin-orders-chart-container" className="w-full h-[270px] min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              barCategoryGap="22%"
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="day"
                tick={{ fill: '#475569', fontSize: 12, fontWeight: 500 }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#64748b', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                content={<CustomChartTooltip />}
              />
              {STATUS_SERIES.map((series, idx) => (
                <Bar
                  key={series.key}
                  dataKey={series.key}
                  name={series.label}
                  fill={series.color}
                  stackId={displayMode === 'stacked' ? 'status' : undefined}
                  radius={
                    displayMode === 'grouped'
                      ? [4, 4, 0, 0]
                      : idx === STATUS_SERIES.length - 1
                        ? [4, 4, 0, 0]
                        : [0, 0, 0, 0]
                  }
                  maxBarSize={displayMode === 'stacked' ? 44 : 18}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
