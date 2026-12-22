import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  DISH_UNIT_PRICE_FR,
  getProviderName,
  isProviderId,
  MENU_ITEMS,
  PROVIDERS,
  WEEKDAYS,
  WEEKLY_MENU,
} from '../data/menuData';
import { createOrdersExcelArrayBuffer } from './excelExport';
import {
  addItemToCart,
  applyElapsedTimeOrderStatuses,
  buildOrdersByDayAndStatusChartData,
  calculateCartTotals,
  computeAdminOrderStats,
  computeReservedDishesTotal,
  deleteAdminOrder,
  extractProviderFromNotes,
  filterAdminOrders,
  filterMenuItems,
  formatFrancs,
  formatOrdersCsv,
  generateReferenceCode,
  INITIAL_ADMIN_ORDERS,
  removeCartItem,
  resolveOrderStatusByElapsedTime,
  resolveOrderWeekday,
  updateAdminOrderStatus,
  updateCartItemQuantity,
  validateAdminAccessCodeInput,
  validateBookingForm,
  validateOrderForm,
  validateQuickMealBooking,
  verifyReservationAgainstCatalog,
} from './restaurantLogic';

test('WEEKLY_MENU covers all 5 weekdays and includes THIEP, MAFE, YASSA, MBAXALOU SALOUM, SANDWICH, and DAXIN with photos', () => {
  assert.equal(WEEKLY_MENU.length, 5);
  assert.deepEqual(
    WEEKLY_MENU.map((entry) => entry.day),
    WEEKDAYS
  );

  const requiredDishIds = ['thiep', 'mafe', 'yassa', 'mbaxalou-saloum', 'sandwich', 'daxin'];
  for (const id of requiredDishIds) {
    const dish = MENU_ITEMS.find((item) => item.id === id);
    assert.ok(dish, `Missing dish ${id}`);
    assert.ok(
      dish.image &&
        (dish.image.startsWith('/src/assets/images/dish_') ||
          dish.image.startsWith('/assets/aistudio/')),
      `Missing photo for ${id}`
    );
    if (id === 'thiep') {
      assert.equal(dish.image, '/assets/aistudio/image_7ee4d5b2.png');
    }
    if (id === 'mafe') {
      assert.equal(dish.image, '/assets/aistudio/image_16f2b48d.png');
    }
    if (id === 'yassa') {
      assert.equal(dish.image, '/assets/aistudio/image_9d4334f3.png');
    }
    if (id === 'mbaxalou-saloum') {
      assert.equal(dish.image, '/assets/aistudio/image_8db973ea.png');
    }
    if (id === 'sandwich') {
      assert.equal(dish.image, '/assets/aistudio/image_2da18139.png');
    }
    if (id === 'daxin') {
      assert.equal(dish.image, '/assets/aistudio/image_9efd2d96.png');
    }
    assert.equal(dish.featured, true);
  }

  for (const dayMenu of WEEKLY_MENU) {
    assert.ok(dayMenu.dishes.length >= 4, `${dayMenu.day} should have at least 4 dishes`);
    for (const dish of dayMenu.dishes) {
      assert.ok(dish.name.length > 0);
      assert.ok(dish.description.length > 0);
      assert.equal(dish.price, DISH_UNIT_PRICE_FR);
      assert.equal(dish.price, 1000);
      assert.equal(dish.hasAllergens, dish.allergens.length > 0);
    }
  }
});

test('filterMenuItems filters by weekday, category, dietary preference (including no-allergens), and search', () => {
  const tuesdayDishes = filterMenuItems(MENU_ITEMS, {
    day: 'Mardi',
    category: 'Tous',
    dietary: 'all',
    search: '',
  });
  assert.ok(tuesdayDishes.every((item) => item.availableDays.includes('Mardi')));

  const sampleItems = [
    ...MENU_ITEMS,
    {
      ...MENU_ITEMS[0],
      id: 'sample-no-allergens',
      allergens: [],
      hasAllergens: false,
    },
  ];
  const noAllergens = filterMenuItems(sampleItems, {
    day: 'Toute la semaine',
    category: 'Tous',
    dietary: 'no-allergens',
    search: '',
  });
  assert.equal(noAllergens.length, 1);
  assert.ok(noAllergens.every((item) => !item.hasAllergens && item.allergens.length === 0));

  const gfMains = filterMenuItems(MENU_ITEMS, {
    day: 'Lundi',
    category: 'Plats',
    dietary: 'gluten-free',
    search: 'thiep',
  });
  assert.equal(gfMains.length, 1);
  assert.equal(gfMains[0].id, 'thiep');
});

