import type { LanguageCode } from '../i18n';

interface CountryFlagIconProps {
  code: LanguageCode;
  className?: string;
}

export function CountryFlagIcon({ code, className = 'h-3.5 w-5' }: CountryFlagIconProps) {
  const baseClass = `${className} shrink-0 rounded-[3px] shadow-2xs ring-1 ring-black/10 dark:ring-white/15`;

  switch (code) {
    case 'en':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="24" height="18" fill="#012169" />
          <path d="M0 0L24 18M24 0L0 18" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M0 0L24 18M24 0L0 18" stroke="#C8102E" strokeWidth="1.8" />
          <path d="M12 0V18M0 9H24" stroke="#FFFFFF" strokeWidth="5" />
          <path d="M12 0V18M0 9H24" stroke="#C8102E" strokeWidth="3" />
        </svg>
      );

    case 'ru':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="24" height="6" y="0" fill="#FFFFFF" />
          <rect width="24" height="6" y="6" fill="#0039A6" />
          <rect width="24" height="6" y="12" fill="#D52B1E" />
        </svg>
      );

    case 'uk':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="24" height="9" y="0" fill="#0057B7" />
          <rect width="24" height="9" y="9" fill="#FFD700" />
        </svg>
      );

    case 'pl':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="24" height="9" y="0" fill="#FFFFFF" />
          <rect width="24" height="9" y="9" fill="#DC143C" />
        </svg>
      );

    case 'bn':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="24" height="18" fill="#006A4E" />
          <circle cx="10.8" cy="9" r="5" fill="#F42A41" />
        </svg>
      );

    case 'de':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="24" height="6" y="0" fill="#111111" />
          <rect width="24" height="6" y="6" fill="#DD0000" />
          <rect width="24" height="6" y="12" fill="#FFCE00" />
        </svg>
      );

    case 'fr':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="8" height="18" x="0" fill="#0055A4" />
          <rect width="8" height="18" x="8" fill="#FFFFFF" />
          <rect width="8" height="18" x="16" fill="#EF4135" />
        </svg>
      );

    case 'es':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="24" height="4.5" y="0" fill="#AA151B" />
          <rect width="24" height="9" y="4.5" fill="#F1BF00" />
          <rect width="24" height="4.5" y="13.5" fill="#AA151B" />
          <rect x="5" y="6.8" width="2.6" height="4.4" rx="0.6" fill="#AA151B" />
        </svg>
      );

    case 'it':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="8" height="18" x="0" fill="#009246" />
          <rect width="8" height="18" x="8" fill="#FFFFFF" />
          <rect width="8" height="18" x="16" fill="#CE2B37" />
        </svg>
      );

    case 'pt':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="9.5" height="18" x="0" fill="#006600" />
          <rect width="14.5" height="18" x="9.5" fill="#FF0000" />
          <circle cx="9.5" cy="9" r="3.4" fill="#FFCC00" />
          <circle cx="9.5" cy="9" r="2.1" fill="#FF0000" />
        </svg>
      );

    case 'hi':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="24" height="6" y="0" fill="#FF9933" />
          <rect width="24" height="6" y="6" fill="#FFFFFF" />
          <rect width="24" height="6" y="12" fill="#138808" />
          <circle cx="12" cy="9" r="2.1" fill="none" stroke="#000080" strokeWidth="0.9" />
          <circle cx="12" cy="9" r="0.6" fill="#000080" />
        </svg>
      );

    case 'tr':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="24" height="18" fill="#E30A17" />
          <circle cx="9.8" cy="9" r="4.2" fill="#FFFFFF" />
          <circle cx="11" cy="9" r="3.35" fill="#E30A17" />
          <polygon
            points="15.2,9 16.7,9.5 15.8,8.2 15.8,9.8 16.7,8.5"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'ar':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="24" height="18" fill="#006C35" />
          <rect x="6" y="6.2" width="12" height="2.4" rx="1" fill="#FFFFFF" />
          <rect x="7" y="11" width="10" height="1.4" rx="0.7" fill="#FFFFFF" />
        </svg>
      );

    case 'zh':
      return (
        <svg viewBox="0 0 24 18" className={baseClass} aria-hidden="true">
          <rect width="24" height="18" fill="#DE2910" />
          <polygon points="5.2,2.8 5.9,4.9 8.1,4.9 6.3,6.2 7,8.3 5.2,7 3.4,8.3 4.1,6.2 2.3,4.9 4.5,4.9" fill="#FFDE00" />
          <circle cx="9.6" cy="2.9" r="0.7" fill="#FFDE00" />
          <circle cx="10.8" cy="4.6" r="0.7" fill="#FFDE00" />
          <circle cx="10.8" cy="6.8" r="0.7" fill="#FFDE00" />
          <circle cx="9.6" cy="8.5" r="0.7" fill="#FFDE00" />
        </svg>
      );
  }
}
