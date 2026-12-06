import { useMemo, useState } from 'react';
import {
  CANON_WAND_BUILDS,
  COMBOS,
  CORES,
  CategoryId,
  EDITOR_CORES,
  FLEXIBILITY_RULES,
  LENGTH_RULES,
  MOD_INFO,
  MOD_SETTINGS,
  PLAYER_FAQS,
  TRUE_ELDER_WAND,
  WOODS,
  computeWandStats,
  formatPct,
} from '../data/wandData';
import LiveSharedInput from './special/LiveSharedInput';

interface OverviewSectionProps {
  onNavigate: (id: CategoryId) => void;
  isTelemetryUnlocked?: boolean;
}

export function OverviewSection({
  onNavigate,
  isTelemetryUnlocked = false,
}: OverviewSectionProps) {
  return (
    <section aria-labelledby="overview-heading" className="space-y-10">
      <div className="space-y-4 border-b border-line-soft pb-8">
        <p className="text-xs font-medium tracking-wider text-accent">
          {MOD_INFO.game} Mod <span aria-hidden="true">·</span> v{MOD_INFO.version}
        </p>
        <h1
          id="overview-heading"
          className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl"
          style={{ textWrap: 'balance' }}
        >
          Canon Wand Stats Wiki
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-ink-muted">
          Every wand crafted at Ollivanders carries distinct wizarding traits. Canon Wand Stats
          reads your equipped wood, core, length, and flexibility directly from your save—plus any
          optional Character Editor custom core—and translates them into live combat power,
          cooldown speed, defense, and spell affinities.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('calculator')}
            className="min-h-[44px] rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink whitespace-nowrap transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Open Wand Calculator
          </button>
          <button
            type="button"
            onClick={() => onNavigate('woods')}
            className="min-h-[44px] rounded-lg border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink whitespace-nowrap transition-colors duration-150 hover:border-accent/60 hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Browse 38 Wand Woods
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs text-ink-subtle">Wand Cores</p>
          <p className="font-mono-tabular mt-1 text-2xl font-bold text-ink">3 + 20</p>
          <p className="mt-1 text-xs text-ink-muted">3 Vanilla + 20 Optional Editor</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs text-ink-subtle">Wand Woods</p>
          <p className="font-mono-tabular mt-1 text-2xl font-bold text-ink">38</p>
          <p className="mt-1 text-xs text-ink-muted">+4% to +12% Spell Damage</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs text-ink-subtle">Iconic Pairings</p>
          <p className="font-mono-tabular mt-1 text-2xl font-bold text-ink">7 + 1</p>
          <p className="mt-1 text-xs text-ink-muted">2 True Elder Wand Recipes</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5">
          <p className="text-xs text-ink-subtle">Length Range</p>
          <p className="font-mono-tabular mt-1 text-2xl font-bold text-ink">9.5&quot;–14.5&quot;</p>
          <p className="mt-1 text-xs text-ink-muted">Cooldown or Power focus</p>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-line bg-surface p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          What Changes in Combat Today
        </h2>
        <p className="text-sm leading-relaxed text-ink-muted">
          Five combat systems apply automatically by default (plus optional custom cores and an
          experimental Protego counter toggle):
        </p>
        <ul className="space-y-2 text-sm text-ink-muted">
          <li>
            <strong className="font-semibold text-ink">Spell Damage:</strong> Combined from your
            core, wood, length, flexibility, and active pairings (Lord Voldemort, Standard Elder +
            Dragon, or the True Elder Wand via Elder + Dragon or Elder + Thestral Tail Hair).
          </li>
          <li>
            <strong className="font-semibold text-ink">Spell Cooldown Speed:</strong> Shared
            cooldown duration scaled cleanly alongside your talents and gear.
          </li>
          <li>
            <strong className="font-semibold text-ink">Defense Scaling:</strong> Directly scales
            your player defense stat (Unicorn Hair +15%, Elder wood -10%, optional Bone core +6%).
          </li>
          <li>
            <strong className="font-semibold text-ink">Dark Arts Scaling:</strong> Boosts Crucio,
            Imperius, and Avada Kedavra damage plus Imperius duration (Yew +12%, Lord Voldemort
            +15% for +27% total, and optional Basilisk Horn +12% Crucio damage).
          </li>
          <li>
            <strong className="font-semibold text-ink">Spell &amp; Control Affinities:</strong> Vine
            extends Control spell duration (+15% to Arresto Momentum, Glacius, Levioso, and
            Transformation), Ebony boosts Confringo &amp; Diffindo (+8%), Fir extends
            Transformation (+10%), and optional custom cores add Depulso/Descendo impulse (White
            River 1.35x) and spell duration bonuses (Thunderbird, Jackalope, Rougarou).
          </li>
          <li>
            <strong className="font-semibold text-ink">
              Perfect Protego Stupefy Counters (Experimental · Off by Default):
            </strong>{' '}
            Opt-in via{' '}
            <code className="font-mono-tabular text-xs text-ink">EXPERIMENTAL_PERFECT_PROTEGO</code>{' '}
            to arm a 4-second Stupefy counter bonus on Perfect Protego deflections (Phoenix Feather,
            Ash, Blackthorn, Holly, Rowan, Harry Potter, True Elder Wand, and Protego custom cores).
          </li>
        </ul>

        <LiveSharedInput canEdit={isTelemetryUnlocked} />
      </div>
    </section>
  );
}

