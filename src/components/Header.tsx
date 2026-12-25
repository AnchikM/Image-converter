import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Check, ChevronDown, Moon, Sun } from 'lucide-react';
import {
  SUPPORTED_LANGUAGES,
  getLanguagePath,
  type LanguageCode,
  type TranslationSchema,
} from '../i18n';
import { CountryFlagIcon } from './CountryFlagIcon';

interface HeaderProps {
  theme: 'light' | 'dark';
  language: LanguageCode;
  t: TranslationSchema;
  onToggleTheme: () => void;
  onChangeLanguage: (lang: LanguageCode) => void;
}

export function Header({
  theme,
  language,
  t,
  onToggleTheme,
  onChangeLanguage,
}: HeaderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const currentLang =
    SUPPORTED_LANGUAGES.find((item) => item.code === language) ?? SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelectLanguage = (
    event: ReactMouseEvent<HTMLAnchorElement>,
    code: LanguageCode
  ) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    onChangeLanguage(code);
    setIsOpen(false);
  };

  return (
    <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-end gap-2 px-4 pt-4 pb-2 sm:px-6 sm:pt-5 lg:px-8">
      <div ref={dropdownRef} className="relative">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={t.controls.languageLabel}
          className="anchikm-surface anchikm-surface-interactive inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-indigo-300/80 px-2.5 text-[11px] font-medium leading-none text-slate-800 transition-colors hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 whitespace-nowrap shrink-0 dark:border-indigo-300/30 dark:text-slate-100 dark:hover:border-sky-300/60"
        >
          <CountryFlagIcon code={currentLang.code} className="h-3 w-4" />
          <span>{currentLang.nativeName}</span>
          <ChevronDown
            className={`h-3 w-3 shrink-0 text-indigo-600 transition-transform duration-150 dark:text-sky-300 ${
              isOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        <ul
          role="listbox"
          aria-label={t.controls.languageLabel}
          aria-hidden={!isOpen}
          className={`anchikm-surface-solid absolute end-0 z-50 mt-1.5 max-h-80 w-52 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-indigo-300/80 p-1.5 backdrop-blur-md dark:border-indigo-300/30 ${
            isOpen ? 'block' : 'hidden'
          }`}
        >
          {SUPPORTED_LANGUAGES.map((lang) => {
            const isSelected = lang.code === language;
            return (
              <li key={lang.code} role="option" aria-selected={isSelected}>
                <a
                  href={getLanguagePath(lang.code)}
                  hrefLang={lang.code}
                  lang={lang.code}
                  dir={lang.dir}
                  tabIndex={isOpen ? undefined : -1}
                  onClick={(event) => handleSelectLanguage(event, lang.code)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-start text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-gradient-to-r from-violet-500/14 via-indigo-500/12 to-sky-500/16 text-indigo-900 dark:from-violet-500/24 dark:to-sky-500/24 dark:text-sky-100'
                      : 'text-slate-700 hover:bg-indigo-50/75 dark:text-slate-200 dark:hover:bg-indigo-500/15'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <CountryFlagIcon code={lang.code} />
                    <span className="truncate">{lang.nativeName}</span>
                  </span>
                  {isSelected && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-sky-300"
                      aria-hidden="true"
                    />
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      </div>

      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? t.controls.switchToLightAria : t.controls.switchToDarkAria}
        className="anchikm-surface anchikm-surface-interactive inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-indigo-300/80 px-2.5 text-[11px] font-medium leading-none text-slate-800 transition-colors hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 whitespace-nowrap shrink-0 dark:border-indigo-300/30 dark:text-slate-100 dark:hover:border-sky-300/60"
      >
        {theme === 'dark' ? (
          <>
            <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>{t.controls.switchToLight}</span>
          </>
        ) : (
          <>
            <Moon className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
            <span>{t.controls.switchToDark}</span>
          </>
        )}
      </button>
    </header>
  );
}
