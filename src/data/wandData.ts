export type CategoryId =
  | 'overview'
  | 'calculator'
  | 'cores'
  | 'woods'
  | 'combos'
  | 'tuning'
  | 'faq';

export interface WikiCategory {
  id: CategoryId;
  label: string;
  count?: string;
  description: string;
}

export interface CoreEntry {
  key: 'dragon' | 'phoenix' | 'unicorn';
  name: string;
  playstyle: string;
  spellDmg: number;
  ancientDmg: number;
  cooldown: number;
  ancientGain: number;
  defense: number;
  protego: number;
  summary: string;
}

export interface WoodSpecialty {
  key: string;
  label: string;
  value: number;
  active?: boolean;
}

export interface WoodEntry {
  key: string;
  name: string;
  spellDmg: number;
  defense?: number;
  protego?: number;
  specialties: WoodSpecialty[];
  note?: string;
}

export interface ComboEntry {
  key: string;
  woodKey: string;
  coreKey: 'dragon' | 'phoenix' | 'unicorn';
  character: string;
  label: string;
  spellDmg: number;
  ancientDmg: number;
  stupefy?: number;
  retainedBonuses: { label: string; value: number; active?: boolean }[];
  note?: string;
}

export interface CanonWandBuild {
  id: string;
  character: string;
  woodDisplay: string;
  coreDisplay: string;
  lengthDisplay: string;
  flexDisplay: string;
  availability: 'Full Ollivanders Match' | 'Partial Match' | 'Outside Ollivanders';
  note: string;
  calcBuild?: {
    woodKey: string;
    coreKey: 'dragon' | 'phoenix' | 'unicorn';
    lengthInches: number;
    flexibility: string;
  };
}

export interface CalculatorPreset {
  id: string;
  label: string;
  desc: string;
  woodKey: string;
  coreKey: 'dragon' | 'phoenix' | 'unicorn';
  lengthInches: number;
  flexibility: string;
  useTrueElder: boolean;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface ModSettingEntry {
  title: string;
  settingName: string;
  defaultValue: string;
  description: string;
}

export const MOD_INFO = {
  name: 'Canon Wand Stats',
  version: '1.3.0',
  game: 'Hogwarts Legacy',
};

export const CATEGORIES: WikiCategory[] = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'How your wand wood, core, length, and flexibility shape your combat stats.',
  },
  {
    id: 'calculator',
    label: 'Wand Calculator',
    description: 'Preview your exact spell damage and cooldown speed for any wand build.',
  },
  {
    id: 'cores',
    label: 'Wand Cores',
    count: '3',
    description: 'Compare Dragon Heartstring, Phoenix Feather, and Unicorn Hair.',
  },
  {
    id: 'woods',
    label: 'Wand Woods',
    count: '38',
    description: 'Browse all 38 Ollivanders wand woods and their bonuses.',
  },
  {
    id: 'combos',
    label: 'Iconic Pairings',
    count: '8',
    description: 'Famous wizarding world combinations and the True Elder Wand.',
  },
  {
    id: 'tuning',
    label: 'Length & Flexibility',
    description: 'How wand inches and stiffness change power versus cast speed.',
  },
  {
    id: 'faq',
    label: 'Settings & FAQ',
    description: 'Easy customization options and common player questions.',
  },
];

export const CORES: CoreEntry[] = [
  {
    key: 'dragon',
    name: 'Dragon Heartstring',
    playstyle: 'Heavy Hitter',
    spellDmg: 0.15,
    ancientDmg: 0.1,
    cooldown: 0.1,
    ancientGain: 0,
    defense: 0,
    protego: 0,
    summary: 'Delivers the highest raw spell power at the cost of slightly longer spell cooldowns.',
  },
  {
    key: 'phoenix',
    name: 'Phoenix Feather',
    playstyle: 'Versatile Caster',
    spellDmg: 0.1,
    ancientDmg: 0,
    cooldown: 0,
    ancientGain: 0.2,
    defense: 0,
    protego: 0.1,
    summary: 'Balanced spell power with no cooldown penalty, designed around Ancient Magic and Protego.',
  },
  {
    key: 'unicorn',
    name: 'Unicorn Hair',
    playstyle: 'Rapid Duelist',
    spellDmg: 0.08,
    ancientDmg: 0,
    cooldown: -0.15,
    ancientGain: 0,
    defense: 0.15,
    protego: 0,
    summary: 'Shortest spell cooldowns for fast spell chaining, paired with protective defense flavor.',
  },
];

