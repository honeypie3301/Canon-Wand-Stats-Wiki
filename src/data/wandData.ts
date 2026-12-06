export type CategoryId =
  | 'overview'
  | 'calculator'
  | 'cores'
  | 'woods'
  | 'combos'
  | 'tuning'
  | 'faq';

export type VanillaCoreKey = 'dragon' | 'phoenix' | 'unicorn';

export type EditorCoreKey =
  | 'thestral'
  | 'thunderbird'
  | 'hornedserpent'
  | 'africanmermaid'
  | 'basilisk'
  | 'coral'
  | 'curupira'
  | 'dittany'
  | 'fairywing'
  | 'jackalope'
  | 'kelpie'
  | 'kneazle'
  | 'rougarou'
  | 'shell'
  | 'snallygaster'
  | 'troll'
  | 'veela'
  | 'wampus'
  | 'whiterivermonster'
  | 'bone';

export type CoreKey = VanillaCoreKey | EditorCoreKey;

export interface WikiCategory {
  id: CategoryId;
  label: string;
  count?: string;
  description: string;
}

export interface CoreEntry {
  key: VanillaCoreKey;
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

export interface EditorCoreEntry {
  key: EditorCoreKey;
  name: string;
  spellDmg: number;
  cooldown: number;
  defense?: number;
  protego?: number;
  crucioDamage?: number;
  spellDuration?: {
    spell: string;
    value: number;
  }[];
  whiteRiverForce?: boolean;
  note?: string;
}

export interface WoodSpecialty {
  key: string;
  label: string;
  value: number;
  active?: boolean;
  experimental?: boolean;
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
  coreKey: VanillaCoreKey;
  character: string;
  label: string;
  spellDmg: number;
  ancientDmg: number;
  darkArts?: number;
  stupefy?: number;
  retainedBonuses: { label: string; value: number; active?: boolean; experimental?: boolean }[];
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
    coreKey: CoreKey;
    lengthInches: number;
    flexibility: string;
  };
}

export interface CalculatorPreset {
  id: string;
  label: string;
  desc: string;
  woodKey: string;
  coreKey: CoreKey;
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
    description: 'Preview your exact combat stats across vanilla and optional custom cores.',
  },
  {
    id: 'cores',
    label: 'Wand Cores',
    count: '3 + 20',
    description: 'Compare 3 vanilla Ollivanders cores and 20 optional Character Editor custom cores.',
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
    description: 'Customization toggles, optional Character Editor usage, and FAQs.',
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
    summary: 'Delivers the highest vanilla raw spell power at the cost of slightly longer spell cooldowns.',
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
    summary: 'Balanced spell power with no cooldown penalty, plus +10% Protego Counter when Experimental Perfect Protego is enabled.',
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
    summary: 'Shortest vanilla spell cooldowns (-15%) paired with an active +15% Defense bonus.',
  },
];

