/**
 * Koufu @ NTU menu config — the single source of truth for stalls and dishes.
 * To use the real stall list: edit STALLS below, then run `npm run db:reset`
 * so the generated history matches the new menu.
 */

export const FOOD_COURT = {
  name: "Koufu",
  location: "NTU",
  fullName: "Koufu @ NTU",
};

export const COMPONENTS = [
  "rice",
  "protein",
  "vegetables",
  "noodles",
  "soup",
  "other",
] as const;
export type Component = (typeof COMPONENTS)[number];

export const COMPONENT_LABELS: Record<Component, string> = {
  rice: "Rice",
  protein: "Meat & protein",
  vegetables: "Vegetables",
  noodles: "Noodles",
  soup: "Soup & sauce",
  other: "Other",
};

// Rough ingredient cost to the vendor, S$ per kg — used for "cost of waste" estimates.
export const COST_PER_KG: Record<Component, number> = {
  rice: 1.8,
  protein: 11,
  vegetables: 5,
  noodles: 2.5,
  soup: 1.2,
  other: 4,
};

export type Portion = "SMALL" | "REGULAR" | "LARGE";

export const PORTIONS: Record<
  Portion,
  { label: string; short: string; multiplier: number; priceDeltaCents: number }
> = {
  SMALL: { label: "Small", short: "S", multiplier: 0.75, priceDeltaCents: -50 },
  REGULAR: { label: "Regular", short: "R", multiplier: 1, priceDeltaCents: 0 },
  LARGE: { label: "Large", short: "L", multiplier: 1.3, priceDeltaCents: 80 },
};

export type DishOption = {
  id: string;
  label: string;
  /** Scales this component's grams when selected (e.g. 0.6 = 40% less). */
  component?: Component;
  factor?: number;
};

export type Dish = {
  slug: string;
  name: string;
  description: string;
  priceCents: number;
  emoji: string;
  /** Total grams of food served at REGULAR portion. */
  regularGrams: number;
  /** Share of total grams per component (should sum to ~1). */
  composition: Partial<Record<Component, number>>;
  options?: DishOption[];
  popular?: boolean;
};

export type Stall = {
  slug: string;
  /** Canteen this stall belongs to — an id from src/config/food-courts.ts. */
  foodCourtId: string;
  name: string;
  unit: string; // stall unit number shown in the UI
  tagline: string;
  emoji: string;
  /** Tailwind gradient classes for the stall's header tile. */
  gradient: string;
  dishes: Dish[];
};

const LESS_RICE: DishOption = { id: "less-rice", label: "Less rice", component: "rice", factor: 0.6 };
const NO_SOUP: DishOption = { id: "no-soup", label: "No soup", component: "soup", factor: 0 };
const LESS_NOODLES: DishOption = { id: "less-noodles", label: "Less noodles", component: "noodles", factor: 0.65 };
const NO_VEG: DishOption = { id: "no-veg", label: "No vegetables", component: "vegetables", factor: 0 };
const LESS_SAUCE: DishOption = { id: "less-sauce", label: "Less sauce", component: "soup", factor: 0.5 };
const LESS_ICE: DishOption = { id: "less-ice", label: "Less ice" };
const LESS_SWEET: DishOption = { id: "less-sweet", label: "Less sweet" };

type StallDef = Omit<Stall, "foodCourtId">;

