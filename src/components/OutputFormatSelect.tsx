import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import type { TranslationSchema } from '../i18n';
import type { OutputFormat } from '../types/converter';
import { FORMAT_META, MORE_FORMATS, PRIMARY_FORMATS } from '../utils/imageGeometry';

interface OutputFormatSelectProps {
  id?: string;
  value: OutputFormat;
  disabled?: boolean;
  compact?: boolean;
  t: TranslationSchema;
  onChange: (format: OutputFormat) => void;
}

export function OutputFormatSelect({
  id,
  value,
  disabled = false,
  compact = false,
  t,
  onChange,
}: OutputFormatSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const isMoreSelected = (MORE_FORMATS as string[]).includes(value);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsMoreOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        setIsMoreOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (format: OutputFormat) => {
    onChange(format);
    setIsOpen(false);
    setIsMoreOpen(false);
  };

  const renderFormatLabel = (fmt: OutputFormat) => {
    const meta = FORMAT_META[fmt];
    return `${meta.label} (.${meta.extension})`;
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen((prev) => {
            const next = !prev;
            if (next && isMoreSelected) {
              setIsMoreOpen(true);
            } else if (!next) {
              setIsMoreOpen(false);
            }
            return next;
          });
        }}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-purple-200/90 bg-white px-3 text-start font-medium text-slate-900 transition-colors hover:border-purple-400 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-purple-500/30 dark:bg-[#0e0b22] dark:text-slate-100 dark:hover:border-purple-400/60 ${
          compact ? 'min-h-[34px] py-1 text-xs' : 'mt-1 min-h-[38px] py-1.5 text-sm'
        }`}
      >
        <span className="truncate">{renderFormatLabel(value)}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-purple-600 transition-transform duration-150 dark:text-purple-300 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={t.settings.outputFormatLabel}
          className="absolute start-0 z-50 mt-1.5 w-full min-w-[190px] rounded-2xl border border-purple-300/80 bg-white/95 p-1.5 shadow-xl backdrop-blur-md dark:border-purple-500/35 dark:bg-[#161233]/95"
        >
          {/* Primary visible formats */}
          <div className="space-y-0.5">
            {PRIMARY_FORMATS.map((fmt) => {
              const active = value === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setIsMoreOpen(false)}
                  onClick={() => handleSelect(fmt)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-medium transition-colors ${
                    active
                      ? 'bg-purple-500/15 text-purple-800 dark:bg-purple-500/25 dark:text-purple-100'
                      : 'text-slate-700 hover:bg-purple-50 dark:text-slate-200 dark:hover:bg-purple-500/15'
                  }`}
                >
                  <span>{renderFormatLabel(fmt)}</span>
                  {active && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-purple-600 dark:text-pink-300"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Divider + More trigger */}
          <div className="my-1 border-t border-purple-200/70 dark:border-purple-500/20" />

          <div
            className="relative"
            onMouseEnter={() => setIsMoreOpen(true)}
          >
            <button
              type="button"
              aria-expanded={isMoreOpen}
              onClick={() => setIsMoreOpen((prev) => !prev)}
              className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-medium transition-colors ${
                isMoreOpen || isMoreSelected
                  ? 'bg-purple-500/10 text-purple-800 dark:bg-purple-500/20 dark:text-purple-100'
                  : 'text-slate-700 hover:bg-purple-50 dark:text-slate-200 dark:hover:bg-purple-500/15'
              }`}
            >
              <span>{t.settings.moreFormats}</span>
              <span className="flex items-center gap-1">
                {isMoreSelected && (
                  <span className="text-[10px] font-semibold uppercase text-purple-600 dark:text-pink-300">
                    {FORMAT_META[value].label}
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform sm:hidden ${
                    isMoreOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
                <ChevronRight
                  className="hidden h-3.5 w-3.5 shrink-0 sm:block rtl:rotate-180"
                  aria-hidden="true"
                />
              </span>
            </button>

            {/* Submenu: inline accordion on mobile (<sm), floating side menu inward (sm:) */}
            {isMoreOpen && (
              <div className="mt-1 space-y-0.5 rounded-xl border border-purple-200/70 bg-purple-50/50 p-1 sm:absolute sm:end-full sm:top-0 sm:z-50 sm:me-1.5 sm:mt-0 sm:w-44 sm:border-purple-300/80 sm:bg-white/95 sm:p-1.5 sm:shadow-xl sm:backdrop-blur-md dark:border-purple-500/25 dark:bg-[#100d26] sm:dark:border-purple-500/35 sm:dark:bg-[#161233]/95">
                {MORE_FORMATS.map((fmt) => {
                  const active = value === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => handleSelect(fmt)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs font-medium transition-colors ${
                        active
                          ? 'bg-purple-500/15 text-purple-800 dark:bg-purple-500/25 dark:text-purple-100'
                          : 'text-slate-700 hover:bg-purple-50 dark:text-slate-200 dark:hover:bg-purple-500/15'
                      }`}
                    >
                      <span>{renderFormatLabel(fmt)}</span>
                      {active && (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-purple-600 dark:text-pink-300"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