export const WOODS: WoodEntry[] = [
  { key: 'acacia', name: 'Acacia', spellDmg: 0.04, specialties: [] },
  { key: 'alder', name: 'Alder', spellDmg: 0.04, specialties: [] },
  { key: 'apple', name: 'Apple', spellDmg: 0.04, specialties: [] },
  {
    key: 'ash',
    name: 'Ash',
    spellDmg: 0.05,
    specialties: [{ key: 'stupefy', label: 'Stupefy Counter', value: 0.1, active: true }],
  },
  { key: 'aspen', name: 'Aspen', spellDmg: 0.09, specialties: [] },
  { key: 'beech', name: 'Beech', spellDmg: 0.04, specialties: [] },
  {
    key: 'blackthorn',
    name: 'Blackthorn',
    spellDmg: 0.1,
    specialties: [{ key: 'protegoCounter', label: 'Protego Counter', value: 0.1, active: true }],
  },
  { key: 'blackwalnut', name: 'Black Walnut', spellDmg: 0.07, specialties: [] },
  { key: 'cedar', name: 'Cedar', spellDmg: 0.05, specialties: [] },
  { key: 'cherry', name: 'Cherry', spellDmg: 0.08, specialties: [] },
  { key: 'chestnut', name: 'Chestnut', spellDmg: 0.05, specialties: [] },
  {
    key: 'cypress',
    name: 'Cypress',
    spellDmg: 0.05,
    specialties: [{ key: 'vsDark', label: 'Damage vs Dark Foes', value: 0.1 }],
  },
  { key: 'dogwood', name: 'Dogwood', spellDmg: 0.04, specialties: [] },
  {
    key: 'ebony',
    name: 'Ebony',
    spellDmg: 0.1,
    specialties: [
      { key: 'affinityDamage', label: 'Confringo & Diffindo Damage', value: 0.08, active: true },
    ],
  },
  {
    key: 'elder',
    name: 'Elder',
    spellDmg: 0.12,
    defense: -0.1,
    specialties: [{ key: 'defense', label: 'Defense', value: -0.1 }],
    note: 'Highest base wood damage (+12%), paired with a slight glass-cannon defense trade-off.',
  },
  { key: 'elm', name: 'Elm', spellDmg: 0.06, specialties: [] },
  {
    key: 'englishoak',
    name: 'English Oak',
    spellDmg: 0.05,
    specialties: [
      { key: 'maxHealth', label: 'Max Health', value: 0.12 },
      { key: 'basicCast', label: 'Basic Cast', value: 0.08 },
    ],
  },
  {
    key: 'fir',
    name: 'Fir',
    spellDmg: 0.05,
    specialties: [
      { key: 'affinityDuration', label: 'Transformation Duration', value: 0.1, active: true },
    ],
  },
  {
    key: 'hawthorn',
    name: 'Hawthorn',
    spellDmg: 0.05,
    specialties: [
      { key: 'healing', label: 'Healing', value: 0.1 },
      { key: 'curseResist', label: 'Curse Resistance', value: 0.1 },
    ],
  },
  {
    key: 'hazel',
    name: 'Hazel',
    spellDmg: 0.05,
    specialties: [{ key: 'ancientThrow', label: 'Ancient Magic Throw', value: 0.12 }],
  },
  {
    key: 'holly',
    name: 'Holly',
    spellDmg: 0.05,
    protego: 0.15,
    specialties: [
      { key: 'protego', label: 'Protego Counter', value: 0.15, active: true },
      { key: 'stupefy', label: 'Stupefy Counter', value: 0.1, active: true },
    ],
  },
  { key: 'hornbeam', name: 'Hornbeam', spellDmg: 0.06, specialties: [] },
  { key: 'larch', name: 'Larch', spellDmg: 0.06, specialties: [] },
  { key: 'laurel', name: 'Laurel', spellDmg: 0.08, specialties: [] },
  { key: 'maple', name: 'Maple', spellDmg: 0.06, specialties: [] },
  { key: 'pear', name: 'Pear', spellDmg: 0.04, specialties: [] },
  { key: 'pine', name: 'Pine', spellDmg: 0.06, specialties: [] },
  { key: 'poplar', name: 'Poplar', spellDmg: 0.06, specialties: [] },
  { key: 'redoak', name: 'Red Oak', spellDmg: 0.09, specialties: [] },
  {
    key: 'redwood',
    name: 'Redwood',
    spellDmg: 0.08,
    specialties: [{ key: 'dodgeCounter', label: 'Dodge Counter', value: 0.12 }],
  },
  {
    key: 'rowan',
    name: 'Rowan',
    spellDmg: 0.05,
    specialties: [{ key: 'protegoCounter', label: 'Protego Counter', value: 0.1, active: true }],
  },
  { key: 'silverlime', name: 'Silver Lime', spellDmg: 0.04, specialties: [] },
  { key: 'spruce', name: 'Spruce', spellDmg: 0.06, specialties: [] },
  { key: 'sycamore', name: 'Sycamore', spellDmg: 0.06, specialties: [] },
  {
    key: 'vine',
    name: 'Vine',
    spellDmg: 0.05,
    specialties: [{ key: 'controlForce', label: 'Control Force', value: 0.15 }],
  },
  { key: 'walnut', name: 'Walnut', spellDmg: 0.08, specialties: [] },
  {
    key: 'willow',
    name: 'Willow',
    spellDmg: 0.04,
    specialties: [
      { key: 'healing', label: 'Healing', value: 0.2 },
      { key: 'charmCooldown', label: 'Charm Cooldown', value: -0.1 },
    ],
  },
  {
    key: 'yew',
    name: 'Yew',
    spellDmg: 0.11,
    specialties: [{ key: 'darkArts', label: 'Dark Arts', value: 0.12 }],
  },
];

