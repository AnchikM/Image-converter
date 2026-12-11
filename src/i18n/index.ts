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

export type LanguageCode =
  | 'en'
  | 'ru'
  | 'uk'
  | 'pl'
  | 'bn'
  | 'de'
  | 'fr'
  | 'es'
  | 'it'
  | 'pt'
  | 'hi'
  | 'tr'
  | 'ar'
  | 'zh';

export type TranslationSchema = typeof en;

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', dir: 'ltr' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', dir: 'ltr' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', dir: 'ltr' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', dir: 'ltr' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', dir: 'ltr' },
  { code: 'fr', name: 'French', nativeName: 'Français', dir: 'ltr' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', dir: 'ltr' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', dir: 'ltr' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', dir: 'ltr' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', dir: 'ltr' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
  { code: 'zh', name: 'Chinese (Simplified)', nativeName: '简体中文', dir: 'ltr' },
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

export function isLanguageCode(value: string | null): value is LanguageCode {
  return value !== null && value in TRANSLATIONS;
}

export function getLanguageDirection(code: LanguageCode): 'ltr' | 'rtl' {
  return SUPPORTED_LANGUAGES.find((lang) => lang.code === code)?.dir ?? 'ltr';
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