/** Koufu @ NTU — the food court with seeded history and the vendor dashboard. */
const KOUFU_STALLS: StallDef[] = [
  {
    slug: "chinese-economy-rice",
    name: "Chinese Economy Rice",
    unit: "#01-12",
    tagline: "Pick-your-own dishes over steamed rice",
    emoji: "🍛",
    gradient: "from-amber-400 to-orange-500",
    dishes: [
      {
        slug: "2-veg-1-meat",
        name: "2 Veg + 1 Meat",
        description: "Steamed rice with two vegetable dishes and one meat dish of the day.",
        priceCents: 400,
        emoji: "🍛",
        regularGrams: 480,
        composition: { rice: 0.5, vegetables: 0.25, protein: 0.2, soup: 0.05 },
        options: [LESS_RICE, LESS_SAUCE],
        popular: true,
      },
      {
        slug: "1-veg-2-meat",
        name: "1 Veg + 2 Meat",
        description: "Steamed rice, one vegetable, two meat dishes.",
        priceCents: 480,
        emoji: "🍖",
        regularGrams: 500,
        composition: { rice: 0.48, vegetables: 0.14, protein: 0.33, soup: 0.05 },
        options: [LESS_RICE, LESS_SAUCE],
      },
      {
        slug: "sweet-sour-pork-rice",
        name: "Sweet & Sour Pork Rice",
        description: "Crispy sweet and sour pork with cabbage and rice.",
        priceCents: 450,
        emoji: "🥘",
        regularGrams: 470,
        composition: { rice: 0.52, protein: 0.3, vegetables: 0.1, soup: 0.08 },
        options: [LESS_RICE, LESS_SAUCE],
      },
    ],
  },
  {
    slug: "chicken-rice",
    name: "Chicken Rice",
    unit: "#01-08",
    tagline: "Hainanese steamed & roasted chicken",
    emoji: "🍗",
    gradient: "from-yellow-400 to-amber-500",
    dishes: [
      {
        slug: "steamed-chicken-rice",
        name: "Steamed Chicken Rice",
        description: "Silky Hainanese chicken, fragrant rice, cucumber and clear soup.",
        priceCents: 380,
        emoji: "🍗",
        regularGrams: 450,
        composition: { rice: 0.55, protein: 0.28, vegetables: 0.05, soup: 0.12 },
        options: [LESS_RICE, NO_SOUP],
        popular: true,
      },
      {
        slug: "roasted-chicken-rice",
        name: "Roasted Chicken Rice",
        description: "Roasted chicken with dark soy, fragrant rice and soup.",
        priceCents: 380,
        emoji: "🍖",
        regularGrams: 450,
        composition: { rice: 0.55, protein: 0.28, vegetables: 0.05, soup: 0.12 },
        options: [LESS_RICE, NO_SOUP],
      },
      {
        slug: "chicken-rice-set",
        name: "Chicken Rice Set",
        description: "Half-portion chicken with beansprouts, egg and soup.",
        priceCents: 550,
        emoji: "🍱",
        regularGrams: 560,
        composition: { rice: 0.45, protein: 0.3, vegetables: 0.13, soup: 0.12 },
        options: [LESS_RICE, NO_SOUP],
      },
    ],
  },
  {
    slug: "noodle-bar",
    name: "Noodle Bar",
    unit: "#01-15",
    tagline: "Fishball, ban mian and laksa",
    emoji: "🍜",
    gradient: "from-rose-400 to-red-500",
    dishes: [
      {
        slug: "fishball-noodles",
        name: "Fishball Noodles (Dry)",
        description: "Mee pok tossed in chilli, with fishballs and fishcake.",
        priceCents: 400,
        emoji: "🍜",
        regularGrams: 400,
        composition: { noodles: 0.55, protein: 0.25, vegetables: 0.08, soup: 0.12 },
        options: [LESS_NOODLES, NO_SOUP],
        popular: true,
      },
      {
        slug: "ban-mian",
        name: "Ban Mian Soup",
        description: "Handmade noodles in anchovy broth with minced pork and egg.",
        priceCents: 450,
        emoji: "🥣",
        regularGrams: 550,
        composition: { noodles: 0.35, protein: 0.15, vegetables: 0.1, soup: 0.4 },
        options: [LESS_NOODLES, NO_VEG],
      },
      {
        slug: "laksa",
        name: "Laksa",
        description: "Thick bee hoon in spicy coconut curry broth with prawns and tau pok.",
        priceCents: 500,
        emoji: "🍲",
        regularGrams: 560,
        composition: { noodles: 0.35, protein: 0.15, vegetables: 0.05, soup: 0.45 },
        options: [LESS_NOODLES],
      },
    ],
  },
  {
    slug: "western-grill",
    name: "Western Grill",
    unit: "#01-03",
    tagline: "Chicken chop, fish & chips, pasta",
    emoji: "🍽️",
    gradient: "from-emerald-400 to-teal-500",
    dishes: [
      {
        slug: "chicken-chop",
        name: "Grilled Chicken Chop",
        description: "Grilled chicken thigh with black pepper sauce, fries and coleslaw.",
        priceCents: 650,
        emoji: "🍗",
        regularGrams: 480,
        composition: { protein: 0.45, other: 0.3, vegetables: 0.15, soup: 0.1 },
        options: [LESS_SAUCE, NO_VEG],
        popular: true,
      },
      {
        slug: "fish-and-chips",
        name: "Fish & Chips",
        description: "Battered dory, fries, coleslaw and tartare sauce.",
        priceCents: 650,
        emoji: "🐟",
        regularGrams: 460,
        composition: { protein: 0.4, other: 0.38, vegetables: 0.14, soup: 0.08 },
        options: [LESS_SAUCE, NO_VEG],
      },
      {
        slug: "aglio-olio",
        name: "Aglio Olio",
        description: "Spaghetti with garlic, chilli flakes and grilled chicken.",
        priceCents: 600,
        emoji: "🍝",
        regularGrams: 420,
        composition: { noodles: 0.62, protein: 0.28, vegetables: 0.1 },
        options: [LESS_NOODLES],
      },
    ],
  },
  {
    slug: "drinks-desserts",
    name: "Drinks & Desserts",
    unit: "#01-20",
    tagline: "Kopi, teh and local desserts",
    emoji: "🧋",
    gradient: "from-sky-400 to-indigo-500",
    dishes: [
      {
        slug: "teh-peng",
        name: "Teh Peng",
        description: "Iced milk tea, pulled the traditional way.",
        priceCents: 180,
        emoji: "🧋",
        regularGrams: 350,
        composition: { other: 1 },
        options: [LESS_ICE, LESS_SWEET],
        popular: true,
      },
      {
        slug: "ice-kachang",
        name: "Ice Kachang",
        description: "Shaved ice with red bean, attap chee, jelly and syrup.",
        priceCents: 300,
        emoji: "🍧",
        regularGrams: 380,
        composition: { other: 1 },
        options: [LESS_SWEET],
      },
      {
        slug: "tau-huay",
        name: "Tau Huay",
        description: "Silky soybean curd in light syrup.",
        priceCents: 200,
        emoji: "🍮",
        regularGrams: 300,
        composition: { other: 1 },
        options: [LESS_SWEET],
      },
    ],
  },
];