test('cart operations add variants, step quantities, remove items, and compute total in francs (1000 fr/plat)', () => {
  const mafe = MENU_ITEMS.find((item) => item.id === 'mafe')!;
  let cart = addItemToCart([], mafe, 'Accompagnement riz blanc parfumé');
  assert.equal(cart.length, 1);
  assert.equal(cart[0].unitPrice, 1000);
  assert.equal(cart[0].quantity, 1);

  cart = addItemToCart(cart, mafe, 'Supplément légumes racines rôtis');
  assert.equal(cart.length, 2);
  assert.equal(cart[1].unitPrice, 1000);

  cart = updateCartItemQuantity(cart, cart[0].cartKey, 1);
  assert.equal(cart[0].quantity, 2);

  const totals = calculateCartTotals(cart);
  assert.equal(totals.itemCount, 3);
  assert.equal(totals.totalTTC, 3000);
  assert.equal(formatFrancs(totals.totalTTC), '3000 fr');

  cart = updateCartItemQuantity(cart, cart[1].cartKey, -1);
  assert.equal(cart.length, 1);

  cart = removeCartItem(cart, cart[0].cartKey);
  assert.equal(cart.length, 0);
});

test('validateQuickMealBooking enforces valid employee ID, day, time slot, and dish', () => {
  const invalid = validateQuickMealBooking({
    employeeId: '12',
    day: 'Lundi',
    timeSlot: '',
    dishId: '',
  });
  assert.ok(invalid.employeeId);
  assert.ok(invalid.timeSlot);
  assert.ok(invalid.dishId);

  const validNumeric = validateQuickMealBooking({
    employeeId: '12549',
    day: 'Mercredi',
    timeSlot: '12h45 – 13h15',
    dishId: 'thiep',
  });
  assert.deepEqual(validNumeric, {});

  const valid = validateQuickMealBooking({
    employeeId: 'CNX-4821',
    day: 'Mercredi',
    timeSlot: '12h45 – 13h15',
    dishId: 'thiep',
    trayCount: 5,
  });
  assert.deepEqual(valid, {});

  const invalidTrayZero = validateQuickMealBooking({
    employeeId: '12549',
    day: 'Mercredi',
    timeSlot: '12h45 – 13h15',
    dishId: 'thiep',
    trayCount: 0,
  });
  assert.ok(invalidTrayZero.trayCount);

  const invalidTraySix = validateQuickMealBooking({
    employeeId: '12549',
    day: 'Mercredi',
    timeSlot: '12h45 – 13h15',
    dishId: 'thiep',
    trayCount: 6,
  });
  assert.ok(invalidTraySix.trayCount);
});

test('validateOrderForm requires employee ID and valid employee contact details', () => {
  const invalid = validateOrderForm({
    employeeId: '',
    fullName: '',
    email: 'not-an-email',
    department: '',
    provider: 'inconnu',
    timeSlot: '',
  });
  assert.ok(invalid.employeeId);
  assert.ok(invalid.fullName);
  assert.ok(invalid.email);
  assert.ok(invalid.department);
  assert.ok(invalid.provider);
  assert.ok(invalid.timeSlot);

  const valid = validateOrderForm({
    employeeId: 'CNX-4821',
    fullName: 'Claire Moreau',
    email: 'claire.moreau@concentrix.com',
    department: 'Design · Bâtiment A',
    provider: 'presta2',
    timeSlot: '12h15 – 12h45',
  });
  assert.deepEqual(valid, {});
});