export const COMBOS: ComboEntry[] = [
  {
    key: 'holly+phoenix',
    woodKey: 'holly',
    coreKey: 'phoenix',
    character: 'Harry Potter',
    label: 'Holly + Phoenix Feather',
    spellDmg: 0,
    ancientDmg: 0,
    stupefy: 0.15,
    retainedBonuses: [
      { label: 'Stupefy Counter', value: 0.15, active: true },
      { label: 'Ancient Magic Gain', value: 0.15 },
    ],
    note: 'Adds an active +15% Perfect Protego Stupefy bonus, stacking with Phoenix Feather (+10%) and Holly (+25%) for +50% total counter strength.',
  },
  {
    key: 'yew+phoenix',
    woodKey: 'yew',
    coreKey: 'phoenix',
    character: 'Lord Voldemort',
    label: 'Yew + Phoenix Feather',
    spellDmg: 0.1,
    ancientDmg: 0,
    retainedBonuses: [{ label: 'Dark Arts', value: 0.15 }],
    note: 'Adds an active +10% Spell Damage bonus on top of Yew (+11%) and Phoenix Feather (+10%).',
  },
  {
    key: 'vine+dragon',
    woodKey: 'vine',
    coreKey: 'dragon',
    character: 'Hermione Granger',
    label: 'Vine + Dragon Heartstring',
    spellDmg: 0,
    ancientDmg: 0,
    retainedBonuses: [
      { label: 'Charm Cooldown', value: -0.15 },
      { label: 'Combo Damage', value: 0.1 },
    ],
  },
  {
    key: 'willow+unicorn',
    woodKey: 'willow',
    coreKey: 'unicorn',
    character: 'Ron Weasley',
    label: 'Willow + Unicorn Hair',
    spellDmg: 0,
    ancientDmg: 0,
    retainedBonuses: [
      { label: 'Healing', value: 0.25 },
      { label: 'Low HP Defense', value: 0.15 },
    ],
  },
  {
    key: 'hawthorn+unicorn',
    woodKey: 'hawthorn',
    coreKey: 'unicorn',
    character: 'Draco Malfoy',
    label: 'Hawthorn + Unicorn Hair',
    spellDmg: 0,
    ancientDmg: 0,
    retainedBonuses: [{ label: 'Damage vs Cursed Foes', value: 0.12 }],
  },
  {
    key: 'cypress+unicorn',
    woodKey: 'cypress',
    coreKey: 'unicorn',
    character: 'Remus Lupin',
    label: 'Cypress + Unicorn Hair',
    spellDmg: 0,
    ancientDmg: 0,
    retainedBonuses: [{ label: 'Damage vs Dark Foes', value: 0.15 }],
  },
  {
    key: 'elder+dragon',
    woodKey: 'elder',
    coreKey: 'dragon',
    character: 'Elder + Dragon (Standard Pairing)',
    label: 'Elder + Dragon Heartstring',
    spellDmg: 0.18,
    ancientDmg: 0.15,
    retainedBonuses: [],
    note: 'Only used if you turn off the True Elder Wand option. Otherwise the Deathly Hallow override takes over.',
  },
];

