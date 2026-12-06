import { RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CALCULATOR_PRESETS,
  CORES,
  CoreKey,
  EDITOR_CORES,
  FLEXIBILITY_OPTIONS,
  LENGTH_OPTIONS,
  WOODS,
  computeWandStats,
  formatPct,
} from '../data/wandData';
import { CustomSelect, CustomSelectOption } from './CustomSelect';

export function WandCalculator() {
  const [woodKey, setWoodKey] = useState<string>('holly');
  const [coreKey, setCoreKey] = useState<CoreKey>('phoenix');
  const [lengthInches, setLengthInches] = useState<number>(11);
  const [flexibility, setFlexibility] = useState<string>('Supple');
  const [useTrueElder, setUseTrueElder] = useState<boolean>(true);
  const [experimentalProtego, setExperimentalProtego] = useState<boolean>(false);

  const woodOptions = useMemo<CustomSelectOption<string>[]>(
    () =>
      WOODS.map((w) => ({
        value: w.key,
        label: w.name,
        desc: `${formatPct(w.spellDmg)} Spell Damage${
          w.specialties.length > 0
            ? ` · ${w.specialties.map((s) => `${s.label} ${formatPct(s.value)}`).join(', ')}`
            : ''
        }`,
      })),
    []
  );

  const coreOptions = useMemo<CustomSelectOption<CoreKey>[]>(
    () => [
      ...CORES.map((c) => ({
        value: c.key,
        label: c.name,
        desc: `Vanilla · ${formatPct(c.spellDmg)} Spell Dmg · ${formatPct(c.cooldown)} Cooldown${
          c.defense ? ` · ${formatPct(c.defense)} Defense` : ''
        }`,
      })),
      ...EDITOR_CORES.map((c) => {
        const parts = [
          'Optional Editor Core',
          `${formatPct(c.spellDmg)} Spell Dmg`,
          `${formatPct(c.cooldown)} Cooldown`,
        ];
        if (c.defense) parts.push(`${formatPct(c.defense)} Defense`);
        if (c.crucioDamage) parts.push(`${formatPct(c.crucioDamage)} Crucio`);
        if (c.whiteRiverForce) parts.push('1.35x Depulso/Descendo');
        if (c.spellDuration) {
          for (const sd of c.spellDuration) {
            parts.push(`${formatPct(sd.value)} ${sd.spell}`);
          }
        }
        return {
          value: c.key,
          label: `${c.name} (Editor)`,
          desc: parts.join(' · '),
        };
      }),
    ],
    []
  );

  const lengthOptions = useMemo<CustomSelectOption<number>[]>(
    () =>
      LENGTH_OPTIONS.map((len) => ({
        value: len,
        label: `${len}"`,
        desc:
          len <= 11
            ? 'Short (-6% Cooldown)'
            : len >= 13
              ? 'Long (+6% Spell Dmg)'
              : 'Medium (+3% Spell Dmg, -3% Cooldown)',
      })),
    []
  );

  const flexOptions = useMemo<CustomSelectOption<string>[]>(
    () =>
      FLEXIBILITY_OPTIONS.map((f) => {
        const lower = f.toLowerCase();
        const desc =
          lower.includes('unyielding') || lower.includes('rigid') || lower.includes('solid')
            ? 'Rigid class (+5% Spell Dmg)'
            : lower.includes('supple') || lower.includes('swishy') || lower.includes('whippy')
              ? 'Supple class (-5% Cooldown)'
              : 'Balanced (No extra modifier)';
        return {
          value: f,
          label: f,
          desc,
        };
      }),
    []
  );

  const result = useMemo(
    () =>
      computeWandStats(
        woodKey,
        coreKey,
        lengthInches,
        flexibility,
        useTrueElder,
        experimentalProtego
      ),
    [woodKey, coreKey, lengthInches, flexibility, useTrueElder, experimentalProtego]
  );

  const selectedWood = WOODS.find((w) => w.key === woodKey)!;
  const selectedVanillaCore = CORES.find((c) => c.key === coreKey);

  const presetOptions = useMemo<CustomSelectOption<string>[]>(
    () => [
      {
        value: 'custom',
        label: 'Custom Build',
        desc: 'Adjust wood, core, length, and flexibility manually',
      },
      ...CALCULATOR_PRESETS.map((p) => ({
        value: p.id,
        label: p.label,
        desc: p.desc,
      })),
    ],
    []
  );

  const activePresetId = useMemo(() => {
    const matched = CALCULATOR_PRESETS.find(
      (p) =>
        p.woodKey === woodKey &&
        p.coreKey === coreKey &&
        p.lengthInches === lengthInches &&
        p.flexibility === flexibility &&
        p.useTrueElder === useTrueElder
    );
    return matched ? matched.id : 'custom';
  }, [woodKey, coreKey, lengthInches, flexibility, useTrueElder]);

  const handleSelectPreset = (presetId: string) => {
    const preset = CALCULATOR_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setWoodKey(preset.woodKey);
    setCoreKey(preset.coreKey);
    setLengthInches(preset.lengthInches);
    setFlexibility(preset.flexibility);
    setUseTrueElder(preset.useTrueElder);
  };

  const handleReset = () => {
    setWoodKey('holly');
    setCoreKey('phoenix');
    setLengthInches(11);
    setFlexibility('Supple');
    setUseTrueElder(true);
    setExperimentalProtego(false);
  };

  const hasActiveSpecialties =
    result.defenseMult !== 1 ||
    result.darkArtsBonus > 0 ||
    result.controlDurationBonus > 0 ||
    result.ebonyAffinityBonus > 0 ||
    result.firAffinityBonus > 0 ||
    result.whiteRiverForceMult > 1 ||
    result.crucioDamageBonus > 0 ||
    result.coreSpellDurationMap.length > 0 ||
    result.perfectCounterBonus !== 0;

  const hasTableOnlyStats =
    result.isTrueElderOverride ||
    selectedWood.specialties.some((s) => !s.active && !s.experimental) ||
    Boolean(result.matchedCombo?.retainedBonuses.some((b) => !b.active && !b.experimental)) ||
    Boolean(selectedVanillaCore && (selectedVanillaCore.ancientDmg > 0 || selectedVanillaCore.ancientGain > 0));

  return (
    <section aria-labelledby="calc-heading" className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line-soft pb-6">
        <div className="min-w-0 space-y-2">
          <p className="text-xs font-medium tracking-wider text-accent">
            Interactive Tool <span aria-hidden="true">·</span> Exact Mod Math
          </p>
          <h1
            id="calc-heading"
            className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
            style={{ textWrap: 'balance' }}
          >
            Wand Stat Builder
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-muted">
            Choose any Ollivanders wood and vanilla or optional Character Editor core to preview the
            exact multipliers applied in Hogwarts Legacy.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink whitespace-nowrap transition-colors duration-150 hover:border-accent/60 hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-5 rounded-xl border border-line bg-surface p-5 sm:p-6 xl:col-span-7">
          <CustomSelect
            label="Iconic Wand Preset"
            value={activePresetId}
            onChange={handleSelectPreset}
            options={presetOptions}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CustomSelect
              label="Wand Wood"
              value={woodKey}
              onChange={setWoodKey}
              options={woodOptions}
            />

            <CustomSelect
              label="Wand Core"
              value={coreKey}
              onChange={(val) => setCoreKey(val)}
              options={coreOptions}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CustomSelect
              label={`Wand Length (${lengthInches}")`}
              value={lengthInches}
              onChange={setLengthInches}
              options={lengthOptions}
            />

            <CustomSelect
              label="Flexibility"
              value={flexibility}
              onChange={setFlexibility}
              options={flexOptions}
            />
          </div>

          <div className="space-y-4 border-t border-line-soft pt-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium text-ink">
                  True Elder Wand Mode (Vanilla Dragon Recipe)
                </p>
                <p className="text-xs leading-relaxed text-ink-subtle">
                  On by default. Grants Deathly Hallow stats for Elder + Dragon Heartstring. Elder +
                  Thestral Tail Hair always enables True Elder stats.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={useTrueElder}
                onClick={() => setUseTrueElder((v) => !v)}
                className={`min-h-[40px] shrink-0 rounded-lg border px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  useTrueElder
                    ? 'border-accent-border bg-accent-soft text-accent-text'
                    : 'border-line bg-canvas text-ink-muted hover:text-ink'
                }`}
              >
                {useTrueElder ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="flex items-start justify-between gap-4 border-t border-line-soft pt-4">
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium text-ink">
                  Experimental Perfect Protego
                </p>
                <p className="text-xs leading-relaxed text-ink-subtle">
                  Off by default in mod config (EXPERIMENTAL_PERFECT_PROTEGO = false). Enable to
                  preview Stupefy counter bonuses.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={experimentalProtego}
                onClick={() => setExperimentalProtego((v) => !v)}
                className={`min-h-[40px] shrink-0 rounded-lg border px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  experimentalProtego
                    ? 'border-accent-border bg-accent-soft text-accent-text'
                    : 'border-line bg-canvas text-ink-muted hover:text-ink'
                }`}
              >
                {experimentalProtego ? 'Enabled' : 'Off (Default)'}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-5 rounded-xl border border-line bg-surface p-5 sm:p-6 xl:col-span-5">
          <div className="space-y-1 border-b border-line-soft pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-subtle">Active Combat Profile</p>
              {result.isCustomCore && (
                <span className="font-mono-tabular text-[11px] font-medium text-accent">
                  Optional Character Editor Core
                </span>
              )}
            </div>
            <p className="text-base font-semibold text-accent-text">{result.summary}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg border border-line-soft bg-canvas p-4">
              <p className="text-xs text-ink-subtle">Spell Damage</p>
              <p className="font-mono-tabular mt-1 text-2xl font-bold text-ink">
                {result.spellDmgMult.toFixed(2)}x
              </p>
              <p className="font-mono-tabular mt-0.5 text-xs text-accent">
                {formatPct(result.spellDmgMult - 1)} vs vanilla
              </p>
            </div>

            <div className="rounded-lg border border-line-soft bg-canvas p-4">
              <p className="text-xs text-ink-subtle">Cooldown Duration</p>
              <p className="font-mono-tabular mt-1 text-2xl font-bold text-ink">
                {Math.round(result.cooldownMult * 100)}%
              </p>
              <p className="font-mono-tabular mt-0.5 text-xs text-ink-muted">
                {result.cooldownRateScale.toFixed(2)}x recharge rate
              </p>
            </div>
          </div>

          <div className="space-y-2 border-t border-line-soft pt-4 text-xs">
            <p className="font-semibold text-ink-muted">Stat Breakdown</p>
            <ul className="space-y-2">
              {result.breakdown.map((row, idx) => (
                <li
                  key={`${row.source}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 text-ink-muted"
                >
                  <span className="min-w-0 truncate">{row.source}</span>
                  <span className="font-mono-tabular shrink-0 text-ink">
                    {row.spellDmg !== 0 ? `${formatPct(row.spellDmg)} Dmg` : ''}
                    {row.spellDmg !== 0 && row.cooldown !== 0 ? ' · ' : ''}
                    {row.cooldown !== 0 ? `${formatPct(row.cooldown)} CD` : ''}
                    {row.spellDmg === 0 && row.cooldown === 0 ? 'No change' : ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {hasActiveSpecialties && (
            <div className="space-y-2 border-t border-line-soft pt-4 text-xs">
              <p className="font-semibold text-accent">Active Combat Specialties</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-ink">
                {result.defenseMult !== 1 && (
                  <span className="font-mono-tabular">
                    Defense {formatPct(result.defenseMult - 1)}
                  </span>
                )}
                {result.darkArtsBonus > 0 && (
                  <span className="font-mono-tabular">
                    Dark Arts Dmg &amp; Imperius Duration {formatPct(result.darkArtsBonus)}
                  </span>
                )}
                {result.controlDurationBonus > 0 && (
                  <span className="font-mono-tabular">
                    Control Spell Duration {formatPct(result.controlDurationBonus)}
                  </span>
                )}
                {result.ebonyAffinityBonus > 0 && (
                  <span className="font-mono-tabular">
                    Confringo &amp; Diffindo {formatPct(result.ebonyAffinityBonus)} Damage
                  </span>
                )}
                {result.firAffinityBonus > 0 && (
                  <span className="font-mono-tabular">
                    Transformation {formatPct(result.firAffinityBonus)} Duration
                  </span>
                )}
                {result.whiteRiverForceMult > 1 && (
                  <span className="font-mono-tabular">
                    Depulso &amp; Descendo {result.whiteRiverForceMult.toFixed(2)}x Impulse
                  </span>
                )}
                {result.crucioDamageBonus > 0 && (
                  <span className="font-mono-tabular">
                    Crucio {formatPct(result.crucioDamageBonus)} Damage
                  </span>
                )}
                {result.coreSpellDurationMap.map((sd) => (
                  <span key={sd.spell} className="font-mono-tabular">
                    {sd.spell} {formatPct(sd.value)} Duration
                  </span>
                ))}
                {result.perfectCounterBonus !== 0 && (
                  <span className="font-mono-tabular">
                    Perfect Protego Stupefy {formatPct(result.perfectCounterBonus)} (Exp.)
                  </span>
                )}
              </div>
            </div>
          )}

          {hasTableOnlyStats && (
            <div className="space-y-2 border-t border-line-soft pt-4 text-xs">
              <p className="font-semibold text-ink-muted">Table-Only Stats (Upcoming)</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-ink-muted">
                {result.isTrueElderOverride ? (
                  <>
                    <span className="font-mono-tabular">Ancient Magic Dmg +40%</span>
                    <span className="font-mono-tabular">Ancient Magic Gain +40%</span>
                  </>
                ) : (
                  <>
                    {selectedVanillaCore && selectedVanillaCore.ancientDmg > 0 && (
                      <span className="font-mono-tabular">
                        Ancient Magic Dmg {formatPct(selectedVanillaCore.ancientDmg)}
                      </span>
                    )}
                    {selectedVanillaCore && selectedVanillaCore.ancientGain > 0 && (
                      <span className="font-mono-tabular">
                        Ancient Magic Gain {formatPct(selectedVanillaCore.ancientGain)}
                      </span>
                    )}
                    {selectedWood.specialties
                      .filter((s) => !s.active && !s.experimental)
                      .map((s) => (
                        <span key={s.key} className="font-mono-tabular">
                          {s.label} {formatPct(s.value)}
                        </span>
                      ))}
                    {result.matchedCombo?.retainedBonuses
                      .filter((b) => !b.active && !b.experimental)
                      .map((b) => (
                        <span key={b.label} className="font-mono-tabular text-accent">
                          {b.label} {formatPct(b.value)}
                        </span>
                      ))}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
