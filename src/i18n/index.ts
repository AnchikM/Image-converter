import ar from '../locales/ar.json';
import bn from '../locales/bn.json';
import de from '../locales/de.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import hi from '../locales/hi.json';
import it from '../locales/it.json';
import pl from '../locales/pl.json';
import pt from '../locales/pt.json';
import ru from '../locales/ru.json';
import tr from '../locales/tr.json';
import uk from '../locales/uk.json';
import zh from '../locales/zh.json';
import {
  LANG_DIR_MAP,
  OG_LOCALE_MAP,
  OFFICIAL_SITE_URL,
  SUPPORTED_LANG_CODES,
  getCanonicalUrlForLanguage,
  getLanguageFromPathname,
  getLanguagePath,
  isSupportedLangCode,
  type SupportedLangCode,
} from '../utils/seoConfig.ts';

export type LanguageCode = SupportedLangCode;

export type TranslationSchema = typeof en;

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', dir: LANG_DIR_MAP.en },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', dir: LANG_DIR_MAP.ru },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', dir: LANG_DIR_MAP.uk },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', dir: LANG_DIR_MAP.pl },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', dir: LANG_DIR_MAP.bn },
  { code: 'de', name: 'German', nativeName: 'Deutsch', dir: LANG_DIR_MAP.de },
  { code: 'fr', name: 'French', nativeName: 'Français', dir: LANG_DIR_MAP.fr },
  { code: 'es', name: 'Spanish', nativeName: 'Español', dir: LANG_DIR_MAP.es },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', dir: LANG_DIR_MAP.it },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', dir: LANG_DIR_MAP.pt },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: LANG_DIR_MAP.hi },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', dir: LANG_DIR_MAP.tr },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: LANG_DIR_MAP.ar },
  { code: 'zh', name: 'Chinese (Simplified)', nativeName: '简体中文', dir: LANG_DIR_MAP.zh },
];

export const TRANSLATIONS: Record<LanguageCode, TranslationSchema> = {
  en,
  ru,
  uk,
  pl,
  bn,
  de,
  fr,
  es,
  it,
  pt,
  hi,
  tr,
  ar,
  zh,
};

export {
  OG_LOCALE_MAP,
  OFFICIAL_SITE_URL,
  SUPPORTED_LANG_CODES,
  getCanonicalUrlForLanguage,
  getLanguageFromPathname,
  getLanguagePath,
};

export function isLanguageCode(value: string | null): value is LanguageCode {
  return isSupportedLangCode(value);
}

export function getLanguageDirection(code: LanguageCode): 'ltr' | 'rtl' {
  return LANG_DIR_MAP[code] ?? 'ltr';
}

export function formatTranslation(
  template: string,
  vars?: Record<string, string | number>
): string {
  if (!vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : ''
  );
}