export const TRUE_ELDER_WAND = {
  label: 'True Elder Wand (Deathly Hallow)',
  spellDmg: 0.5,
  ancientDmg: 0.4,
  ancientGain: 0.4,
  cooldown: -0.25,
  protego: 0.25,
  note: 'Because Hogwarts Legacy does not include Thestral Tail Hair in Ollivanders, equipping Elder Wood + Dragon Heartstring automatically grants True Elder Wand stats by default.',
};

export const CANON_WAND_BUILDS: CanonWandBuild[] = [
  {
    id: 'mcgonagall',
    character: 'Minerva McGonagall',
    woodDisplay: 'Fir',
    coreDisplay: 'Dragon Heartstring',
    lengthDisplay: '9.5"',
    flexDisplay: 'Stiff',
    availability: 'Full Ollivanders Match',
    note: 'Standard wood, core, and short length build (no extra mod combo entry). Benefits from Fir’s active +10% Transformation duration.',
    calcBuild: {
      woodKey: 'fir',
      coreKey: 'dragon',
      lengthInches: 9.5,
      flexibility: 'Stiff',
    },
  },
  {
    id: 'bellatrix',
    character: 'Bellatrix Lestrange (1st Wand)',
    woodDisplay: 'Walnut',
    coreDisplay: 'Dragon Heartstring',
    lengthDisplay: '12.75"',
    flexDisplay: 'Unyielding',
    availability: 'Full Ollivanders Match',
    note: 'High-damage standard build combining Walnut (+8%), Dragon Heartstring (+15%), Medium (+3%), and Unyielding (+5%).',
    calcBuild: {
      woodKey: 'walnut',
      coreKey: 'dragon',
      lengthInches: 12.75,
      flexibility: 'Unyielding',
    },
  },
  {
    id: 'cedric',
    character: 'Cedric Diggory',
    woodDisplay: 'Ash',
    coreDisplay: 'Unicorn Hair',
    lengthDisplay: '12.25"',
    flexDisplay: 'Springy',
    availability: 'Full Ollivanders Match',
    note: 'Fast-cycling defensive build with Ash’s active +10% Perfect Protego Stupefy counter bonus.',
    calcBuild: {
      woodKey: 'ash',
      coreKey: 'unicorn',
      lengthInches: 12.25,
      flexibility: 'Springy',
    },
  },
  {
    id: 'neville',
    character: 'Neville Longbottom (2nd Wand)',
    woodDisplay: 'Cherry',
    coreDisplay: 'Unicorn Hair',
    lengthDisplay: '13"',
    flexDisplay: 'Reasonably Pliant',
    availability: 'Full Ollivanders Match',
    note: 'Long-length Cherry + Unicorn Hair build balancing +22% Spell Damage with 15% faster cooldowns.',
    calcBuild: {
      woodKey: 'cherry',
      coreKey: 'unicorn',
      lengthInches: 13,
      flexibility: 'Reasonably Pliant',
    },
  },
  {
    id: 'lily-potter',
    character: 'Lily Potter',
    woodDisplay: 'Willow',
    coreDisplay: 'Unknown Core',
    lengthDisplay: '10.25"',
    flexDisplay: 'Swishy',
    availability: 'Partial Match',
    note: 'Wood, length, and Swishy flexibility exist in Ollivanders (-11% Cooldown, +4% Spell Dmg before core), but her canon core is unknown.',
  },
  {
    id: 'hagrid',
    character: 'Rubeus Hagrid',
    woodDisplay: 'Oak (English Oak)',
    coreDisplay: 'Unknown Core',
    lengthDisplay: '16"',
    flexDisplay: 'Rather bendy',
    availability: 'Outside Ollivanders',
    note: '16" exceeds Hogwarts Legacy’s 9.5"–14.5" Ollivanders length range and the core is unknown. Closest in-game wood is English Oak at 14.5" Quite Bendy.',
  },
  {
    id: 'james-potter',
    character: 'James Potter',
    woodDisplay: 'Mahogany',
    coreDisplay: 'Unknown Core',
    lengthDisplay: '11"',
    flexDisplay: 'Pliable',
    availability: 'Outside Ollivanders',
    note: 'Mahogany is not among Hogwarts Legacy’s 38 Ollivanders wand woods, and the canon core is unknown.',
  },
];

