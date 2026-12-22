export type MenuCategory = 'Plats';
export type DietaryFilter = 'all' | 'vegetarian' | 'gluten-free' | 'no-allergens';
export type WeekdayKey = 'Lundi' | 'Mardi' | 'Mercredi' | 'Jeudi' | 'Vendredi';

export interface DishOption {
  label: string;
  priceDelta: number;
}

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  description: string;
  provenance: string;
  price: number;
  prepMinutes: number;
  calories: number;
  vegetarian: boolean;
  glutenFree: boolean;
  allergens: string[];
  hasAllergens: boolean;
  availableDays: WeekdayKey[];
  featured: boolean;
  image?: string;
  options?: DishOption[];
}

import { getServiceWeekInfo } from '../utils/weeklyDateUtils';

export interface WeeklyDayMenu {
  day: WeekdayKey;
  dateLabel: string;
  numericDateLabel: string;
  isoDate: string;
  theme: string;
  dishes: MenuItem[];
}

export interface DiningSpace {
  id: string;
  number: string;
  title: string;
  capacity: string;
  summary: string;
  metric: string;
}

export const DISH_UNIT_PRICE_FR = 1000;

export const WEEKDAYS: WeekdayKey[] = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];

// Liste des prestataires disponibles
export const PROVIDERS = [
  { id: 'presta1', name: 'Presta 1' },
  { id: 'presta2', name: 'Presta 2' },
] as const;

export type ProviderId = (typeof PROVIDERS)[number]['id'];

export function isProviderId(value: unknown): value is ProviderId {
  return PROVIDERS.some((provider) => provider.id === value);
}

export function getProviderName(providerId?: string): string {
  return PROVIDERS.find((provider) => provider.id === providerId)?.name ?? PROVIDERS[0].name;
}

export const MENU_ITEMS: MenuItem[] = [
  {
    id: 'thiep',
    name: 'THIEP — Thiéboudienne au poisson',
    category: 'Plats',
    description:
      'Riz parfumé cuit dans un bouillon tomaté aux épices douces, darne de poisson doré, manioc, patate douce, carotte et chou fondant.',
    provenance: 'Recette sénégalaise traditionnelle · Cuisine Concentrix',
    price: DISH_UNIT_PRICE_FR,
    prepMinutes: 14,
    calories: 640,
    vegetarian: false,
    glutenFree: true,
    allergens: ['Poisson'],
    hasAllergens: true,
    availableDays: ['Lundi', 'Mercredi', 'Vendredi'],
    featured: true,
    image: '/assets/aistudio/image_7ee4d5b2.png',
    options: [
      { label: 'THIEP rouge traditionnel', priceDelta: 0 },
      { label: 'THIEP légumes & citron vert à part', priceDelta: 0 },
    ],
  },
  {
    id: 'mafe',
    name: 'MAFE — Bœuf mijoté à l’arachide',
    category: 'Plats',
    description:
      'Émincé de bœuf tendre mijoté longuement dans une sauce onctueuse à la pâte d’arachide torréfiée, tomates, patate douce et riz blanc parfumé.',
    provenance: 'Mijoté maison · Arachide torréfiée',
    price: DISH_UNIT_PRICE_FR,
    prepMinutes: 12,
    calories: 680,
    vegetarian: false,
    glutenFree: true,
    allergens: ['Arachides'],
    hasAllergens: true,
    availableDays: ['Lundi', 'Mardi', 'Jeudi'],
    featured: true,
    image: '/assets/aistudio/image_16f2b48d.png',
    options: [
      { label: 'Accompagnement riz blanc parfumé', priceDelta: 0 },
      { label: 'Supplément légumes racines rôtis', priceDelta: 0 },
    ],
  },
  {
    id: 'yassa',
    name: 'YASSA — Poulet mariné citron vert & oignons',
    category: 'Plats',
    description:
      'Filet de poulet fermier grillé, compotée d’oignons caramélisés au citron vert, moutarde à l’ancienne, olives vertes et riz jasmin.',
    provenance: 'Volaille fermière · Marinade 24 h',
    price: DISH_UNIT_PRICE_FR,
    prepMinutes: 12,
    calories: 590,
    vegetarian: false,
    glutenFree: true,
    allergens: ['Moutarde'],
    hasAllergens: true,
    availableDays: ['Lundi', 'Mercredi', 'Jeudi'],
    featured: true,
    image: '/assets/aistudio/image_9d4334f3.png',
    options: [
      { label: 'Poulet Yassa & riz jasmin', priceDelta: 0 },
      { label: 'Sauce douce sans piment', priceDelta: 0 },
    ],
  },
  {
    id: 'mbaxalou-saloum',
    name: 'MBAXALOU SALOUM — Riz aux arachides & niébé',
    category: 'Plats',
    description:
      'Spécialité du Saloum au riz cuit à la poudre d’arachide grillée, haricots niébé, poisson fumé effiloché, tomates fraîches et persil.',
    provenance: 'Cuisine du Saloum · Préparé sur place',
    price: DISH_UNIT_PRICE_FR,
    prepMinutes: 12,
    calories: 610,
    vegetarian: false,
    glutenFree: true,
    allergens: ['Arachides', 'Poisson'],
    hasAllergens: true,
    availableDays: ['Mardi', 'Mercredi', 'Vendredi'],
    featured: true,
    image: '/assets/aistudio/image_8db973ea.png',
    options: [
      { label: 'Recette traditionnelle au poisson fumé', priceDelta: 0 },
      { label: 'Citron vert & condiment doux à part', priceDelta: 0 },
    ],
  },
  {
    id: 'sandwich',
    name: 'SANDWICH — Baguette grillée',
    category: 'Plats',
    description:
      'Pain baguette artisanal croustillant garni d’effiloché de poulet mariné Yassa, oignons confits au citron, jeunes pousses et sauce légère.',
    provenance: 'Boulangerie du campus · Préparé minute',
    price: DISH_UNIT_PRICE_FR,
    prepMinutes: 5,
    calories: 490,
    vegetarian: false,
    glutenFree: false,
    allergens: ['Gluten', 'Lait', 'Moutarde'],
    hasAllergens: true,
    availableDays: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'],
    featured: true,
    image: '/assets/aistudio/image_2da18139.png',
    options: [
      { label: 'Pain baguette tradition', priceDelta: 0 },
      { label: 'Option pain complet aux céréales', priceDelta: 0 },
    ],
  },
  {
    id: 'daxin',
    name: 'DAXIN — Mijoté d’arachide, tomate & bœuf',
    category: 'Plats',
    description:
      'Ragoût parfumé d’arachide pilée et tomates rôties, morceaux de bœuf fondants, légumes racines de saison et riz vapeur.',
    provenance: 'Recette mijotée · Chef Concentrix',
    price: DISH_UNIT_PRICE_FR,
    prepMinutes: 13,
    calories: 650,
    vegetarian: false,
    glutenFree: true,
    allergens: ['Arachides'],
    hasAllergens: true,
    availableDays: ['Mardi', 'Jeudi', 'Vendredi'],
    featured: true,
    image: '/assets/aistudio/image_9efd2d96.png',
    options: [
      { label: 'Riz vapeur & légumes racines', priceDelta: 0 },
      { label: 'Condiment relevé servi à part', priceDelta: 0 },
    ],
  },
];