/** Sample menus so every canteen on the map can be ordered from. No seeded history or vendor dashboard yet. */
const NORTH_SPINE_STALLS: StallDef[] = [
  {
    slug: "japanese-bento",
    name: "Japanese Bento",
    unit: "NS-05",
    tagline: "Teriyaki, katsu and donburi",
    emoji: "🍱",
    gradient: "from-red-400 to-rose-600",
    dishes: [
      {
        slug: "teriyaki-chicken-bento",
        name: "Teriyaki Chicken Bento",
        description: "Grilled teriyaki chicken, Japanese rice, salad and miso soup.",
        priceCents: 590,
        emoji: "🍱",
        regularGrams: 500,
        composition: { rice: 0.45, protein: 0.3, vegetables: 0.12, soup: 0.13 },
        options: [LESS_RICE, NO_SOUP],
        popular: true,
      },
      {
        slug: "katsu-curry-rice",
        name: "Katsu Curry Rice",
        description: "Crispy pork cutlet over rice with Japanese curry.",
        priceCents: 620,
        emoji: "🍛",
        regularGrams: 540,
        composition: { rice: 0.45, protein: 0.28, soup: 0.22, vegetables: 0.05 },
        options: [LESS_RICE, LESS_SAUCE],
      },
      {
        slug: "salmon-don",
        name: "Salmon Don",
        description: "Seared salmon on rice with tamago and pickles.",
        priceCents: 780,
        emoji: "🐟",
        regularGrams: 420,
        composition: { rice: 0.55, protein: 0.33, vegetables: 0.12 },
        options: [LESS_RICE],
      },
    ],
  },
  {
    slug: "indian-cuisine",
    name: "Indian Cuisine",
    unit: "NS-09",
    tagline: "Briyani, prata and thali sets",
    emoji: "🍛",
    gradient: "from-orange-400 to-amber-600",
    dishes: [
      {
        slug: "chicken-briyani",
        name: "Chicken Briyani",
        description: "Spiced basmati rice with chicken drumstick, dalcha and achar.",
        priceCents: 600,
        emoji: "🍗",
        regularGrams: 560,
        composition: { rice: 0.55, protein: 0.28, soup: 0.1, vegetables: 0.07 },
        options: [LESS_RICE, LESS_SAUCE],
        popular: true,
      },
      {
        slug: "prata-set",
        name: "Prata Set",
        description: "Two plain prata with fish curry.",
        priceCents: 350,
        emoji: "🫓",
        regularGrams: 320,
        composition: { other: 0.7, soup: 0.3 },
        options: [LESS_SAUCE],
      },
      {
        slug: "vegetarian-thali",
        name: "Vegetarian Thali",
        description: "Rice with three vegetable curries, dhal and papadum.",
        priceCents: 500,
        emoji: "🥘",
        regularGrams: 520,
        composition: { rice: 0.45, vegetables: 0.35, soup: 0.15, other: 0.05 },
        options: [LESS_RICE],
      },
    ],
  },
  {
    slug: "yong-tau-foo",
    name: "Yong Tau Foo",
    unit: "NS-12",
    tagline: "Pick-your-own tofu and vegetables",
    emoji: "🥬",
    gradient: "from-lime-400 to-green-600",
    dishes: [
      {
        slug: "ytf-soup",
        name: "Yong Tau Foo Soup",
        description: "Six pieces with bee hoon in clear anchovy soup.",
        priceCents: 480,
        emoji: "🍲",
        regularGrams: 560,
        composition: { noodles: 0.25, protein: 0.2, vegetables: 0.2, soup: 0.35 },
        options: [LESS_NOODLES],
        popular: true,
      },
      {
        slug: "ytf-dry",
        name: "Dry Yong Tau Foo",
        description: "Six pieces with yellow noodles in sweet sauce.",
        priceCents: 480,
        emoji: "🥢",
        regularGrams: 440,
        composition: { noodles: 0.4, protein: 0.25, vegetables: 0.25, soup: 0.1 },
        options: [LESS_NOODLES, LESS_SAUCE],
      },
    ],
  },
];