export const CALCULATOR_PRESETS: CalculatorPreset[] = [
  {
    id: 'harry',
    label: 'Harry Potter',
    desc: '11" Holly · Phoenix Feather · Supple',
    woodKey: 'holly',
    coreKey: 'phoenix',
    lengthInches: 11,
    flexibility: 'Supple',
    useTrueElder: true,
  },
  {
    id: 'voldemort',
    label: 'Tom Riddle (Voldemort)',
    desc: '13.5" Yew · Phoenix Feather · Hard',
    woodKey: 'yew',
    coreKey: 'phoenix',
    lengthInches: 13.5,
    flexibility: 'Hard',
    useTrueElder: true,
  },
  {
    id: 'hermione',
    label: 'Hermione Granger',
    desc: '10.75" Vine · Dragon Heartstring · Supple',
    woodKey: 'vine',
    coreKey: 'dragon',
    lengthInches: 10.75,
    flexibility: 'Supple',
    useTrueElder: true,
  },
  {
    id: 'ron',
    label: 'Ron Weasley (2nd Wand)',
    desc: '14" Willow · Unicorn Hair · Reasonably Pliant',
    woodKey: 'willow',
    coreKey: 'unicorn',
    lengthInches: 14,
    flexibility: 'Reasonably Pliant',
    useTrueElder: true,
  },
  {
    id: 'draco',
    label: 'Draco Malfoy',
    desc: '10" Hawthorn · Unicorn Hair · Reasonably Supple',
    woodKey: 'hawthorn',
    coreKey: 'unicorn',
    lengthInches: 10,
    flexibility: 'Reasonably Supple',
    useTrueElder: true,
  },
  {
    id: 'lupin',
    label: 'Remus Lupin',
    desc: '10.25" Cypress · Unicorn Hair · Pliant',
    woodKey: 'cypress',
    coreKey: 'unicorn',
    lengthInches: 10.25,
    flexibility: 'Pliant',
    useTrueElder: true,
  },
  {
    id: 'true-elder',
    label: 'True Elder Wand',
    desc: '14.5" Elder · Dragon Heartstring (Hallow Mode)',
    woodKey: 'elder',
    coreKey: 'dragon',
    lengthInches: 14.5,
    flexibility: 'Unyielding',
    useTrueElder: true,
  },
  {
    id: 'mcgonagall',
    label: 'Minerva McGonagall',
    desc: '9.5" Fir · Dragon Heartstring · Stiff',
    woodKey: 'fir',
    coreKey: 'dragon',
    lengthInches: 9.5,
    flexibility: 'Stiff',
    useTrueElder: true,
  },
  {
    id: 'bellatrix',
    label: 'Bellatrix Lestrange (1st Wand)',
    desc: '12.75" Walnut · Dragon Heartstring · Unyielding',
    woodKey: 'walnut',
    coreKey: 'dragon',
    lengthInches: 12.75,
    flexibility: 'Unyielding',
    useTrueElder: true,
  },
  {
    id: 'cedric',
    label: 'Cedric Diggory',
    desc: '12.25" Ash · Unicorn Hair · Springy',
    woodKey: 'ash',
    coreKey: 'unicorn',
    lengthInches: 12.25,
    flexibility: 'Springy',
    useTrueElder: true,
  },
  {
    id: 'neville',
    label: 'Neville Longbottom (2nd Wand)',
    desc: '13" Cherry · Unicorn Hair · Reasonably Pliant',
    woodKey: 'cherry',
    coreKey: 'unicorn',
    lengthInches: 13,
    flexibility: 'Reasonably Pliant',
    useTrueElder: true,
  },
];

export const LENGTH_OPTIONS: number[] = Array.from(
  { length: 21 },
  (_, i) => 9.5 + i * 0.25
);