test('validateBookingForm enforces guest bounds per mode and required fields', () => {
  const invalidTable = validateBookingForm({
    mode: 'table',
    fullName: 'Marc',
    email: 'marc@concentrix.com',
    guests: 30,
    date: '',
    formulaOrSlot: '',
  });
  assert.ok(invalidTable.guests);
  assert.ok(invalidTable.date);
  assert.ok(invalidTable.formulaOrSlot);
  assert.equal(invalidTable.fullName, undefined);

  const validCatering = validateBookingForm({
    mode: 'catering',
    fullName: 'Sophie Laurent',
    email: 'sophie.laurent@concentrix.com',
    guests: 45,
    date: '2026-12-15',
    formulaOrSlot: 'Plateaux Bento Réunion (Livraison en salle)',
  });
  assert.deepEqual(validCatering, {});
  assert.equal(generateReferenceCode('CNX', 42), 'CNX-2026-0042');
});

test('admin order filtering, stats calculation, status transition, deletion, and CSV export work reliably', () => {
  assert.ok(INITIAL_ADMIN_ORDERS.length >= 5);

  const onlyPlateaus = filterAdminOrders(INITIAL_ADMIN_ORDERS, {
    type: 'plateau',
    status: 'all',
    search: '',
  });
  assert.equal(onlyPlateaus.length, 2);
  assert.ok(onlyPlateaus.every((o) => o.type === 'plateau'));

  const searchByBadge = filterAdminOrders(INITIAL_ADMIN_ORDERS, {
    type: 'all',
    status: 'all',
    search: 'cnx-4821',
  });
  assert.equal(searchByBadge.length, 1);
  assert.equal(searchByBadge[0].reference, 'CNX-2026-0412');

  const stats = computeAdminOrderStats(INITIAL_ADMIN_ORDERS);
  assert.equal(stats.totalOrders, 5);
  assert.equal(stats.pendingCount, 1);
  assert.equal(stats.inProgressOrReadyCount, 2);
  assert.equal(stats.servedCount, 2);
  assert.equal(stats.totalRevenueTTC, 3000);
  assert.equal(
    computeReservedDishesTotal([
      { itemCount: 2, type: 'plateau', status: 'en_attente' },
      { itemCount: 1, type: 'plat', status: 'prete' },
      { itemCount: 1, type: 'plat', status: 'annulee' },
    ]),
    3000
  );

  const updated = updateAdminOrderStatus(INITIAL_ADMIN_ORDERS, 'CNX-2026-0412', 'annulee');
  assert.equal(updated.find((o) => o.reference === 'CNX-2026-0412')?.status, 'annulee');
  const statsAfterCancel = computeAdminOrderStats(updated);
  assert.equal(statsAfterCancel.cancelledCount, 1);
  assert.equal(statsAfterCancel.totalRevenueTTC, 2000);

  const afterDelete = deleteAdminOrder(updated, 'CNX-2026-0412');
  assert.equal(afterDelete.length, 4);

  const csv = formatOrdersCsv(INITIAL_ADMIN_ORDERS);
  assert.ok(csv.startsWith('"Référence";') || csv.startsWith('Référence;'));
  assert.ok(csv.includes('CNX-2026-0412'));
  assert.ok(csv.includes('1000 fr'));
  assert.equal(csv.includes('€'), false);
});

