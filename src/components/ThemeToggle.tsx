import { Check, ChevronDown, Feather, Flame, Shield, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTheme, WIKI_THEMES, WikiTheme } from '../context/ThemeContext';

function ThemeIcon({ theme }: { theme: WikiTheme }) {
  switch (theme) {
    case 'slytherin':
      return <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent" />;
    case 'ravenclaw':
      return <Feather className="h-3.5 w-3.5 shrink-0 text-accent" />;
    case 'hufflepuff':
      return <Shield className="h-3.5 w-3.5 shrink-0 text-accent" />;
    case 'gryffindor':
    default:
      return <Flame className="h-3.5 w-3.5 shrink-0 text-accent" />;
  }
}

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeMeta = WIKI_THEMES.find((t) => t.id === theme) ?? WIKI_THEMES[0];

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`House theme: ${activeMeta.label}. Open house theme switcher`}
        title={`House Theme: ${activeMeta.label}`}
        className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1.5 text-xs font-medium text-ink whitespace-nowrap transition-colors duration-150 hover:border-accent/60 hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-[40px] sm:gap-2 sm:px-3 sm:py-2"
      >
        <span
          aria-hidden="true"
          className="hidden h-3.5 w-3.5 shrink-0 overflow-hidden rounded-xs border border-line sm:inline-flex"
        >
          <span className="h-full w-1/2" style={{ backgroundColor: activeMeta.swatchBg }} />
          <span className="h-full w-1/2" style={{ backgroundColor: activeMeta.swatchAccent }} />
        </span>
        <ThemeIcon theme={theme} />
        <span className="hidden md:inline">{activeMeta.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Choose Hogwarts house theme"
          className="absolute right-0 z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-surface shadow-xl"
        >
          <div className="p-1.5">
            {WIKI_THEMES.map((item) => {
              const isSelected = item.id === theme;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setTheme(item.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent ${
                    isSelected
                      ? 'bg-accent-soft text-accent-text'
                      : 'text-ink hover:bg-surface-alt'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-4 w-4 shrink-0 overflow-hidden rounded-xs border border-line"
                    >
                      <span className="h-full w-1/2" style={{ backgroundColor: item.swatchBg }} />
                      <span
                        className="h-full w-1/2"
                        style={{ backgroundColor: item.swatchAccent }}
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{item.label}</p>
                      <p className="truncate text-[11px] text-ink-subtle">{item.description}</p>
                    </div>
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-accent" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