export const EDITOR_CORES: EditorCoreEntry[] = [
  {
    key: 'thestral',
    name: 'Thestral Tail Hair',
    spellDmg: 0.12,
    cooldown: -0.08,
    note: 'Canon Elder Wand core. Pairing with Elder wood always activates True Elder Wand stats even if the Elder + Dragon override is disabled.',
  },
  {
    key: 'thunderbird',
    name: 'Thunderbird Tail Feather',
    spellDmg: 0.2,
    cooldown: 0.15,
    spellDuration: [{ spell: 'Transformation', value: 0.15 }],
    note: 'Highest raw spell damage among all cores (+20%), plus +15% Transformation duration on NPCs.',
  },
  {
    key: 'hornedserpent',
    name: 'Horned Serpent Horn',
    spellDmg: 0.06,
    cooldown: 0,
    protego: 0.15,
  },
  {
    key: 'africanmermaid',
    name: 'African Mermaid Hair',
    spellDmg: 0.04,
    cooldown: 0,
    protego: 0.2,
  },
  {
    key: 'basilisk',
    name: 'Basilisk Horn',
    spellDmg: 0.16,
    cooldown: 0.18,
    crucioDamage: 0.12,
    note: 'Adds an active +12% Crucio damage affinity alongside +16% Spell Damage.',
  },
  {
    key: 'coral',
    name: 'Coral',
    spellDmg: 0.07,
    cooldown: -0.04,
    protego: 0.04,
  },
  {
    key: 'curupira',
    name: 'Curupira Hair',
    spellDmg: 0.17,
    cooldown: 0.2,
    protego: 0.05,
  },
  {
    key: 'dittany',
    name: 'Dittany Stalk',
    spellDmg: 0.02,
    cooldown: 0,
    protego: 0.12,
  },
  {
    key: 'fairywing',
    name: 'Fairy Wing',
    spellDmg: 0.04,
    cooldown: -0.12,
    protego: 0.05,
  },
  {
    key: 'jackalope',
    name: 'Jackalope Antler',
    spellDmg: 0.06,
    cooldown: -0.1,
    spellDuration: [
      { spell: 'Levioso', value: 0.1 },
      { spell: 'Arresto Momentum', value: 0.1 },
    ],
    note: 'Boosts both Levioso and Arresto Momentum durations by +10% on NPCs.',
  },
  {
    key: 'kelpie',
    name: 'Kelpie Hair',
    spellDmg: 0.01,
    cooldown: -0.07,
  },
  {
    key: 'kneazle',
    name: 'Kneazle Whisker',
    spellDmg: 0.03,
    cooldown: -0.04,
    protego: 0.07,
  },
  {
    key: 'rougarou',
    name: 'Rougarou Hair',
    spellDmg: 0.13,
    cooldown: 0.05,
    spellDuration: [{ spell: 'Imperius', value: 0.15 }],
    note: 'Extends Imperius duration by +15% on NPCs.',
  },
  {
    key: 'shell',
    name: 'Shell',
    spellDmg: 0.01,
    cooldown: 0.04,
    protego: 0.18,
  },
  {
    key: 'snallygaster',
    name: 'Snallygaster Heartstring',
    spellDmg: 0.14,
    cooldown: 0.06,
  },
  {
    key: 'troll',
    name: 'Troll Whisker',
    spellDmg: 0.1,
    cooldown: 0.14,
    protego: 0.08,
  },
  {
    key: 'veela',
    name: 'Veela Hair',
    spellDmg: 0.11,
    cooldown: -0.05,
    protego: -0.05,
  },
  {
    key: 'wampus',
    name: 'Wampus Cat Hair',
    spellDmg: 0.09,
    cooldown: -0.06,
    protego: 0.06,
  },
  {
    key: 'whiterivermonster',
    name: 'White River Monster Spine',
    spellDmg: 0.12,
    cooldown: -0.03,
    whiteRiverForce: true,
    note: 'Scales Depulso and Descendo launch impulse by 1.35x (+35% force) when enabled.',
  },
  {
    key: 'bone',
    name: 'Bone',
    spellDmg: 0.07,
    cooldown: 0.04,
    defense: 0.06,
    note: 'Grants an active +6% Defense bonus.',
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
    specialties: [{ key: 'stupefy', label: 'Stupefy Counter', value: 0.1, experimental: true }],
  },
  { key: 'aspen', name: 'Aspen', spellDmg: 0.09, specialties: [] },
  { key: 'beech', name: 'Beech', spellDmg: 0.04, specialties: [] },
  {
    key: 'blackthorn',
    name: 'Blackthorn',
    spellDmg: 0.1,
    specialties: [
      { key: 'protegoCounter', label: 'Protego Counter', value: 0.1, experimental: true },
    ],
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
    specialties: [{ key: 'defense', label: 'Defense', value: -0.1, active: true }],
    note: 'Highest base wood damage (+12%), paired with an active -10% Defense glass-cannon trade-off (overridden if True Elder Wand triggers).',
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
      { key: 'protego', label: 'Protego Counter', value: 0.15, experimental: true },
      { key: 'stupefy', label: 'Stupefy Counter', value: 0.1, experimental: true },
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
    specialties: [
      { key: 'protegoCounter', label: 'Protego Counter', value: 0.1, experimental: true },
    ],
  },
  { key: 'silverlime', name: 'Silver Lime', spellDmg: 0.04, specialties: [] },
  { key: 'spruce', name: 'Spruce', spellDmg: 0.06, specialties: [] },
  { key: 'sycamore', name: 'Sycamore', spellDmg: 0.06, specialties: [] },
  {
    key: 'vine',
    name: 'Vine',
    spellDmg: 0.05,
    specialties: [
      {
        key: 'controlForce',
        label: 'Control Duration (Arresto, Glacius, Levioso, Transformation)',
        value: 0.15,
        active: true,
      },
    ],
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
    specialties: [
      { key: 'darkArts', label: 'Dark Arts Dmg & Imperius Duration', value: 0.12, active: true },
    ],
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
      { label: 'Stupefy Counter', value: 0.15, experimental: true },
      { label: 'Ancient Magic Gain', value: 0.15 },
    ],
    note: 'Adds a +15% Stupefy counter bonus (requires Experimental Perfect Protego), stacking with Phoenix Feather (+10%) and Holly (+25%) for +50% total counter strength.',
  },
  {
    key: 'yew+phoenix',
    woodKey: 'yew',
    coreKey: 'phoenix',
    character: 'Lord Voldemort',
    label: 'Yew + Phoenix Feather',
    spellDmg: 0.1,
    ancientDmg: 0,
    darkArts: 0.15,
    retainedBonuses: [
      { label: 'Dark Arts Dmg & Imperius Duration', value: 0.15, active: true },
    ],
    note: 'Adds +10% Spell Damage plus an active +15% Dark Arts bonus (boosting Crucio, Imperius, and Avada Kedavra damage and Imperius duration by +27% total alongside Yew).',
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
    note: 'Benefits from Vine’s active +15% Control spell duration bonus (Arresto Momentum, Glacius, Levioso, Transformation).',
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
    note: 'Fallback vanilla pairing if you disable USE_TRUE_ELDER_STATS_FOR_ELDER_DRAGON. Elder + Thestral Tail Hair always uses True Elder Wand stats.',
  },
];