test('verifyReservationAgainstCatalog identifies dishes, allergens, schedule, badge, and duplicates', () => {
  const customCatalog = [
    ...MENU_ITEMS,
    {
      ...MENU_ITEMS[0],
      id: 'salade-sans-allergene',
      name: 'SALADE — Bol sans allergène',
      allergens: [],
      hasAllergens: false,
      availableDays: ['Lundi', 'Mardi'] as typeof MENU_ITEMS[number]['availableDays'],
    },
  ];

  // 1. Valid allergen-free dish -> 'verifie'
  const cleanOrder = verifyReservationAgainstCatalog(
    {
      reference: 'EMP-2026-9001',
      type: 'plat',
      status: 'en_attente',
      customerName: 'Test Collaborateur',
      employeeId: 'CNX-7711',
      day: 'Lundi',
      scheduleLabel: 'Lundi · 12h15 – 12h45',
      dishId: 'salade-sans-allergene',
      dishIds: ['salade-sans-allergene'],
      summary: 'SALADE — Bol sans allergène',
      itemCount: 1,
      createdAt: '2026-12-07T10:00:00.000Z',
    },
    customCatalog,
    []
  );
  assert.equal(cleanOrder.autoStatus, 'verifie');
  assert.equal(cleanOrder.dishIdentified, true);
  assert.equal(cleanOrder.dayMatched, true);
  assert.equal(cleanOrder.badgeValid, true);
  assert.equal(cleanOrder.noDuplicate, true);

  // 2. Valid dish with allergens -> 'alerte_allergene'
  const thiepOrder = {
    reference: 'EMP-2026-9002',
    type: 'plat' as const,
    status: 'en_attente' as const,
    customerName: 'Claire Moreau',
    employeeId: 'CNX-4821',
    day: 'Lundi' as const,
    scheduleLabel: 'Lundi · 12h15 – 12h45',
    dishId: 'thiep',
    dishIds: ['thiep'],
    summary: 'THIEP — Thiéboudienne au poisson',
    itemCount: 1,
    createdAt: '2026-12-07T10:05:00.000Z',
  };
  const allergenReport = verifyReservationAgainstCatalog(thiepOrder, customCatalog, [thiepOrder]);
  assert.equal(allergenReport.autoStatus, 'alerte_allergene');
  assert.deepEqual(allergenReport.allergens, ['Poisson']);

  // 3. Unknown dish ID -> 'anomalie'
  const unknownDish = verifyReservationAgainstCatalog(
    { ...thiepOrder, reference: 'EMP-2026-9003', dishId: 'inconnu', dishIds: ['inconnu'] },
    customCatalog,
    []
  );
  assert.equal(unknownDish.autoStatus, 'anomalie');
  assert.equal(unknownDish.dishIdentified, false);

  // 4. Wrong weekday (THIEP is not served on Mardi) -> 'anomalie'
  const wrongDay = verifyReservationAgainstCatalog(
    { ...thiepOrder, reference: 'EMP-2026-9004', day: 'Mardi' },
    customCatalog,
    []
  );
  assert.equal(wrongDay.autoStatus, 'anomalie');
  assert.equal(wrongDay.dayMatched, false);

  // 5. Invalid employee badge -> 'anomalie'
  const invalidBadge = verifyReservationAgainstCatalog(
    { ...thiepOrder, reference: 'EMP-2026-9005', employeeId: '12' },
    customCatalog,
    []
  );
  assert.equal(invalidBadge.autoStatus, 'anomalie');
  assert.equal(invalidBadge.badgeValid, false);

  // 6. Duplicate reservation for same employee + day + dish -> 'anomalie'
  const duplicateReport = verifyReservationAgainstCatalog(
    { ...thiepOrder, reference: 'EMP-2026-9006' },
    customCatalog,
    [thiepOrder, { ...thiepOrder, reference: 'EMP-2026-9006' }]
  );
  assert.equal(duplicateReport.autoStatus, 'anomalie');
  assert.equal(duplicateReport.noDuplicate, false);
});

test('validateAdminAccessCodeInput enforces length bounds and confirmation match', () => {
  const shortErr = validateAdminAccessCodeInput('123');
  assert.ok(shortErr.code);

  const mismatchErr = validateAdminAccessCodeInput('CNX-2026', 'CNX-9999', true);
  assert.equal(mismatchErr.code, undefined);
  assert.ok(mismatchErr.confirmCode);

  assert.deepEqual(validateAdminAccessCodeInput('CNX-2026', 'CNX-2026', true), {});
});

test('resolveOrderStatusByElapsedTime marks orders prete at 30 min and servie at 40 min', () => {
  const baseTime = Date.parse('2026-12-11T12:00:00.000Z');
  const createdAt = '2026-12-11T12:00:00.000Z';

  assert.equal(
    resolveOrderStatusByElapsedTime({ status: 'en_attente', createdAt }, baseTime + 29 * 60_000),
    'en_attente'
  );
  assert.equal(
    resolveOrderStatusByElapsedTime({ status: 'en_attente', createdAt }, baseTime + 30 * 60_000),
    'prete'
  );
  assert.equal(
    resolveOrderStatusByElapsedTime({ status: 'en_preparation', createdAt }, baseTime + 35 * 60_000),
    'prete'
  );
  assert.equal(
    resolveOrderStatusByElapsedTime({ status: 'en_preparation', createdAt }, baseTime + 40 * 60_000),
    'servie'
  );
  assert.equal(
    resolveOrderStatusByElapsedTime({ status: 'prete', createdAt }, baseTime + 45 * 60_000),
    'servie'
  );
  assert.equal(
    resolveOrderStatusByElapsedTime({ status: 'annulee', createdAt }, baseTime + 50 * 60_000),
    'annulee'
  );

  const updated = applyElapsedTimeOrderStatuses(
    [
      { ...INITIAL_ADMIN_ORDERS[0], status: 'en_attente', createdAt },
      { ...INITIAL_ADMIN_ORDERS[1], status: 'en_preparation', createdAt: '2026-12-11T11:15:00.000Z' },
    ],
    baseTime + 32 * 60_000
  );
  assert.equal(updated[0].status, 'prete');
  assert.equal(updated[1].status, 'servie');
});