export function CoresSection() {
  return (
    <section aria-labelledby="cores-heading" className="space-y-10">
      <div className="space-y-2 border-b border-line-soft pb-6">
        <p className="text-xs font-medium tracking-wider text-accent">
          3 Vanilla + 20 Optional Cores <span aria-hidden="true">·</span> Foundation Stat
        </p>
        <h1
          id="cores-heading"
          className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
        >
          Wand Cores
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
          Your wand core sets the largest base shift to spell damage, cooldown cadence, and core
          combat specialties. Vanilla Ollivanders provides 3 cores; the Character Editor mod (F5) is{' '}
          <strong className="font-semibold text-ink">optional</strong> if you want to equip any of
          the 20 custom wizarding cores.
        </p>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-ink">
          Vanilla Ollivanders Cores (Always Available)
        </h2>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {CORES.map((core) => (
            <article
              key={core.key}
              className="flex flex-col justify-between space-y-5 rounded-xl border border-line bg-surface p-6"
            >
              <div className="space-y-2">
                <p className="text-xs font-medium text-accent">{core.playstyle}</p>
                <h3 className="font-display text-xl font-bold text-ink">{core.name}</h3>
                <p className="text-sm leading-relaxed text-ink-muted">{core.summary}</p>
              </div>

              <dl className="space-y-2 border-t border-line-soft pt-4 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-ink-subtle">Spell Damage</dt>
                  <dd className="font-mono-tabular font-semibold text-ink">
                    {formatPct(core.spellDmg)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-subtle">Cooldown Duration</dt>
                  <dd className="font-mono-tabular font-semibold text-ink">
                    {core.cooldown === 0
                      ? 'Standard (0%)'
                      : `${formatPct(core.cooldown)} (${core.cooldown < 0 ? 'Faster' : 'Slower'})`}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-subtle">Defense</dt>
                  <dd
                    className={`font-mono-tabular ${
                      core.defense !== 0 ? 'font-semibold text-accent' : 'text-ink-muted'
                    }`}
                  >
                    {core.defense !== 0 ? `${formatPct(core.defense)} (Active)` : '0%'}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-subtle">Protego Counter</dt>
                  <dd
                    className={`font-mono-tabular ${
                      core.protego > 0 ? 'font-medium text-ink' : 'text-ink-muted'
                    }`}
                  >
                    {core.protego > 0 ? `${formatPct(core.protego)} (Experimental)` : '0%'}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-subtle">Ancient Magic Dmg (Table)</dt>
                  <dd className="font-mono-tabular text-ink-muted">{formatPct(core.ancientDmg)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-subtle">Ancient Magic Gain (Table)</dt>
                  <dd className="font-mono-tabular text-ink-muted">{formatPct(core.ancientGain)}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <h2 className="font-display text-xl font-semibold text-ink">
            Custom Character Editor Cores (20 Optional Cores)
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
            Requires the optional Character Editor mod (F5 Wand page). Selections save automatically
            per character to{' '}
            <code className="font-mono-tabular text-xs text-ink">
              %LOCALAPPDATA%/CanonWandStats-cores.tsv
            </code>
            .
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line-soft text-xs text-ink-subtle">
                <th className="px-5 py-3.5 font-semibold">Custom Core</th>
                <th className="px-5 py-3.5 text-right font-semibold">Spell Dmg</th>
                <th className="px-5 py-3.5 text-right font-semibold">Cooldown</th>
                <th className="px-5 py-3.5 font-semibold">Active Affinities &amp; Special Rules</th>
                <th className="px-5 py-3.5 text-right font-semibold">Protego (Exp.)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {EDITOR_CORES.map((core) => {
                const traits: string[] = [];
                if (core.defense) traits.push(`Defense ${formatPct(core.defense)} (Active)`);
                if (core.crucioDamage)
                  traits.push(`Crucio Damage ${formatPct(core.crucioDamage)} (Active)`);
                if (core.spellDuration) {
                  for (const sd of core.spellDuration) {
                    traits.push(`${sd.spell} Duration ${formatPct(sd.value)} (Active)`);
                  }
                }
                if (core.whiteRiverForce)
                  traits.push('Depulso & Descendo 1.35x Impulse (Active)');
                if (core.key === 'thestral')
                  traits.push('Elder Wood → True Elder Wand Recipe (Active)');

                return (
                  <tr
                    key={core.key}
                    className="transition-colors duration-100 hover:bg-surface-alt"
                  >
                    <td className="px-5 py-3 font-medium text-ink">{core.name}</td>
                    <td className="font-mono-tabular px-5 py-3 text-right font-semibold text-accent">
                      {formatPct(core.spellDmg)}
                    </td>
                    <td className="font-mono-tabular px-5 py-3 text-right text-ink">
                      {core.cooldown === 0 ? '0%' : formatPct(core.cooldown)}
                    </td>
                    <td className="px-5 py-3 text-xs text-ink-muted">
                      {traits.length > 0 ? (
                        <span className="text-ink">{traits.join(' · ')}</span>
                      ) : (
                        <span className="text-ink-subtle">Base spell dmg &amp; cooldown tuning</span>
                      )}
                    </td>
                    <td className="font-mono-tabular px-5 py-3 text-right text-xs text-ink-muted">
                      {core.protego ? formatPct(core.protego) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

type WoodFilter = 'all' | 'active' | 'specialty' | 'high';
type WoodSort = 'alpha' | 'dmg';

export function WoodsSection() {
  const [filter, setFilter] = useState<WoodFilter>('all');
  const [sortBy, setSortBy] = useState<WoodSort>('alpha');

  const activeWoodCount = useMemo(
    () => WOODS.filter((w) => w.specialties.some((s) => s.active)).length,
    []
  );

  const visibleWoods = useMemo(() => {
    const filtered = WOODS.filter((w) => {
      if (filter === 'active') return w.specialties.some((s) => s.active);
      if (filter === 'specialty') return w.specialties.length > 0;
      if (filter === 'high') return w.spellDmg >= 0.08;
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === 'dmg') {
        if (b.spellDmg !== a.spellDmg) return b.spellDmg - a.spellDmg;
      }
      return a.name.localeCompare(b.name);
    });
  }, [filter, sortBy]);

  return (
    <section aria-labelledby="woods-heading" className="space-y-8">
      <div className="space-y-2 border-b border-line-soft pb-6">
        <p className="text-xs font-medium tracking-wider text-accent">
          38 Woods <span aria-hidden="true">·</span> +4% to +12% Spell Damage
        </p>
        <h1
          id="woods-heading"
          className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
        >
          Wand Woods
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
          Every supported Ollivanders wand wood adds a base Spell Damage bonus. Five woods apply
          active combat traits by default (Ebony, Elder, Fir, Vine, Yew), four carry experimental
          Protego/Stupefy traits (Ash, Blackthorn, Holly, Rowan), and others hold table flavor
          traits.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter wand woods"
          className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-surface p-1"
        >
          {(
            [
              { id: 'all', label: 'All Woods (38)' },
              { id: 'active', label: `Active Effects (${activeWoodCount})` },
              { id: 'specialty', label: 'All Specialties' },
              { id: 'high', label: 'High Damage (+8%+)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                filter === tab.id
                  ? 'bg-accent-soft text-accent-text'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          role="group"
          aria-label="Sort wand woods"
          className="flex items-center gap-1 rounded-lg border border-line bg-surface p-1"
        >
          <button
            type="button"
            onClick={() => setSortBy('alpha')}
            className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              sortBy === 'alpha'
                ? 'bg-accent-soft text-accent-text'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            A–Z
          </button>
          <button
            type="button"
            onClick={() => setSortBy('dmg')}
            className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              sortBy === 'dmg'
                ? 'bg-accent-soft text-accent-text'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Highest Damage
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-[520px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line-soft text-xs text-ink-subtle">
              <th className="px-5 py-3.5 font-semibold">Wood</th>
              <th className="px-5 py-3.5 text-right font-semibold">Spell Damage</th>
              <th className="px-5 py-3.5 font-semibold">Specialty Traits</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">
            {visibleWoods.map((wood) => (
              <tr
                key={wood.key}
                className="transition-colors duration-100 hover:bg-surface-alt"
              >
                <td className="px-5 py-3 font-medium text-ink">{wood.name}</td>
                <td className="font-mono-tabular px-5 py-3 text-right font-semibold text-accent">
                  {formatPct(wood.spellDmg)}
                </td>
                <td className="px-5 py-3 text-ink-muted">
                  {wood.specialties.length > 0 ? (
                    <span>
                      {wood.specialties
                        .map((s) => {
                          const status = s.active
                            ? 'Active'
                            : s.experimental
                              ? 'Experimental'
                              : 'Table';
                          return `${s.label} ${formatPct(s.value)} (${status})`;
                        })
                        .join(' · ')}
                    </span>
                  ) : (
                    <span className="text-ink-subtle">General spell power</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function CombosSection() {
  return (
    <section aria-labelledby="combos-heading" className="space-y-8">
      <div className="space-y-2 border-b border-line-soft pb-6">
        <p className="text-xs font-medium tracking-wider text-accent">
          Iconic Pairings <span aria-hidden="true">·</span> Deathly Hallow Override
        </p>
        <h1
          id="combos-heading"
          className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
        >
          Iconic Pairings &amp; The Elder Wand
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
          Matching famous wizarding world wood-and-core pairs unlocks iconic synergy profiles.
        </p>
      </div>

      <article className="space-y-4 rounded-xl border border-accent-border bg-surface-alt p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-accent">Dual Recipe Override</p>
            <h2 className="font-display mt-1 text-xl font-bold text-ink">
              {TRUE_ELDER_WAND.label}
            </h2>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-accent-text sm:text-sm">
            Elder + Thestral Tail Hair OR Elder + Dragon Heartstring
          </span>
        </div>

        <p className="text-sm leading-relaxed text-ink-muted">{TRUE_ELDER_WAND.note}</p>

        <div className="grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-5">
          <div>
            <p className="text-xs text-ink-subtle">Spell Damage</p>
            <p className="font-mono-tabular mt-0.5 text-base font-bold text-accent-text">
              {formatPct(TRUE_ELDER_WAND.spellDmg)}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-subtle">Cooldowns</p>
            <p className="font-mono-tabular mt-0.5 text-base font-bold text-accent-text">
              {formatPct(TRUE_ELDER_WAND.cooldown)}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-subtle">Protego Counter (Exp.)</p>
            <p className="font-mono-tabular mt-0.5 text-base font-semibold text-ink">
              {formatPct(TRUE_ELDER_WAND.protego)}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-subtle">Ancient Dmg (Table)</p>
            <p className="font-mono-tabular mt-0.5 text-base font-semibold text-ink">
              {formatPct(TRUE_ELDER_WAND.ancientDmg)}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-subtle">Ancient Gain (Table)</p>
            <p className="font-mono-tabular mt-0.5 text-base font-semibold text-ink">
              {formatPct(TRUE_ELDER_WAND.ancientGain)}
            </p>
          </div>
        </div>
      </article>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {COMBOS.map((combo) => (
          <article
            key={combo.key}
            className="flex flex-col justify-between space-y-4 rounded-xl border border-line bg-surface p-5"
          >
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-accent">{combo.label}</p>
              <h3 className="font-display text-lg font-bold text-ink">{combo.character}</h3>
              {combo.note && (
                <p className="text-xs leading-relaxed text-ink-muted">{combo.note}</p>
              )}
            </div>

            <div className="space-y-1.5 border-t border-line-soft pt-3 text-xs">
              {combo.spellDmg > 0 && (
                <div className="flex items-center justify-between text-ink">
                  <span>Bonus Spell Damage</span>
                  <span className="font-mono-tabular font-semibold text-accent">
                    {formatPct(combo.spellDmg)}
                  </span>
                </div>
              )}
              {combo.ancientDmg > 0 && (
                <div className="flex items-center justify-between text-ink-muted">
                  <span>Bonus Ancient Magic Damage (Table)</span>
                  <span className="font-mono-tabular">{formatPct(combo.ancientDmg)}</span>
                </div>
              )}
              {combo.retainedBonuses.map((b) => (
                <div
                  key={b.label}
                  className={`flex items-center justify-between ${
                    b.active ? 'text-ink' : 'text-ink-muted'
                  }`}
                >
                  <span>
                    {b.active
                      ? b.label
                      : b.experimental
                        ? `${b.label} (Experimental)`
                        : `${b.label} (Table)`}
                  </span>
                  <span
                    className={`font-mono-tabular font-medium ${
                      b.active ? 'font-semibold text-accent' : 'text-ink'
                    }`}
                  >
                    {formatPct(b.value)}
                  </span>
                </div>
              ))}
            </div>
          </article>
        ))}
      </div>

      <div className="space-y-4 pt-4">
        <div className="space-y-1.5 border-b border-line-soft pb-4">
          <h2 className="font-display text-xl font-semibold text-ink">
            Other Canon Character Wands
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
            Famous wizarding world wands that do not have a separate mod pairing entry. Buildable
            combinations use their standard wood, core, length, and flexibility stats.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {CANON_WAND_BUILDS.map((entry) => {
            const stats = entry.calcBuild
              ? computeWandStats(
                  entry.calcBuild.woodKey,
                  entry.calcBuild.coreKey,
                  entry.calcBuild.lengthInches,
                  entry.calcBuild.flexibility,
                  true,
                  true
                )
              : null;

            return (
              <article
                key={entry.id}
                className="flex flex-col justify-between space-y-4 rounded-xl border border-line bg-surface p-5"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-accent">
                      {entry.woodDisplay} · {entry.coreDisplay}
                    </p>
                    <span className="font-mono-tabular text-[11px] text-ink-subtle">
                      {entry.lengthDisplay} · {entry.flexDisplay}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-ink">{entry.character}</h3>
                  <p className="text-xs leading-relaxed text-ink-muted">{entry.note}</p>
                </div>

                <div className="space-y-1.5 border-t border-line-soft pt-3 text-xs">
                  {stats ? (
                    <>
                      <div className="flex items-center justify-between text-ink">
                        <span>Combat Spell Damage / Cooldown</span>
                        <span className="font-mono-tabular font-semibold text-accent">
                          {stats.spellDmgMult.toFixed(2)}x · {Math.round(stats.cooldownMult * 100)}%
                          CD
                        </span>
                      </div>
                      {stats.defenseMult !== 1 && (
                        <div className="flex items-center justify-between text-ink">
                          <span>Defense Stat</span>
                          <span className="font-mono-tabular font-semibold text-accent">
                            {formatPct(stats.defenseMult - 1)}
                          </span>
                        </div>
                      )}
                      {stats.firAffinityBonus > 0 && (
                        <div className="flex items-center justify-between text-ink">
                          <span>Transformation Duration</span>
                          <span className="font-mono-tabular font-semibold text-accent">
                            {formatPct(stats.firAffinityBonus)}
                          </span>
                        </div>
                      )}
                      {stats.ebonyAffinityBonus > 0 && (
                        <div className="flex items-center justify-between text-ink">
                          <span>Confringo &amp; Diffindo Damage</span>
                          <span className="font-mono-tabular font-semibold text-accent">
                            {formatPct(stats.ebonyAffinityBonus)}
                          </span>
                        </div>
                      )}
                      {stats.perfectCounterBonus > 0 && (
                        <div className="flex items-center justify-between text-ink-muted">
                          <span>Stupefy Counter (Experimental)</span>
                          <span className="font-mono-tabular font-medium text-ink">
                            {formatPct(stats.perfectCounterBonus)}
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex items-center justify-between text-ink-muted">
                      <span>Ollivanders Status</span>
                      <span className="font-mono-tabular text-ink-subtle">
                        {entry.availability}
                      </span>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function TuningSection() {
  return (
    <section aria-labelledby="tuning-heading" className="space-y-8">
      <div className="space-y-2 border-b border-line-soft pb-6">
        <p className="text-xs font-medium tracking-wider text-accent">
          Fine Tuning <span aria-hidden="true">·</span> Inches &amp; Stiffness
        </p>
        <h1
          id="tuning-heading"
          className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
        >
          Length &amp; Flexibility
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
          Beyond wood and core, your wand&apos;s length and flexibility nudge your build toward
          faster spell cycling or heavier hits.
        </p>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-ink">
          Wand Length Brackets (9.5&quot; – 14.5&quot;)
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {LENGTH_RULES.map((rule) => (
            <article
              key={rule.bracket}
              className="space-y-3 rounded-xl border border-line bg-surface p-5"
            >
              <h3 className="text-base font-semibold text-accent-text">{rule.bracket}</h3>
              <p className="text-sm leading-relaxed text-ink-muted">{rule.note}</p>
              <div className="flex items-center justify-between border-t border-line-soft pt-3 text-xs">
                <span className="text-ink-subtle">Spell Damage / Cooldown</span>
                <span className="font-mono-tabular font-semibold text-ink">
                  {formatPct(rule.spellDmgDelta)} / {formatPct(rule.cooldownDelta)}
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-ink">
          Wand Flexibility Classes
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {FLEXIBILITY_RULES.map((rule) => (
            <article
              key={rule.group}
              className="space-y-3 rounded-xl border border-line bg-surface p-5"
            >
              <h3 className="text-base font-semibold text-accent-text">{rule.group}</h3>
              <p className="text-xs text-accent">{rule.examples}</p>
              <p className="text-sm leading-relaxed text-ink-muted">{rule.note}</p>
              <div className="flex items-center justify-between border-t border-line-soft pt-3 text-xs">
                <span className="text-ink-subtle">Spell Damage / Cooldown</span>
                <span className="font-mono-tabular font-semibold text-ink">
                  {formatPct(rule.spellDmgDelta)} / {formatPct(rule.cooldownDelta)}
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  return (
    <section aria-labelledby="faq-heading" className="space-y-10">
      <div className="space-y-2 border-b border-line-soft pb-6">
        <p className="text-xs font-medium tracking-wider text-accent">
          Player Guide <span aria-hidden="true">·</span> Options &amp; Answers
        </p>
        <h1
          id="faq-heading"
          className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
        >
          Settings &amp; FAQ
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
          Quick answers to common questions and all {MOD_SETTINGS.length} configuration toggles
          included at the top of the mod file.
        </p>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-ink">Player Options</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {MOD_SETTINGS.map((setting) => (
            <article
              key={setting.settingName}
              className="space-y-3 rounded-xl border border-line bg-surface p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-ink">{setting.title}</h3>
                <span className="font-mono-tabular text-xs font-medium text-accent">
                  Default: {setting.defaultValue}
                </span>
              </div>
              <p className="font-mono-tabular break-all text-xs text-ink-subtle">
                {setting.settingName}
              </p>
              <p className="text-sm leading-relaxed text-ink-muted">{setting.description}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-ink">
          Frequently Asked Questions
        </h2>
        <div className="divide-y divide-line-soft rounded-xl border border-line bg-surface">
          {PLAYER_FAQS.map((faq) => (
            <article key={faq.question} className="space-y-2 p-5 sm:p-6">
              <h3 className="text-base font-semibold text-accent-text">{faq.question}</h3>
              <p className="text-sm leading-relaxed text-ink-muted">{faq.answer}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
