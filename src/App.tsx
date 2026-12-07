import { Menu, Search, X } from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { ThemeToggle } from './components/ThemeToggle';
import { WandCalculator } from './components/WandCalculator';
import GlobalRefreshOverlay from './components/special/GlobalRefreshOverlay';
import LiveCursorsOverlay from './components/special/LiveCursorsOverlay';
import {
  CombosSection,
  CoresSection,
  FaqSection,
  OverviewSection,
  TuningSection,
  WoodsSection,
} from './components/WikiSections';
import { ThemeProvider } from './context/ThemeContext';
import { testFirestoreConnection } from './lib/firebase';
import { usePageOccupancy } from './utils/cursorSync';
import {
  recordPageVisit,
  trackTabClose,
  trackTabVisibility,
  trackTelemetryClick,
} from './utils/telemetry';
import {
  getPersistedAdminToken,
  hasPersistedTelemetryUnlockHint,
  subscribeTelemetryTokenChanges,
  validatePersistedAdminToken,
} from './utils/telemetryAuth';

const StatsModal = lazy(() => import('./components/special/StatsModal'));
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
  formatPct,
} from './data/wandData';

interface SearchResultItem {
  id: string;
  categoryId: CategoryId;
  categoryLabel: string;
  title: string;
  meta: string;
  summary: string;
}