export const TRUE_ELDER_WAND = {
  label: 'True Elder Wand (Deathly Hallow)',
  spellDmg: 0.5,
  ancientDmg: 0.4,
  ancientGain: 0.4,
  cooldown: -0.25,
  protego: 0.25,
  note: 'Supports two recipes: (1) Custom Canon Recipe — Elder Wood + Thestral Tail Hair (via the optional Character Editor mod, always active), or (2) Vanilla Recipe — Elder Wood + Dragon Heartstring (active when True Elder Wand Mode is On).',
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
    note: 'Fast-cycling defensive build with +15% Defense from Unicorn Hair and Ash’s +10% Stupefy counter (when Experimental Perfect Protego is enabled).',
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
    note: 'Long-length Cherry + Unicorn Hair build balancing +22% Spell Damage, 15% faster cooldowns, and +15% Defense.',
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
    id: 'true-elder-thestral',
    label: 'True Elder Wand (Canon Thestral)',
    desc: '14.5" Elder · Thestral Tail Hair (Custom Core)',
    woodKey: 'elder',
    coreKey: 'thestral',
    lengthInches: 14.5,
    flexibility: 'Unyielding',
    useTrueElder: true,
  },
  {
    id: 'true-elder',
    label: 'True Elder Wand (Vanilla Dragon)',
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
    title: 'True Elder Wand Mode (Vanilla Recipe)',
    settingName: 'USE_TRUE_ELDER_STATS_FOR_ELDER_DRAGON',
    defaultValue: 'On (true)',
    description:
      'Grants Deathly Hallow stats (+50% Spell Damage, -25% Cooldown) when pairing Elder wood with vanilla Dragon Heartstring. Note: Elder + Thestral Tail Hair always triggers True Elder Wand stats even when this is Off.',
  },
  {
    title: 'White River Force Affinity',
    settingName: 'ENABLE_WHITE_RIVER_FORCE_AFFINITY',
    defaultValue: 'On (true)',
    description:
      'Applies the 1.35x (+35%) launch impulse multiplier to Depulso and Descendo when using a White River Monster Spine core. Turn Off for vanilla knockback comparison while keeping base core stats.',
  },
  {
    title: 'Experimental Perfect Protego',
    settingName: 'EXPERIMENTAL_PERFECT_PROTEGO',
    defaultValue: 'Off (false)',
    description:
      'Opt-in toggle for Perfect Protego Stupefy Counter hooks (Phoenix Feather, Ash, Blackthorn, Holly, Rowan, Harry Potter, True Elder Wand, and custom Protego cores). Disabled by default due to native impact hook stability.',
  },
  {
    title: '100x Test Mode',
    settingName: 'EXTREME_TEST_MODE',
    defaultValue: 'Off (false)',
    description:
      'Multiplies spell damage by 100x and bypasses defense and spell affinities so you can quickly confirm the mod is running in combat. Keep Off for normal play.',
  },
  {
    title: '90% Cooldown Debug Mode',
    settingName: 'DEBUG_COOLDOWN_90_PERCENT',
    defaultValue: 'Off (false)',
    description:
      'Forces shared spell cooldowns to run at 10% of normal duration (90% faster recharge) for quick cooldown testing. Keep Off for normal play.',
  },
  {
    title: 'Spell Affinities Debug Multiplier',
    settingName: 'DEBUG_SPELL_AFFINITIES',
    defaultValue: 'Off (false)',
    description:
      'Multiplies the four custom core spell damage and duration affinities (Thunderbird, Jackalope, Rougarou, Basilisk) by 10x for easy visual testing.',
  },
  {
    title: 'White River Impulse Debug Mode',
    settingName: 'DEBUG_WHITE_RIVER_AFFINITY',
    defaultValue: 'Off (false)',
    description:
      'Multiplies Depulso and Descendo impulse by 10x and doubles the native launch velocity cap (2x) when testing White River Monster Spine knockback.',
  },
  {
    title: 'Detailed Load Trace Log',
    settingName: 'DETAILED_LOAD_TRACE',
    defaultValue: 'Off (false)',
    description:
      'Writes detailed UTC startup and hook breadcrumbs to %LOCALAPPDATA%/CanonWandStats-load-trace.log for troubleshooting load crashes.',
  },
];