export const FLEXIBILITY_OPTIONS = [
  'Unyielding',
  'Rigid',
  'Solid',
  'Hard',
  'Stiff',
  'Brittle',
  'Unbending',
  'Inflexible',
  'Reasonably Supple',
  'Supple',
  'Swishy',
  'Whippy',
  'Springy',
  'Slightly Springy',
  'Quite Bendy',
  'Reasonably Pliant',
  'Pliant',
  'Slightly Yielding',
  'Surprisingly Swishy',
];

export const LENGTH_RULES = [
  {
    bracket: 'Short (9.5" – 11.0")',
    spellDmgDelta: 0,
    cooldownDelta: -0.06,
    note: 'Snappier casting with 6% faster spell cooldowns.',
  },
  {
    bracket: 'Medium (11.25" – 12.75")',
    spellDmgDelta: 0.03,
    cooldownDelta: -0.03,
    note: 'Balanced all-rounder offering +3% spell damage and 3% faster cooldowns.',
  },
  {
    bracket: 'Long (13.0" – 14.5")',
    spellDmgDelta: 0.06,
    cooldownDelta: 0,
    note: 'Heavier reach delivering +6% extra spell damage.',
  },
];

export const FLEXIBILITY_RULES = [
  {
    group: 'Rigid Wands',
    examples: 'Unyielding, Rigid, Solid',
    spellDmgDelta: 0.05,
    cooldownDelta: 0,
    note: 'Channels power directly for +5% extra spell damage.',
  },
  {
    group: 'Supple Wands',
    examples: 'Supple, Reasonably Supple, Swishy, Surprisingly Swishy, Whippy',
    spellDmgDelta: 0,
    cooldownDelta: -0.05,
    note: 'Fluid wand movement reduces spell cooldowns by 5%.',
  },
  {
    group: 'Balanced / Other',
    examples: 'Springy, Slightly Springy, Quite Bendy, Pliant, Hard, Stiff, Brittle',
    spellDmgDelta: 0,
    cooldownDelta: 0,
    note: 'Leaves your wood, core, and length stats unchanged.',
  },
];

export const MOD_SETTINGS: ModSettingEntry[] = [
  {
    title: 'True Elder Wand Mode',
    settingName: 'USE_TRUE_ELDER_STATS_FOR_ELDER_DRAGON',
    defaultValue: 'On (true)',
    description:
      'Grants the full +50% Spell Damage, -25% Cooldown, and +25% Perfect Protego Stupefy Counter stats whenever you equip Elder wood with a Dragon Heartstring core. Turn this off if you prefer the balanced Elder + Dragon combo instead.',
  },
  {
    title: '100x Test Mode',
    settingName: 'EXTREME_TEST_MODE',
    defaultValue: 'Off (false)',
    description:
      'A quick testing toggle that multiplies your spell damage by 100x and disables Ebony/Fir spell affinities so you can instantly verify in combat that the mod is active. Keep this off for normal play.',
  },
  {
    title: '90% Cooldown Debug Mode',
    settingName: 'DEBUG_COOLDOWN_90_PERCENT',
    defaultValue: 'Off (false)',
    description:
      'Forces shared spell cooldowns to run at 10% of their normal duration (90% faster recharge) for quick cooldown testing. Keep this off for normal play.',
  },
];

