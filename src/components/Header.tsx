import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Moon, Sun } from 'lucide-react';
import {
  SUPPORTED_LANGUAGES,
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

  const handleSelectLanguage = (code: LanguageCode) => {
    onChangeLanguage(code);
    setIsOpen(false);
  };

  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-end gap-2 px-4 pt-3.5 pb-1 sm:px-6 lg:px-8">
      <div ref={dropdownRef} className="relative">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={t.controls.languageLabel}
          className="inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-purple-300/80 bg-white/90 px-2.5 text-[11px] font-medium leading-none text-slate-800 transition-colors hover:border-purple-400 hover:bg-purple-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-500 whitespace-nowrap shrink-0 dark:border-purple-500/40 dark:bg-[#131029]/90 dark:text-slate-100 dark:hover:border-purple-400/70 dark:hover:bg-purple-500/15"
        >
          <CountryFlagIcon code={currentLang.code} className="h-3 w-4" />
          <span>{currentLang.nativeName}</span>
          <ChevronDown
            className={`h-3 w-3 shrink-0 text-purple-600 transition-transform duration-150 dark:text-purple-300 ${
              isOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {isOpen && (
          <ul
            role="listbox"
            aria-label={t.controls.languageLabel}
            className="absolute end-0 z-50 mt-1.5 max-h-80 w-52 overflow-y-auto rounded-2xl border border-purple-300/80 bg-white/95 p-1.5 shadow-xl backdrop-blur-md dark:border-purple-500/35 dark:bg-[#161233]/95"
          >
            {SUPPORTED_LANGUAGES.map((lang) => {
              const isSelected = lang.code === language;
              return (
                <li key={lang.code} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => handleSelectLanguage(lang.code)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-start text-xs font-medium transition-colors ${
                      isSelected
                        ? 'bg-purple-500/15 text-purple-800 dark:bg-purple-500/25 dark:text-purple-100'
                        : 'text-slate-700 hover:bg-purple-50 dark:text-slate-200 dark:hover:bg-purple-500/15'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <CountryFlagIcon code={lang.code} />
                      <span className="truncate">{lang.nativeName}</span>
                    </span>
                    {isSelected && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-purple-600 dark:text-pink-300"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? t.controls.switchToLightAria : t.controls.switchToDarkAria}
        className="inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-purple-300/80 bg-white/90 px-2.5 text-[11px] font-medium leading-none text-slate-800 transition-colors hover:border-purple-400 hover:bg-purple-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-500 whitespace-nowrap shrink-0 dark:border-purple-500/40 dark:bg-[#131029]/90 dark:text-slate-100 dark:hover:border-purple-400/70 dark:hover:bg-purple-500/15"
      >
        {theme === 'dark' ? (
          <>
            <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>{t.controls.switchToLight}</span>
          </>
        ) : (
          <>
            <Moon className="h-3.5 w-3.5 text-purple-600" aria-hidden="true" />
            <span>{t.controls.switchToDark}</span>
          </>
        )}
      </button>
    </header>
  );
}
