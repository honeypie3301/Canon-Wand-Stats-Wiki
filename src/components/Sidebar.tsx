import { X } from 'lucide-react';
import { CATEGORIES, CategoryId, MOD_INFO } from '../data/wandData';

interface SidebarProps {
  activeCategory: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  pageOccupancy?: Record<string, number>;
  isTelemetryUnlocked?: boolean;
  onOpenStats?: () => void;
}

export function Sidebar({
  activeCategory,
  onSelectCategory,
  mobileOpen,
  onCloseMobile,
  pageOccupancy,
  isTelemetryUnlocked = false,
  onOpenStats,
}: SidebarProps) {
  const handleSelect = (id: CategoryId) => {
    onSelectCategory(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between px-4 py-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between lg:hidden">
          <span className="font-display text-base font-semibold tracking-wide text-ink">
            Categories
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted transition-colors duration-150 hover:border-accent/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Wiki categories" className="space-y-1">
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id;
            const liveCount = isTelemetryUnlocked ? pageOccupancy?.[cat.id] || 0 : 0;
            return (
              <button
                key={cat.id}
                type="button"
                data-telemetry-item={cat.label}
                onClick={() => handleSelect(cat.id)}
                className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  isActive
                    ? 'bg-accent-soft font-semibold text-accent-text ring-1 ring-accent/40'
                    : 'font-medium text-ink-muted hover:bg-surface-alt hover:text-ink'
                }`}
              >
                <span className="truncate">{cat.label}</span>
                <span className="flex shrink-0 items-center gap-2">
                  {liveCount > 0 && (
                    <span
                      title={`${liveCount} active viewer${liveCount === 1 ? '' : 's'}`}
                      className="font-mono-tabular text-[11px] font-semibold text-accent"
                    >
                      [{liveCount}]
                    </span>
                  )}
                  {cat.count && (
                    <span
                      className={`font-mono-tabular text-xs ${
                        isActive ? 'text-accent' : 'text-ink-subtle'
                      }`}
                    >
                      {cat.count}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-line-soft pt-4 text-xs text-ink-subtle">
        <p className="font-medium text-ink-muted">{MOD_INFO.name}</p>
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onOpenStats?.();
          }}
          className="mt-1 block py-1 text-left text-ink-subtle transition-colors hover:text-ink-muted focus:outline-none"
        >
          {MOD_INFO.game} Mod · v{MOD_INFO.version}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-line-soft bg-surface lg:block">
        <div className="sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto">
          {navContent}
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Category navigation"
        >
          <div
            className="fixed inset-0 bg-black/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-line bg-surface">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