test('createOrdersExcelArrayBuffer builds a valid normal Excel .xlsx workbook with Commandes sheet', () => {
  const dishOrders = INITIAL_ADMIN_ORDERS.filter(
    (order) => order.type === 'plat' || order.type === 'plateau'
  );
  const buffer = createOrdersExcelArrayBuffer(dishOrders);
  assert.ok(buffer.byteLength > 0);

  const wb = XLSX.read(buffer, { type: 'array' });
  assert.deepEqual(wb.SheetNames, ['Commandes']);
  const ws = wb.Sheets['Commandes'];
  assert.equal(ws['A2']?.t, 's');
  assert.equal(ws['L2']?.t, 'n');

  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
  assert.equal(rows.length, dishOrders.length);
  assert.equal(rows[0]['Référence'], 'CNX-2026-0412');
  assert.equal(rows[0]['Collaborateur'], 'Claire Moreau');
  assert.equal(rows[0]['Quantité'], 1);
  assert.equal(rows[0]['Montant total (fr)'], 1000);
});

test('buildOrdersByDayAndStatusChartData aggregates orders by weekday and status', () => {
  const emptyChart = buildOrdersByDayAndStatusChartData([]);
  assert.equal(emptyChart.length, 5);
  assert.deepEqual(
    emptyChart.map((d) => d.day),
    ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi']
  );
  assert.ok(emptyChart.every((d) => d.total === 0));

  assert.equal(
    resolveOrderWeekday({
      day: 'Mercredi',
      scheduleLabel: 'Mercredi · 12h15',
      createdAt: '2026-12-07T10:00:00.000Z',
    }),
    'Mercredi'
  );
  assert.equal(
    resolveOrderWeekday({
      scheduleLabel: 'Jeudi · 12h45',
      createdAt: '2026-12-07T10:00:00.000Z',
    }),
    'Jeudi'
  );
  // 2026-12-07 is a Monday (Lundi)
  assert.equal(
    resolveOrderWeekday({
      scheduleLabel: '12h15 – 12h45',
      createdAt: '2026-12-07T10:00:00.000Z',
    }),
    'Lundi'
  );

  const sampleOrders = [
    { ...INITIAL_ADMIN_ORDERS[0], status: 'en_preparation' as const, createdAt: '2026-12-07T09:18:00.000Z' },
    { ...INITIAL_ADMIN_ORDERS[1], day: 'Lundi' as const, status: 'prete' as const },
    { ...INITIAL_ADMIN_ORDERS[4], day: undefined, scheduleLabel: '11h45 – 12h15', status: 'servie' as const, createdAt: '2026-12-08T11:10:00.000Z' },
  ];
  const chart = buildOrdersByDayAndStatusChartData(sampleOrders);
  const monday = chart.find((d) => d.day === 'Lundi')!;
  const tuesday = chart.find((d) => d.day === 'Mardi')!;
  assert.equal(monday.en_preparation, 1);
  assert.equal(monday.prete, 1);
  assert.equal(monday.total, 2);
  assert.equal(tuesday.servie, 1);
  assert.equal(tuesday.total, 1);
});

