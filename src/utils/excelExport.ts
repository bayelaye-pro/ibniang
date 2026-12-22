import * as XLSX from 'xlsx';
import { DISH_UNIT_PRICE_FR, getProviderName } from '../data/menuData';
import {
  type AdminOrderRecord,
  AUTO_VERIFICATION_LABELS,
  extractProviderFromNotes,
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
} from './restaurantLogic';
import { resolveOrderWeekTraceability } from './weeklyDateUtils';

export interface OrdersExcelRow {
  Référence: string;
  Semaine: string;
  Type: string;
  Statut: string;
  Collaborateur: string;
  'Identifiant employé': string;
  'E-mail': string;
  'Lieu / Service': string;
  'Créneau / Date': string;
  'Code(s) Plat': string;
  'Plat(s) commandé(s)': string;
  Quantité: number;
  'Montant total (fr)': number;
  'Vérification auto': string;
  'Date de création': string;
  Prestataire: string;
}

function formatDateForExcel(iso: string): string {
  try {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleString('fr-FR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function buildOrdersExcelRows(orders: AdminOrderRecord[]): OrdersExcelRow[] {
  return orders.map((order) => {
    const trace = resolveOrderWeekTraceability(order.scheduleLabel, order.createdAt);
    const dishCode =
      order.dishIds && order.dishIds.length > 0
        ? order.dishIds.map((id) => id.toUpperCase()).join(', ')
        : (order.dishId?.toUpperCase() ?? '');
    const amount =
      order.type === 'plat' || order.type === 'plateau'
        ? Math.round(order.totalTTC ?? order.itemCount * DISH_UNIT_PRICE_FR)
        : 0;

    return {
      Référence: order.reference,
      Semaine: trace.compactLabel,
      Type: ORDER_TYPE_LABELS[order.type],
      Statut: ORDER_STATUS_LABELS[order.status],
      Collaborateur: order.customerName,
      'Identifiant employé': order.employeeId ?? '',
      'E-mail': order.email ?? order.ownerEmail ?? '',
      'Lieu / Service': order.departmentOrLocation ?? '',
      'Créneau / Date': order.scheduleLabel,
      'Code(s) Plat': dishCode,
      'Plat(s) commandé(s)': order.summary,
      Quantité: order.itemCount,
      'Montant total (fr)': amount,
      'Vérification auto': order.autoVerificationStatus
        ? AUTO_VERIFICATION_LABELS[order.autoVerificationStatus]
        : 'En attente',
      'Date de création': formatDateForExcel(order.createdAt),
      Prestataire: (() => {
        const providerId = order.providerId ?? extractProviderFromNotes(order.notes);
        return providerId ? getProviderName(providerId) : '';
      })(),
    };
  });
}

export function createOrdersExcelArrayBuffer(orders: AdminOrderRecord[]): ArrayBuffer {
  const rows = buildOrdersExcelRows(orders);
  const worksheet = XLSX.utils.json_to_sheet(rows);

  const keys = (rows[0] ? Object.keys(rows[0]) : [
    'Référence',
    'Semaine',
    'Type',
    'Statut',
    'Collaborateur',
    'Identifiant employé',
    'E-mail',
    'Lieu / Service',
    'Créneau / Date',
    'Code(s) Plat',
    'Plat(s) commandé(s)',
    'Quantité',
    'Montant total (fr)',
    'Vérification auto',
    'Date de création',
    'Prestataire',
  ]) as Array<keyof OrdersExcelRow>;

  worksheet['!cols'] = keys.map((key) => {
    const headerLen = String(key).length;
    const maxDataLen = rows.reduce((max, row) => {
      const len = String(row[key] ?? '').length;
      return len > max ? len : max;
    }, 0);
    return {
      wch: Math.min(46, Math.max(12, Math.max(headerLen, maxDataLen) + 3)),
    };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Commandes');

  const raw = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as
    | ArrayBuffer
    | ArrayBufferView
    | number[];
  if (raw instanceof ArrayBuffer) {
    return raw;
  }
  if (ArrayBuffer.isView(raw)) {
    const copy = new Uint8Array(raw.byteLength);
    copy.set(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
    return copy.buffer;
  }
  return new Uint8Array(raw).buffer;
}