function WikiShell() {
  const [activeCategory, setActiveCategory] = useState<CategoryId>('overview');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [statsOpen, setStatsOpen] = useState<boolean>(false);
  const [isTelemetryUnlocked, setIsTelemetryUnlocked] = useState<boolean>(() =>
    hasPersistedTelemetryUnlockHint()
  );
  const searchInputRef = useRef<HTMLInputElement>(null);
  const closeLoggedRef = useRef<boolean>(false);
  const activeCategoryRef = useRef<CategoryId>(activeCategory);
  activeCategoryRef.current = activeCategory;

  const pageOccupancy = usePageOccupancy(isTelemetryUnlocked);

  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  useEffect(() => {
    let active = true;
    const syncToken = async () => {
      const token = getPersistedAdminToken();
      if (!token) {
        if (active) setIsTelemetryUnlocked(false);
        return;
      }
      const { valid } = await validatePersistedAdminToken(token);
      if (active) setIsTelemetryUnlocked(valid);
    };
    void syncToken();
    const unsubToken = subscribeTelemetryTokenChanges(() => {
      void syncToken();
    });
    return () => {
      active = false;
      unsubToken();
    };
  }, []);

  useEffect(() => {
    void recordPageVisit(activeCategory);
  }, [activeCategory]);

  useEffect(() => {
    const onVisibility = () => {
      void trackTabVisibility(
        document.visibilityState === 'visible',
        activeCategoryRef.current
      );
    };
    const onUnload = () => {
      if (closeLoggedRef.current) return;
      closeLoggedRef.current = true;
      trackTabClose(activeCategoryRef.current);
    };
    const onPageShow = () => {
      closeLoggedRef.current = false;
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onUnload);
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onUnload);
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  useEffect(() => {
    const cleanSnippet = (raw: string | null | undefined, max = 56): string =>
      (raw || '').replace(/\s+/g, ' ').trim().slice(0, max);

    const resolveClickedTarget = (target: HTMLElement): { label: string; category: string } => {
      const explicitEl = target.closest<HTMLElement>(
        '[data-telemetry-item], [data-telemetry-target], [data-telemetry]'
      );
      if (explicitEl) {
        const val = cleanSnippet(
          explicitEl.getAttribute('data-telemetry-item') ||
            explicitEl.getAttribute('data-telemetry-target') ||
            explicitEl.getAttribute('data-telemetry')
        );
        if (val) return { label: val, category: 'item' };
      }

      const link = target.closest<HTMLAnchorElement>('a[href]');
      if (link) {
        const label = cleanSnippet(
          link.getAttribute('aria-label') || link.getAttribute('title') || link.textContent
        );
        return { label: label || cleanSnippet(link.getAttribute('href')) || 'Link', category: 'link' };
      }

      const control = target.closest<HTMLElement>(
        'button, [role="button"], [role="option"], [role="tab"], [role="switch"], summary'
      );
      if (control) {
        const primaryEl = control.querySelector('h1, h2, h3, h4, strong, span:not(.sr-only)');
        const label = cleanSnippet(
          control.getAttribute('aria-label') ||
            control.getAttribute('title') ||
            primaryEl?.textContent ||
            control.textContent
        );
        return { label: label || 'Button', category: 'button' };
      }

      const inputEl = target.closest<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
        'input, textarea, select'
      );
      if (inputEl) {
        const aria = cleanSnippet(
          inputEl.getAttribute('aria-label') || inputEl.getAttribute('placeholder') || inputEl.id
        );
        return { label: aria ? `Input: ${aria}` : `Input (${inputEl.type || 'text'})`, category: 'input' };
      }

      const row = target.closest<HTMLTableRowElement>('tr');
      if (row) {
        const firstCell = row.querySelector('td, th');
        const cellText = cleanSnippet(firstCell?.textContent || row.textContent, 48);
        if (cellText) return { label: `Row: ${cellText}`, category: 'table' };
      }

      const leaf = target.closest<HTMLElement>('h1, h2, h3, h4, h5, h6, li, dt, dd, p, code, strong, td, th, label');
      if (leaf) {
        const text = cleanSnippet(leaf.textContent, 52);
        if (text) return { label: text, category: 'content' };
      }

      const directText = cleanSnippet(target.textContent, 52);
      if (directText) return { label: directText, category: 'content' };

      const container = target.closest<HTMLElement>('article, section, nav, aside, header, footer, main');
      if (container) {
        const heading = container.querySelector('h1, h2, h3, h4');
        const headingText = cleanSnippet(
          container.getAttribute('aria-label') || heading?.textContent,
          48
        );
        if (headingText) return { label: `Area: ${headingText}`, category: 'area' };
        return { label: `Area: ${container.tagName.toLowerCase()}`, category: 'area' };
      }

      return { label: `Element: ${target.tagName.toLowerCase()}`, category: 'page' };
    };

    const onDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest('#stats-modal-container') ||
        target.closest('#stats-modal-backdrop') ||
        target.closest('#global-refresh-overlay') ||
        target.closest('#secret-c-button')
      ) {
        return;
      }
      const { label, category } = resolveClickedTarget(target);
      if (!label) return;
      void trackTelemetryClick({
        page: activeCategoryRef.current,
        target: label,
        category,
      });
    };
    window.addEventListener('click', onDocumentClick, { capture: true });
    return () => window.removeEventListener('click', onDocumentClick, { capture: true });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if (e.key === '/' && !isInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        setStatsOpen((v) => !v);
      } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        setSearchQuery('');
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const searchIndex = useMemo<SearchResultItem[]>(() => {
    const items: SearchResultItem[] = [];

    for (const core of CORES) {
      items.push({
        id: `core-${core.key}`,
        categoryId: 'cores',
        categoryLabel: 'Wand Cores',
        title: core.name,
        meta: `${core.playstyle} · ${formatPct(core.spellDmg)} Spell Dmg · ${formatPct(core.cooldown)} Cooldown`,
        summary: core.summary,
      });
    }

    for (const core of EDITOR_CORES) {
      const extras: string[] = [];
      if (core.defense) extras.push(`Defense ${formatPct(core.defense)}`);
      if (core.crucioDamage) extras.push(`Crucio ${formatPct(core.crucioDamage)}`);
      if (core.whiteRiverForce) extras.push('1.35x Depulso & Descendo Impulse');
      if (core.spellDuration) {
        for (const sd of core.spellDuration) {
          extras.push(`${sd.spell} Duration ${formatPct(sd.value)}`);
        }
      }
      if (core.protego) extras.push(`Protego ${formatPct(core.protego)} (Experimental)`);
      items.push({
        id: `editor-core-${core.key}`,
        categoryId: 'cores',
        categoryLabel: 'Wand Cores',
        title: core.name,
        meta: `Optional Character Editor Core · ${formatPct(core.spellDmg)} Spell Dmg · ${formatPct(core.cooldown)} Cooldown${
          extras.length > 0 ? ` · ${extras.join(' · ')}` : ''
        }`,
        summary: core.note || 'Optional Character Editor wand core.',
      });
    }

    for (const wood of WOODS) {
      const specs = wood.specialties.map((s) => `${s.label} ${formatPct(s.value)}`).join(' · ');
      items.push({
        id: `wood-${wood.key}`,
        categoryId: 'woods',
        categoryLabel: 'Wand Woods',
        title: wood.name,
        meta: `${formatPct(wood.spellDmg)} Spell Damage${specs ? ` · ${specs}` : ''}`,
        summary: wood.note || (specs ? `Specialty trait: ${specs}` : 'General spell damage wand wood.'),
      });
    }

    items.push({
      id: 'combo-true-elder',
      categoryId: 'combos',
      categoryLabel: 'Iconic Pairings',
      title: TRUE_ELDER_WAND.label,
      meta: `Elder + Thestral Tail Hair or Elder + Dragon Heartstring · ${formatPct(TRUE_ELDER_WAND.spellDmg)} Spell Dmg · ${formatPct(TRUE_ELDER_WAND.cooldown)} Cooldown`,
      summary: TRUE_ELDER_WAND.note,
    });

    for (const combo of COMBOS) {
      const bonuses = [
        combo.spellDmg > 0 ? `+${Math.round(combo.spellDmg * 100)}% Spell Damage` : '',
        ...combo.retainedBonuses.map((b) => `${b.label} ${formatPct(b.value)}`),
      ]
        .filter(Boolean)
        .join(' · ');

      items.push({
        id: `combo-${combo.key}`,
        categoryId: 'combos',
        categoryLabel: 'Iconic Pairings',
        title: combo.character,
        meta: `${combo.label}${bonuses ? ` · ${bonuses}` : ''}`,
        summary: combo.note || `Iconic pairing synergy for ${combo.label}.`,
      });
    }

    for (const canon of CANON_WAND_BUILDS) {
      items.push({
        id: `canon-${canon.id}`,
        categoryId: 'combos',
        categoryLabel: 'Iconic Pairings',
        title: canon.character,
        meta: `${canon.lengthDisplay} ${canon.woodDisplay} · ${canon.coreDisplay} · ${canon.flexDisplay}`,
        summary: canon.note,
      });
    }

    for (const rule of LENGTH_RULES) {
      items.push({
        id: `length-${rule.bracket}`,
        categoryId: 'tuning',
        categoryLabel: 'Length & Flexibility',
        title: `Length: ${rule.bracket}`,
        meta: `${formatPct(rule.spellDmgDelta)} Spell Dmg · ${formatPct(rule.cooldownDelta)} Cooldown`,
        summary: rule.note,
      });
    }

    for (const rule of FLEXIBILITY_RULES) {
      items.push({
        id: `flex-${rule.group}`,
        categoryId: 'tuning',
        categoryLabel: 'Length & Flexibility',
        title: `Flexibility: ${rule.group}`,
        meta: `${rule.examples}`,
        summary: rule.note,
      });
    }

    for (const setting of MOD_SETTINGS) {
      items.push({
        id: `setting-${setting.settingName}`,
        categoryId: 'faq',
        categoryLabel: 'Settings & FAQ',
        title: setting.title,
        meta: `Default: ${setting.defaultValue} · ${setting.settingName}`,
        summary: setting.description,
      });
    }

    for (const faq of PLAYER_FAQS) {
      items.push({
        id: `faq-${faq.question}`,
        categoryId: 'faq',
        categoryLabel: 'Settings & FAQ',
        title: faq.question,
        meta: 'Player FAQ',
        summary: faq.answer,
      });
    }

    return items;
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return searchIndex.filter((item) => {
      const haystack = `${item.title} ${item.categoryLabel} ${item.meta} ${item.summary}`.toLowerCase();
      return tokens.every((t) => haystack.includes(t));
    });
  }, [searchIndex, searchQuery]);

  const handleSelectCategory = useCallback((id: CategoryId) => {
    setActiveCategory(id);
    setSearchQuery('');
    window.scrollTo({ top: 0 });
  }, []);

  const handleNavigateSlug = useCallback(
    (slug: string) => {
      const valid: CategoryId[] = [
        'overview',
        'calculator',
        'cores',
        'woods',
        'combos',
        'tuning',
        'faq',
      ];
      if (valid.includes(slug as CategoryId)) {
        handleSelectCategory(slug as CategoryId);
      }
    },
    [handleSelectCategory]
  );

  const isSearching = searchQuery.trim().length > 0;
  const brandRest = MOD_INFO.name.startsWith('C') ? MOD_INFO.name.slice(1) : MOD_INFO.name;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-line-soft bg-canvas/95">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-2 gap-y-2.5 px-3 py-2.5 md:h-16 md:flex-nowrap md:gap-5 md:px-6 md:py-0">
          <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-none md:shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open category menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted transition-colors duration-150 hover:border-accent/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:h-11 sm:w-11 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="font-display inline-flex min-w-0 items-baseline truncate text-left text-sm font-bold tracking-tight text-ink whitespace-nowrap sm:text-lg">
              {MOD_INFO.name.startsWith('C') && (
                <button
                  id="secret-c-button"
                  type="button"
                  onClick={() => setStatsOpen(true)}
                  aria-label="C"
                  className="m-0 -ml-1 inline-flex items-center border-0 bg-transparent py-1 pr-0.5 pl-1 font-bold tracking-tight text-inherit focus:outline-none"
                >
                  C
                </button>
              )}
              <button
                type="button"
                aria-label="Canon Wand Stats Overview"
                onClick={() => handleSelectCategory('overview')}
                className="m-0 inline min-w-0 truncate border-0 bg-transparent p-0 font-bold tracking-tight text-inherit transition-colors duration-150 hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {brandRest}
              </button>
            </span>
          </div>

          <div className="order-last relative w-full min-w-0 md:order-2 md:w-auto md:flex-1 md:max-w-md">
            <label htmlFor="wiki-search" className="sr-only">
              Search wiki
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-subtle"
            />
            <input
              ref={searchInputRef}
              id="wiki-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search woods, cores, pairings..."
              className="h-10 w-full rounded-lg border border-line bg-surface pr-9 pl-9 text-sm text-ink placeholder:text-ink-subtle transition-colors duration-150 focus:border-accent/60 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
            {isSearching ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border border-line px-1.5 py-0.5 text-[11px] font-medium text-ink-subtle sm:inline-block"
              >
                /
              </kbd>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 md:order-3">
            <ThemeToggle />
            <button
              type="button"
              onClick={() =>
                handleSelectCategory(activeCategory === 'calculator' ? 'woods' : 'calculator')
              }
              className="min-h-[38px] rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-accent-ink whitespace-nowrap transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[40px] sm:px-4 sm:py-2"
            >
              {activeCategory === 'calculator' ? 'All Woods' : 'Calculator'}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px]">
        <Sidebar
          activeCategory={activeCategory}
          onSelectCategory={handleSelectCategory}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          pageOccupancy={pageOccupancy}
          isTelemetryUnlocked={isTelemetryUnlocked}
          onOpenStats={() => setStatsOpen(true)}
        />

        <main className="min-w-0 flex-1 px-4 py-8 sm:px-8 lg:px-12 lg:py-10">
          <div className="mx-auto max-w-4xl">
            {isSearching ? (
              <section aria-labelledby="search-heading" className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-soft pb-5">
                  <div>
                    <p className="text-xs font-medium text-accent">
                      Search Results <span aria-hidden="true">·</span>{' '}
                      <span className="font-mono-tabular">{searchResults.length}</span> matches
                    </p>
                    <h1
                      id="search-heading"
                      className="font-display mt-1 text-2xl font-bold text-ink"
                    >
                      Results for &ldquo;{searchQuery.trim()}&rdquo;
                    </h1>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="min-h-[40px] rounded-lg border border-line bg-surface px-4 py-2 text-xs font-medium text-ink whitespace-nowrap transition-colors duration-150 hover:border-accent/60 hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    Clear Search
                  </button>
                </div>

                {searchResults.length === 0 ? (
                  <div className="rounded-xl border border-line bg-surface p-8 text-center">
                    <p className="text-base font-medium text-ink">
                      No wiki entries matched &ldquo;{searchQuery.trim()}&rdquo;
                    </p>
                    <p className="mt-2 text-sm text-ink-subtle">
                      Try searching for a wand wood like Holly or Yew, a core like Phoenix, or a
                      character like Voldemort.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-line-soft rounded-xl border border-line bg-surface">
                    {searchResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectCategory(item.categoryId)}
                        className="block w-full space-y-1.5 p-5 text-left transition-colors duration-150 hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-base font-semibold text-ink">{item.title}</span>
                          <span className="text-xs font-medium text-accent">
                            {item.categoryLabel}
                          </span>
                        </div>
                        <p className="font-mono-tabular text-xs text-ink-subtle">{item.meta}</p>
                        <p className="text-sm leading-relaxed text-ink-muted">{item.summary}</p>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <>
                {activeCategory === 'overview' && (
                  <OverviewSection
                    onNavigate={handleSelectCategory}
                    isTelemetryUnlocked={isTelemetryUnlocked}
                  />
                )}
                {activeCategory === 'calculator' && <WandCalculator />}
                {activeCategory === 'cores' && <CoresSection />}
                {activeCategory === 'woods' && <WoodsSection />}
                {activeCategory === 'combos' && <CombosSection />}
                {activeCategory === 'tuning' && <TuningSection />}
                {activeCategory === 'faq' && <FaqSection />}
              </>
            )}

            <footer className="mt-14 border-t border-line-soft pt-6 text-xs text-ink-subtle">
              <button
                type="button"
                onClick={() => setStatsOpen(true)}
                className="py-1 text-left text-ink-subtle transition-colors hover:text-ink-muted focus:outline-none"
              >
                {MOD_INFO.name} Wiki · v{MOD_INFO.version}
              </button>
            </footer>
          </div>
        </main>
      </div>

      <LiveCursorsOverlay
        activeSlug={activeCategory}
        isTelemetryUnlocked={isTelemetryUnlocked}
        onNavigateSlug={handleNavigateSlug}
      />

      <GlobalRefreshOverlay />

      {statsOpen && (
        <Suspense fallback={null}>
          <StatsModal
            isOpen={statsOpen}
            onClose={() => setStatsOpen(false)}
            activeSlug={activeCategory}
            onAuthStateSync={(authorized) => setIsTelemetryUnlocked(authorized)}
            onJumpToSlug={(slug) => {
              handleSelectCategory(slug);
              setStatsOpen(false);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <WikiShell />
    </ThemeProvider>
  );
}