test('weekly traceability filters admin orders by weekKey and exports Semaine column in CSV and Excel', () => {
  const week51Order = {
    ...INITIAL_ADMIN_ORDERS[0],
    reference: 'CNX-2026-W51',
    day: 'Lundi' as const,
    scheduleLabel: 'Lundi 14/12/2026 · 12h15 – 12h45',
    createdAt: '2026-12-14T09:00:00.000Z',
  };
  const week50Order = {
    ...INITIAL_ADMIN_ORDERS[1],
    reference: 'EMP-2026-W50',
    day: 'Mardi' as const,
    scheduleLabel: 'Mardi 08/12/2026 · 12h45 – 13h15',
    createdAt: '2026-12-08T08:45:00.000Z',
  };

  const onlyWeek51 = filterAdminOrders([week51Order, week50Order], {
    type: 'all',
    status: 'all',
    weekKey: '2026-W51',
    search: '',
  });
  assert.equal(onlyWeek51.length, 1);
  assert.equal(onlyWeek51[0].reference, 'CNX-2026-W51');

  const csv = formatOrdersCsv([week51Order]);
  const [headerLine, dataLine] = csv.split('\n');
  assert.ok(headerLine.includes('Semaine'));
  assert.ok(dataLine.includes('S51'));
  assert.ok(dataLine.includes('14–18 déc. 2026'));

  const buffer = createOrdersExcelArrayBuffer([week51Order]);
  const wb = XLSX.read(buffer, { type: 'array' });
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['Commandes']);
  assert.equal(rows[0]['Semaine'], 'S51 · 14–18 déc. 2026');
});

test('provider selection, notes extraction, admin filtering, and CSV/Excel exports work properly', () => {
  assert.deepEqual(
    PROVIDERS.map((p) => p.id),
    ['presta1', 'presta2']
  );
  assert.equal(isProviderId('presta1'), true);
  assert.equal(isProviderId('presta2'), true);
  assert.equal(isProviderId('presta3'), false);
  assert.equal(getProviderName('presta1'), 'Presta 1');
  assert.equal(getProviderName('presta2'), 'Presta 2');

  const validWithProvider = validateQuickMealBooking({
    employeeId: '12549',
    day: 'Lundi',
    timeSlot: '12h15 – 12h45',
    dishId: 'thiep',
    providerId: 'presta2',
  });
  assert.deepEqual(validWithProvider, {});

  const invalidWithProvider = validateQuickMealBooking({
    employeeId: '12549',
    day: 'Lundi',
    timeSlot: '12h15 – 12h45',
    dishId: 'thiep',
    providerId: 'invalide' as unknown as 'presta1',
  });
  assert.ok(invalidWithProvider.providerId);

  assert.equal(
    extractProviderFromNotes('Prestataire : Presta 1 · Sans allergène majeur'),
    'presta1'
  );
  assert.equal(extractProviderFromNotes('Prestataire : Presta 2'), 'presta2');
  assert.equal(extractProviderFromNotes('Sans allergène majeur'), undefined);

  const orderP1 = {
    ...INITIAL_ADMIN_ORDERS[0],
    reference: 'CNX-P1',
    providerId: 'presta1' as const,
  };
  const orderP2FromNotes = {
    ...INITIAL_ADMIN_ORDERS[1],
    reference: 'EMP-P2',
    notes: 'Prestataire : Presta 2 · Allergènes déclarés : Poisson',
  };

  const onlyP2 = filterAdminOrders([orderP1, orderP2FromNotes], {
    type: 'all',
    status: 'all',
    providerId: 'presta2',
    search: '',
  });
  assert.equal(onlyP2.length, 1);
  assert.equal(onlyP2[0].reference, 'EMP-P2');

  const searchByProviderName = filterAdminOrders([orderP1, orderP2FromNotes], {
    type: 'all',
    status: 'all',
    search: 'presta 1',
  });
  assert.equal(searchByProviderName.length, 1);
  assert.equal(searchByProviderName[0].reference, 'CNX-P1');

  const csv = formatOrdersCsv([orderP1, orderP2FromNotes]);
  const [headerLine, line1, line2] = csv.split('\n');
  assert.ok(headerLine.includes('Prestataire'));
  assert.ok(line1.includes('Presta 1'));
  assert.ok(line2.includes('Presta 2'));

  const buffer = createOrdersExcelArrayBuffer([orderP1, orderP2FromNotes]);
  const wb = XLSX.read(buffer, { type: 'array' });
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['Commandes']);
  assert.equal(rows[0]['Prestataire'], 'Presta 1');
  assert.equal(rows[1]['Prestataire'], 'Presta 2');
});