const DAY_THEMES: Record<WeekdayKey, string> = {
  Lundi: 'THIEP, MAFE, YASSA & Sandwich',
  Mardi: 'MAFE, MBAXALOU SALOUM & DAXIN',
  Mercredi: 'THIEP, YASSA & MBAXALOU SALOUM',
  Jeudi: 'MAFE, YASSA & DAXIN',
  Vendredi: 'THIEP, MBAXALOU SALOUM & DAXIN',
};

export function buildWeeklyMenu(
  referenceDate: Date = new Date(),
  weekOffset = 0
): WeeklyDayMenu[] {
  const weekInfo = getServiceWeekInfo(referenceDate, weekOffset);
  return weekInfo.days.map((dayInfo) => ({
    day: dayInfo.day,
    dateLabel: dayInfo.shortDateLabel,
    numericDateLabel: dayInfo.numericDateLabel,
    isoDate: dayInfo.isoDate,
    theme: DAY_THEMES[dayInfo.day],
    dishes: MENU_ITEMS.filter((item) => item.availableDays.includes(dayInfo.day)),
  }));
}

export const WEEKLY_MENU: WeeklyDayMenu[] = buildWeeklyMenu();

export const DINING_SPACES: DiningSpace[] = [
  {
    id: 'atrium',
    number: '01.',
    title: 'L’Atrium Central & Comptoir Ouvert',
    capacity: '140 couverts · Service continu 11h45 – 14h30',
    summary:
      'Grande salle baignée de lumière naturelle où les brigades dressent les assiettes à la minute face aux collaborateurs.',
    metric: 'Temps d’attente moyen : 4 min',
  },
  {
    id: 'salon-direction',
    number: '02.',
    title: 'Salons Privés Direction & Clients',
    capacity: '6 à 24 personnes · Service à table dédié',
    summary:
      'Espaces acoustiques réservables pour vos déjeuners d’affaires, comités de direction ou accueils partenaires avec menu en trois temps.',
    metric: 'Privatisation confirmée sous 2 h',
  },
  {
    id: 'traiteur-campus',
    number: '03.',
    title: 'Plateaux Réunion & Cocktails Campus',
    capacity: '10 à 250 convives · Livraison directe en salle',
    summary:
      'Coffrets déjeuners individuels zéro plastique, petits-déjeuners d’accueil et buffets cocktails livrés directement dans vos étages.',
    metric: '98 % de ponctualité sur 1 200 livraisons/an',
  },
];

export const TIME_SLOTS = [
  '11h45 – 12h15',
  '12h15 – 12h45',
  '12h45 – 13h15',
  '13h15 – 13h45',
  '13h45 – 14h15',
];

export const CATERING_FORMULAS = [
  'Déjeuner de Direction (Service à table)',
  'Plateaux Bento Réunion (Livraison en salle)',
  'Petit-déjeuner Accueil Équipe',
  'Cocktail Séminaire & Fin de journée',
];