export const PLAYER_FAQS: FaqEntry[] = [
  {
    question: 'Do I need the Character Editor mod to use Canon Wand Stats?',
    answer:
      'No. The Character Editor mod is completely optional. Without it, all 3 vanilla Ollivanders cores, 38 woods, length/flexibility tuning, active affinities, and the Vanilla True Elder Wand recipe (Elder + Dragon Heartstring) work out of the box. Install the Character Editor mod (F5 menu) only if you want to equip the 20 extra custom wand cores like Thestral Tail Hair or Thunderbird Tail Feather.',
  },
  {
    question: 'How do the two True Elder Wand recipes work?',
    answer:
      'You can trigger True Elder Wand stats (+50% Spell Damage, -25% Cooldowns) in two ways: (1) Vanilla Recipe — equip Elder wood + Dragon Heartstring while USE_TRUE_ELDER_STATS_FOR_ELDER_DRAGON is On; or (2) Canon Custom Recipe — equip Elder wood + Thestral Tail Hair using the optional Character Editor mod, which always activates True Elder Wand stats regardless of that setting.',
  },
  {
    question: 'Which wand stats affect gameplay right now?',
    answer:
      'Five main combat systems run automatically by default: (1) Spell Damage multipliers from core, wood, length, flexibility, and active pairings; (2) Shared Spell Cooldown speed; (3) Player Defense stat scaling (Unicorn Hair +15%, Elder -10%, Bone +6%); (4) Dark Arts scaling for Crucio/Imperius/Avada Kedavra damage and Imperius duration (Yew +12%, Voldemort +15%); and (5) Spell Affinities & Control Durations—Vine (+15% Arresto Momentum, Glacius, Levioso, Transformation duration), Ebony (+8% Confringo & Diffindo damage), Fir (+10% Transformation duration), plus optional custom core affinities (White River Monster Spine 1.35x Depulso/Descendo impulse, Thunderbird +15% Transformation, Basilisk +12% Crucio, Jackalope +10% Levioso/Arresto, Rougarou +15% Imperius). Perfect Protego Stupefy counters are available behind the opt-in EXPERIMENTAL_PERFECT_PROTEGO toggle (Off by default).',
  },
  {
    question: 'How do custom wand cores save in the Character Editor?',
    answer:
      'When you press F5 to open the Character Editor and pick one of the 20 custom cores on the wand page, the mod saves your choice per character name in %LOCALAPPDATA%/CanonWandStats-cores.tsv so your custom core persists across saves and restarts.',
  },
  {
    question: 'Does the mod work with my existing save file?',
    answer:
      'Yes. As soon as you load into the world, the mod reads the wand currently saved on your character (and any saved custom core preference) and applies your stats automatically—even if you picked your wand at Ollivanders long ago.',
  },
  {
    question: 'Does faster cooldown stack with talents and gear?',
    answer:
      'Yes. The mod scales from your current cooldown speed without overwriting external bonuses from talents, traits, or other mods.',
  },
  {
    question: 'Which wand build has the highest spell damage?',
    answer:
      'With True Elder Wand stats active (Elder + Dragon Heartstring by default, or Elder + Thestral Tail Hair), you get a flat 1.50x (+50%) Spell Damage and 25% faster cooldowns. Among non-override builds, Yew + Phoenix Feather (Lord Voldemort pairing) with a 13"+ Rigid wand reaches 1.42x (+42%) general Spell Damage plus +27% Dark Arts damage, Thunderbird Tail Feather + Elder (13"+ Rigid) reaches 1.43x (+43%), and Elder + Dragon (Standard Pairing with True Elder override Off) reaches 1.56x (+56%).',
  },
];