const PIONEER_STALLS: StallDef[] = [
  {
    slug: "nasi-lemak",
    name: "Nasi Lemak",
    unit: "P-02",
    tagline: "Coconut rice with sambal",
    emoji: "🍚",
    gradient: "from-emerald-400 to-teal-600",
    dishes: [
      {
        slug: "chicken-wing-nasi-lemak",
        name: "Chicken Wing Nasi Lemak",
        description: "Coconut rice, fried chicken wing, egg, ikan bilis and sambal.",
        priceCents: 450,
        emoji: "🍗",
        regularGrams: 460,
        composition: { rice: 0.5, protein: 0.3, vegetables: 0.05, other: 0.15 },
        options: [LESS_RICE],
        popular: true,
      },
      {
        slug: "otah-nasi-lemak",
        name: "Otah Nasi Lemak",
        description: "Coconut rice with grilled otah, egg and sambal.",
        priceCents: 400,
        emoji: "🍚",
        regularGrams: 420,
        composition: { rice: 0.55, protein: 0.25, other: 0.2 },
        options: [LESS_RICE],
      },
    ],
  },
  {
    slug: "korean-kitchen",
    name: "Korean Kitchen",
    unit: "P-06",
    tagline: "Bibimbap, kimchi and stews",
    emoji: "🍲",
    gradient: "from-fuchsia-400 to-pink-600",
    dishes: [
      {
        slug: "bibimbap",
        name: "Bibimbap",
        description: "Rice with seasoned vegetables, beef, egg and gochujang.",
        priceCents: 650,
        emoji: "🥗",
        regularGrams: 520,
        composition: { rice: 0.45, vegetables: 0.3, protein: 0.2, soup: 0.05 },
        options: [LESS_RICE],
        popular: true,
      },
      {
        slug: "kimchi-fried-rice",
        name: "Kimchi Fried Rice",
        description: "Fried rice with kimchi, pork belly and a fried egg.",
        priceCents: 600,
        emoji: "🍳",
        regularGrams: 480,
        composition: { rice: 0.6, protein: 0.25, vegetables: 0.15 },
        options: [LESS_RICE],
      },
      {
        slug: "kimchi-stew",
        name: "Kimchi Stew Set",
        description: "Spicy kimchi stew with tofu and pork, served with rice.",
        priceCents: 680,
        emoji: "🍲",
        regularGrams: 600,
        composition: { rice: 0.35, soup: 0.4, protein: 0.15, vegetables: 0.1 },
        options: [LESS_RICE],
      },
    ],
  },
];