export const PLAYER_FAQS: FaqEntry[] = [
  {
    question: 'Which wand stats affect gameplay right now?',
    answer:
      'Four combat systems apply automatically: (1) Spell Damage multipliers from core, wood, length, flexibility, and active pairings; (2) Shared Spell Cooldown speed; (3) Perfect Protego Stupefy Counter damage and stun duration from Phoenix Feather, Ash, Blackthorn, Holly, Rowan, the Harry Potter pairing, and the True Elder Wand; and (4) Spell Affinities for Ebony (+8% Confringo & Diffindo damage) and Fir (+10% Transformation duration). Other entries like Ancient Magic Gain, Defense, Healing, and Dark Arts remain in the mod tables for future updates.',
  },
  {
    question: 'How do Perfect Protego Stupefy counters work?',
    answer:
      'Landing a Perfect Protego deflection arms a 4-second window that scales your next Stupefy counter-attack damage and stun duration by your combined Protego, Stupefy, and Protego Counter bonuses. Harry Potter’s wand (Holly + Phoenix Feather) reaches +50% total counter strength.',
  },
  {
    question: 'Does the mod work with my existing save file?',
    answer:
      'Yes. As soon as you load into the world, the mod reads the wand currently saved on your character and applies your stats automatically—even if you picked your wand at Ollivanders long ago.',
  },
  {
    question: 'What happens if I change my wand or start a new character?',
    answer:
      'Your stats update automatically whenever your wand choice changes or when you load into a new area. You do not need to restart the game.',
  },
  {
    question: 'Does faster cooldown stack with talents and gear?',
    answer:
      'Yes. The mod scales from your current cooldown speed without overwriting external bonuses from talents, traits, or other mods.',
  },
  {
    question: 'Which wand build has the highest spell damage?',
    answer:
      'With True Elder Wand Mode enabled, Elder + Dragon Heartstring gives a flat 1.50x (+50%) Spell Damage, 25% faster cooldowns, and +25% Perfect Protego Stupefy counters. Without the Elder Wand override, Yew + Phoenix Feather (Lord Voldemort pairing) with a 13"+ length and Rigid flexibility reaches 1.42x (+42%) Spell Damage, while Elder + Dragon (Standard Pairing) with a 13"+ Rigid wand reaches 1.56x (+56%).',
  },
];

export interface ComputedWandResult {
  isTrueElderOverride: boolean;
  spellDmgMult: number;
  cooldownMult: number;
  cooldownRateScale: number;
  ancientDmgMult: number;
  defenseMult: number;
  protegoMult: number;
  perfectCounterBonus: number;
  ebonyAffinityBonus: number;
  firAffinityBonus: number;
  summary: string;
  matchedCombo: ComboEntry | null;
  lengthRuleLabel: string;
  flexRuleLabel: string;
  breakdown: {
    source: string;
    spellDmg: number;
    cooldown: number;
    note?: string;
  }[];
}