export interface ComputedWandResult {
  isTrueElderOverride: boolean;
  isCustomCore: boolean;
  spellDmgMult: number;
  cooldownMult: number;
  cooldownRateScale: number;
  ancientDmgMult: number;
  defenseMult: number;
  protegoMult: number;
  perfectCounterBonus: number;
  darkArtsBonus: number;
  controlDurationBonus: number;
  ebonyAffinityBonus: number;
  firAffinityBonus: number;
  whiteRiverForceMult: number;
  crucioDamageBonus: number;
  coreSpellDurationMap: { spell: string; value: number }[];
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

export function isVanillaCoreKey(coreKey: CoreKey): coreKey is VanillaCoreKey {
  return coreKey === 'dragon' || coreKey === 'phoenix' || coreKey === 'unicorn';
}

export function computeWandStats(
  woodKey: string,
  coreKey: CoreKey,
  lengthInches: number,
  flexStr: string,
  useTrueElderForElderDragon: boolean,
  enableExperimentalProtego = false
): ComputedWandResult {
  const vanillaCore = CORES.find((c) => c.key === coreKey);
  const editorCore = EDITOR_CORES.find((c) => c.key === coreKey);
  const coreName = vanillaCore?.name ?? editorCore?.name ?? coreKey;
  const wood = WOODS.find((w) => w.key === woodKey)!;
  const comboKey = `${wood.key}+${coreKey}`;
  const combo = COMBOS.find((c) => c.key === comboKey) ?? null;

  const isTrueElder =
    wood.key === 'elder' &&
    (coreKey === 'thestral' || (useTrueElderForElderDragon && coreKey === 'dragon'));

  if (isTrueElder) {
    const cooldownMult = 1.0 + TRUE_ELDER_WAND.cooldown;
    const protegoMult = 1.0 + TRUE_ELDER_WAND.protego;
    return {
      isTrueElderOverride: true,
      isCustomCore: Boolean(editorCore),
      spellDmgMult: 1.0 + TRUE_ELDER_WAND.spellDmg,
      cooldownMult,
      cooldownRateScale: 1.0 / cooldownMult,
      ancientDmgMult: 1.0 + TRUE_ELDER_WAND.ancientDmg,
      defenseMult: 1.0,
      protegoMult,
      perfectCounterBonus: enableExperimentalProtego ? TRUE_ELDER_WAND.protego : 0,
      darkArtsBonus: 0,
      controlDurationBonus: 0,
      ebonyAffinityBonus: 0,
      firAffinityBonus: 0,
      whiteRiverForceMult: 1.0,
      crucioDamageBonus: 0,
      coreSpellDurationMap: [],
      summary: TRUE_ELDER_WAND.label,
      matchedCombo: combo,
      lengthRuleLabel: 'Replaced by True Elder Wand',
      flexRuleLabel: 'Replaced by True Elder Wand',
      breakdown: [
        {
          source:
            coreKey === 'thestral'
              ? 'True Elder Wand (Elder + Thestral Tail Hair)'
              : 'True Elder Wand (Elder + Dragon Heartstring)',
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

  const coreSpellDmg = vanillaCore?.spellDmg ?? editorCore?.spellDmg ?? 0;
  const coreAncientDmg = vanillaCore?.ancientDmg ?? 0;
  const coreCooldown = vanillaCore?.cooldown ?? editorCore?.cooldown ?? 0;
  const coreDefense = vanillaCore?.defense ?? editorCore?.defense ?? 0;
  const coreProtego = vanillaCore?.protego ?? editorCore?.protego ?? 0;

  spellDmgMult += coreSpellDmg;
  ancientDmgMult += coreAncientDmg;
  cooldownMult += coreCooldown;
  defenseMult += coreDefense;
  protegoMult += coreProtego;
  breakdown.push({
    source: `${editorCore ? 'Custom Core' : 'Core'}: ${coreName}`,
    spellDmg: coreSpellDmg,
    cooldown: coreCooldown,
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
        note: 'Grants specialty pairing bonuses',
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
  const woodDarkArts = wood.specialties.find((s) => s.key === 'darkArts')?.value ?? 0;
  const controlDurationBonus = wood.specialties.find((s) => s.key === 'controlForce')?.value ?? 0;

  const rawPerfectCounterBonus =
    protegoMult - 1 + woodStupefy + (combo?.stupefy ?? 0) + woodProtegoCounter;

  return {
    isTrueElderOverride: false,
    isCustomCore: Boolean(editorCore),
    spellDmgMult,
    cooldownMult,
    cooldownRateScale: 1.0 / cooldownMult,
    ancientDmgMult,
    defenseMult,
    protegoMult,
    perfectCounterBonus: enableExperimentalProtego ? rawPerfectCounterBonus : 0,
    darkArtsBonus: woodDarkArts + (combo?.darkArts ?? 0),
    controlDurationBonus,
    ebonyAffinityBonus,
    firAffinityBonus,
    whiteRiverForceMult: editorCore?.whiteRiverForce ? 1.35 : 1.0,
    crucioDamageBonus: editorCore?.crucioDamage ?? 0,
    coreSpellDurationMap: editorCore?.spellDuration ?? [],
    summary: combo ? `${combo.character} (${combo.label})` : `${wood.name} + ${coreName}`,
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