export const STALLS: Stall[] = [
  ...KOUFU_STALLS.map((s) => ({ ...s, foodCourtId: "koufu-ntu" })),
  ...NORTH_SPINE_STALLS.map((s) => ({ ...s, foodCourtId: "north-spine" })),
  ...PIONEER_STALLS.map((s) => ({ ...s, foodCourtId: "pioneer" })),
];

export function stallsAt(foodCourtId: string) {
  return STALLS.filter((s) => s.foodCourtId === foodCourtId);
}

/** Stalls in the vendor dashboard and seeded history (Koufu only). */
export const VENDOR_STALLS = stallsAt("koufu-ntu");

/** Smart bins at the tray-return points (simulated). */
export const BINS = [
  { id: "BIN-01", label: "Tray return A" },
  { id: "BIN-02", label: "Tray return A" },
  { id: "BIN-03", label: "Tray return B" },
  { id: "BIN-04", label: "Tray return B" },
  { id: "BIN-05", label: "Tray return C" },
  { id: "BIN-06", label: "Tray return C" },
];

export const POINTS_RULES = {
  scanPoints: 10,
  fitBonusPoints: 15,
  /** Fit bonus when less than this % of the served portion is left. */
  fitThresholdPercent: 10,
  /** Photo vs bin estimates must agree within this many percentage points to verify. */
  verifyTolerancePercent: 15,
};

/** Single demo account; the display name comes from onboarding (see src/lib/profile.ts). */
export const DEMO_STUDENT = { id: "demo-student" };

export type Reward = {
  id: string;
  title: string;
  stallSlug: string;
  cost: number;
  emoji: string;
  detail: string;
};

/** Rewards redeemable with points. Redemption is simulated: it deducts points and shows a voucher code. */
export const REWARDS: Reward[] = [
  {
    id: "free-drink",
    title: "Free drink",
    stallSlug: "drinks-desserts",
    cost: 60,
    emoji: "🧋",
    detail: "Any drink up to S$2.00 at Drinks & Desserts",
  },
  {
    id: "extra-veg",
    title: "Free extra vegetable",
    stallSlug: "chinese-economy-rice",
    cost: 40,
    emoji: "🥬",
    detail: "Add one vegetable dish at Chinese Economy Rice",
  },
  {
    id: "dollar-off-rice",
    title: "S$1 off",
    stallSlug: "chinese-economy-rice",
    cost: 80,
    emoji: "🍛",
    detail: "S$1 off any plate at Chinese Economy Rice",
  },
  {
    id: "dessert",
    title: "Free dessert",
    stallSlug: "drinks-desserts",
    cost: 100,
    emoji: "🍧",
    detail: "Ice Kachang or Tau Huay at Drinks & Desserts",
  },
  {
    id: "two-off-western",
    title: "S$2 off",
    stallSlug: "western-grill",
    cost: 150,
    emoji: "🍽️",
    detail: "S$2 off any main at Western Grill",
  },
];

export function getStall(slug: string) {
  return STALLS.find((s) => s.slug === slug);
}

export function getDish(stallSlug: string, dishSlug: string) {
  return getStall(stallSlug)?.dishes.find((d) => d.slug === dishSlug);
}

export function formatPrice(cents: number) {
  return `S$${(cents / 100).toFixed(2)}`;
}

/** Grams of each component actually served for a given portion + options. */
export function servedComponents(dish: Dish, portion: Portion, optionIds: string[]) {
  const mult = PORTIONS[portion].multiplier;
  const out: Partial<Record<Component, number>> = {};
  for (const [comp, share] of Object.entries(dish.composition) as [Component, number][]) {
    let grams = dish.regularGrams * share * mult;
    for (const opt of dish.options ?? []) {
      if (optionIds.includes(opt.id) && opt.component === comp && opt.factor !== undefined) {
        grams *= opt.factor;
      }
    }
    if (grams > 0) out[comp] = grams;
  }
  return out;
}

export function dishPrice(dish: Dish, portion: Portion) {
  return Math.max(dish.priceCents + PORTIONS[portion].priceDeltaCents, 100);
}