export function computeWandStats(
  woodKey: string,
  coreKey: 'dragon' | 'phoenix' | 'unicorn',
  lengthInches: number,
  flexStr: string,
  useTrueElderForElderDragon: boolean
): ComputedWandResult {
  const core = CORES.find((c) => c.key === coreKey)!;
  const wood = WOODS.find((w) => w.key === woodKey)!;
  const comboKey = `${wood.key}+${core.key}`;
  const combo = COMBOS.find((c) => c.key === comboKey) ?? null;

  if (useTrueElderForElderDragon && wood.key === 'elder' && core.key === 'dragon') {
    const cooldownMult = 1.0 + TRUE_ELDER_WAND.cooldown;
    return {
      isTrueElderOverride: true,
      spellDmgMult: 1.0 + TRUE_ELDER_WAND.spellDmg,
      cooldownMult,
      cooldownRateScale: 1.0 / cooldownMult,
      ancientDmgMult: 1.0 + TRUE_ELDER_WAND.ancientDmg,
      defenseMult: 1.0,
      protegoMult: 1.0 + TRUE_ELDER_WAND.protego,
      perfectCounterBonus: TRUE_ELDER_WAND.protego,
      ebonyAffinityBonus: 0,
      firAffinityBonus: 0,
      summary: TRUE_ELDER_WAND.label,
      matchedCombo: combo,
      lengthRuleLabel: 'Replaced by True Elder Wand',
      flexRuleLabel: 'Replaced by True Elder Wand',
      breakdown: [
        {
          source: 'True Elder Wand (Deathly Hallow)',
          spellDmg: TRUE_ELDER_WAND.spellDmg,
          cooldown: TRUE_ELDER_WAND.cooldown,
          note: 'Overrides individual wood, core, length, and flexibility stats',
        },
      ],
    };
  }

  let spellDmgMult = 1.0;
  let cooldownMult = 1.0;
  let ancientDmgMult = 1.0;
  let defenseMult = 1.0;
  let protegoMult = 1.0;

  const breakdown: ComputedWandResult['breakdown'] = [];

  spellDmgMult += core.spellDmg;
  ancientDmgMult += core.ancientDmg;
  cooldownMult += core.cooldown;
  defenseMult += core.defense;
  protegoMult += core.protego;
  breakdown.push({
    source: `Core: ${core.name}`,
    spellDmg: core.spellDmg,
    cooldown: core.cooldown,
  });

  spellDmgMult += wood.spellDmg;
  defenseMult += wood.defense ?? 0;
  protegoMult += wood.protego ?? 0;
  breakdown.push({
    source: `Wood: ${wood.name}`,
    spellDmg: wood.spellDmg,
    cooldown: 0,
  });

  if (combo) {
    spellDmgMult += combo.spellDmg;
    ancientDmgMult += combo.ancientDmg;
    if (combo.spellDmg !== 0 || combo.ancientDmg !== 0) {
      breakdown.push({
        source: `Pairing: ${combo.character}`,
        spellDmg: combo.spellDmg,
        cooldown: 0,
      });
    } else {
      breakdown.push({
        source: `Pairing: ${combo.character}`,
        spellDmg: 0,
        cooldown: 0,
        note: 'Grants specialty trait flavor bonuses',
      });
    }
  }

  let lengthRuleLabel = '';
  if (lengthInches <= 11.0) {
    cooldownMult -= 0.06;
    lengthRuleLabel = `${lengthInches}" (Short)`;
    breakdown.push({
      source: `Length: ${lengthInches}"`,
      spellDmg: 0,
      cooldown: -0.06,
    });
  } else if (lengthInches >= 13.0) {
    spellDmgMult += 0.06;
    lengthRuleLabel = `${lengthInches}" (Long)`;
    breakdown.push({
      source: `Length: ${lengthInches}"`,
      spellDmg: 0.06,
      cooldown: 0,
    });
  } else {
    spellDmgMult += 0.03;
    cooldownMult -= 0.03;
    lengthRuleLabel = `${lengthInches}" (Medium)`;
    breakdown.push({
      source: `Length: ${lengthInches}"`,
      spellDmg: 0.03,
      cooldown: -0.03,
    });
  }

  const flexNorm = flexStr.toLowerCase();
  let flexRuleLabel = `${flexStr} (Balanced)`;
  if (
    flexNorm.includes('unyielding') ||
    flexNorm.includes('rigid') ||
    flexNorm.includes('solid')
  ) {
    spellDmgMult += 0.05;
    flexRuleLabel = `${flexStr} (Rigid)`;
    breakdown.push({
      source: `Flexibility: ${flexStr}`,
      spellDmg: 0.05,
      cooldown: 0,
    });
  } else if (
    flexNorm.includes('supple') ||
    flexNorm.includes('swishy') ||
    flexNorm.includes('whippy')
  ) {
    cooldownMult -= 0.05;
    flexRuleLabel = `${flexStr} (Supple)`;
    breakdown.push({
      source: `Flexibility: ${flexStr}`,
      spellDmg: 0,
      cooldown: -0.05,
    });
  } else {
    breakdown.push({
      source: `Flexibility: ${flexStr}`,
      spellDmg: 0,
      cooldown: 0,
      note: 'Balanced flexibility (no shift)',
    });
  }

  const woodStupefy = wood.specialties.find((s) => s.key === 'stupefy')?.value ?? 0;
  const woodProtegoCounter = wood.specialties.find((s) => s.key === 'protegoCounter')?.value ?? 0;
  const ebonyAffinityBonus = wood.specialties.find((s) => s.key === 'affinityDamage')?.value ?? 0;
  const firAffinityBonus = wood.specialties.find((s) => s.key === 'affinityDuration')?.value ?? 0;
  const perfectCounterBonus =
    protegoMult - 1 + woodStupefy + (combo?.stupefy ?? 0) + woodProtegoCounter;

  return {
    isTrueElderOverride: false,
    spellDmgMult,
    cooldownMult,
    cooldownRateScale: 1.0 / cooldownMult,
    ancientDmgMult,
    defenseMult,
    protegoMult,
    perfectCounterBonus,
    ebonyAffinityBonus,
    firAffinityBonus,
    summary: combo ? `${combo.character} (${combo.label})` : `${wood.name} + ${core.name}`,
    matchedCombo: combo,
    lengthRuleLabel,
    flexRuleLabel,
    breakdown,
  };
}

export function formatPct(val: number, showPlus = true): string {
  const pct = Math.round(val * 100);
  if (pct === 0) return '0%';
  return `${pct > 0 && showPlus ? '+' : ''}${pct}%`;
}
