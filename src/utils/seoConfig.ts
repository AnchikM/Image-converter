export type SupportedLangCode =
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

export interface LocalizedSeoPayload {
  seo: {
    title: string;
    description: string;
  };
  hero: {
    tagline: string;
    description: string;
  };
  privacy: {
    title: string;
    description: string;
  };
}

export const OFFICIAL_SITE_ORIGIN = 'https://image-converter.anchik.net';
export const OFFICIAL_SITE_URL = `${OFFICIAL_SITE_ORIGIN}/`;
export const BRAND_SITE_URL = 'https://anchik.net/';
export const BRAND_PERSON_ID = 'https://anchik.net/#person';
export const OG_IMAGE_URL = `${OFFICIAL_SITE_ORIGIN}/og-image.jpg?v=3`;
export const OG_IMAGE_JSONLD_URL = `${OFFICIAL_SITE_ORIGIN}/og-image.jpg`;

export const SUPPORTED_LANG_CODES: readonly SupportedLangCode[] = [
  'en',
  'ru',
  'uk',
  'pl',
  'bn',
  'de',
  'fr',
  'es',
  'it',
  'pt',
  'hi',
  'tr',
  'ar',
  'zh',
] as const;

export const LANG_DIR_MAP: Record<SupportedLangCode, 'ltr' | 'rtl'> = {
  en: 'ltr',
  ru: 'ltr',
  uk: 'ltr',
  pl: 'ltr',
  bn: 'ltr',
  de: 'ltr',
  fr: 'ltr',
  es: 'ltr',
  it: 'ltr',
  pt: 'ltr',
  hi: 'ltr',
  tr: 'ltr',
  ar: 'rtl',
  zh: 'ltr',
};

export const OG_LOCALE_MAP: Record<SupportedLangCode, string> = {
  en: 'en_US',
  ru: 'ru_RU',
  uk: 'uk_UA',
  pl: 'pl_PL',
  bn: 'bn_BD',
  de: 'de_DE',
  fr: 'fr_FR',
  es: 'es_ES',
  it: 'it_IT',
  pt: 'pt_BR',
  hi: 'hi_IN',
  tr: 'tr_TR',
  ar: 'ar_AR',
  zh: 'zh_CN',
};

const SUPPORTED_LANG_SET = new Set<string>(SUPPORTED_LANG_CODES);

export function isSupportedLangCode(value: string | null | undefined): value is SupportedLangCode {
  return typeof value === 'string' && SUPPORTED_LANG_SET.has(value);
}

export function getLanguagePath(code: SupportedLangCode): string {
  return code === 'en' ? '/' : `/${code}/`;
}

export function getCanonicalUrlForLanguage(code: SupportedLangCode): string {
  return code === 'en' ? OFFICIAL_SITE_URL : `${OFFICIAL_SITE_ORIGIN}/${code}/`;
}

/**
 * Extracts a language code strictly from a single-segment path such as `/ru/` or `/ru`.
 * Returns `null` for `/`, unsupported languages, or multi-segment routes.
 */
export function getLanguageFromPathname(pathname: string): SupportedLangCode | null {
  const match = pathname.match(/^\/([a-z]{2})\/?$/i);
  if (!match) return null;
  const candidate = match[1].toLowerCase();
  if (candidate === 'en') return 'en';
  return isSupportedLangCode(candidate) ? candidate : null;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildJsonLdObject(
  language: SupportedLangCode,
  description: string
): Record<string, unknown> {
  const canonicalUrl = getCanonicalUrlForLanguage(language);
  const allLangs = [...SUPPORTED_LANG_CODES];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': BRAND_PERSON_ID,
        name: 'AnchikM',
        url: BRAND_SITE_URL,
      },
      {
        '@type': 'WebSite',
        '@id': `${OFFICIAL_SITE_URL}#website`,
        url: OFFICIAL_SITE_URL,
        name: 'AnchikM Image Converter',
        alternateName: 'AnchikM Batch Image Resizer & Format Converter',
        description,
        inLanguage: allLangs,
        publisher: {
          '@id': BRAND_PERSON_ID,
        },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${OFFICIAL_SITE_URL}#app`,
        name: 'AnchikM Image Converter',
        alternateName: 'AnchikM Batch Image Resizer & Format Converter',
        url: canonicalUrl,
        image: OG_IMAGE_JSONLD_URL,
        screenshot: OG_IMAGE_JSONLD_URL,
        description,
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'All',
        browserRequirements: 'Requires HTML5 Canvas and JavaScript',
        isAccessibleForFree: true,
        inLanguage: language,
        availableLanguage: allLangs,
        featureList: [
          'Batch image resizing and format conversion (WebP, PNG, JPG, GIF, PDF, SVG, AVIF, ICO, BMP, TIFF)',
          'Custom and Original Size presets saved locally',
          'Target file size quality optimization without forced downscaling',
          'Multiple output versions grouped into ZIP folders',
          'Batch rename with prefix, suffix, and sequential numbering',
          'Batch rotate and flip with EXIF orientation handling',
          '100% client-side local browser processing with ZIP archive export',
        ],
        creator: {
          '@id': BRAND_PERSON_ID,
        },
        author: {
          '@id': BRAND_PERSON_ID,
        },
        isPartOf: {
          '@id': `${OFFICIAL_SITE_URL}#website`,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
    ],
  };
}

export function buildHreflangLinksHtml(): string {
  const lines = [
    `    <link rel="alternate" hreflang="x-default" href="${OFFICIAL_SITE_URL}" />`,
    ...SUPPORTED_LANG_CODES.map(
      (code) =>
        `    <link rel="alternate" hreflang="${code}" href="${getCanonicalUrlForLanguage(code)}" />`
    ),
  ];
  return lines.join('\n');
}

export function buildFallbackMainHtml(locale: LocalizedSeoPayload): string {
  return `<main style="max-width:720px;margin:48px auto;padding:0 16px;font-family:sans-serif;">
        <h1>AnchikM Image Converter</h1>
        <p>${escapeHtml(locale.hero.tagline)}</p>
        <p>${escapeHtml(locale.hero.description)}</p>
        <p>${escapeHtml(locale.seo.description)}</p>
        <section>
          <h2>${escapeHtml(locale.privacy.title)}</h2>
          <p>${escapeHtml(locale.privacy.description)}</p>
        </section>
        <p>Created by <a href="${BRAND_SITE_URL}">AnchikM</a>.</p>
      </main>`;
}

/**
 * Produces a complete, crawler-ready localized HTML document from index.html
 * with self-referencing canonical, reciprocal path-based hreflang annotations,
 * localized OG/Twitter metadata, localized JSON-LD, and localized initial #root content.
 */
export function localizeHtmlDocument(
  templateHtml: string,
  language: SupportedLangCode,
  locale: LocalizedSeoPayload
): string {
  const dir = LANG_DIR_MAP[language];
  const canonicalUrl = getCanonicalUrlForLanguage(language);
  const ogLocale = OG_LOCALE_MAP[language];
  const titleEscaped = escapeHtml(locale.seo.title);
  const descEscaped = escapeHtml(locale.seo.description);
  const jsonLdString = JSON.stringify(buildJsonLdObject(language, locale.seo.description), null, 2)
    .split('\n')
    .map((line, index) => (index === 0 ? line : `      ${line}`))
    .join('\n');

  let html = templateHtml;

  html = html.replace(
    /<html\b[^>]*>/i,
    `<html lang="${language}" dir="${dir}">`
  );

  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${titleEscaped}</title>`
  );

  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/i,
    `<meta\n      name="description"\n      content="${descEscaped}"\n    />`
  );

  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/i,
    `<link\n      rel="canonical"\n      href="${canonicalUrl}"\n    />`
  );

  html = html.replace(
    /(?:\s*<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/>)+/i,
    `\n${buildHreflangLinksHtml()}`
  );

  html = html.replace(
    /<meta\s+property="og:locale"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:locale" content="${ogLocale}" />`
  );

  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:title" content="${titleEscaped}" />`
  );

  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/i,
    `<meta\n      property="og:description"\n      content="${descEscaped}"\n    />`
  );

  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/i,
    `<meta\n      property="og:url"\n      content="${canonicalUrl}"\n    />`
  );

  html = html.replace(
    /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/>/i,
    `<meta name="twitter:url" content="${canonicalUrl}" />`
  );

  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/i,
    `<meta name="twitter:title" content="${titleEscaped}" />`
  );

  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/i,
    `<meta\n      name="twitter:description"\n      content="${descEscaped}"\n    />`
  );

  html = html.replace(
    /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
    `<script type="application/ld+json">\n      ${jsonLdString}\n    </script>`
  );

  html = html.replace(
    /<div\s+id="root">[\s\S]*?<\/main>\s*<\/div>/i,
    `<div id="root">\n      ${buildFallbackMainHtml(locale)}\n    </div>`
  );

  return html;
}

export function buildSitemapXml(lastmod = '2026-12-25'): string {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ];

  for (const lang of SUPPORTED_LANG_CODES) {
    lines.push('  <url>');
    lines.push(`    <loc>${getCanonicalUrlForLanguage(lang)}</loc>`);
    lines.push(`    <lastmod>${lastmod}</lastmod>`);
    lines.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${OFFICIAL_SITE_URL}" />`);
    for (const alt of SUPPORTED_LANG_CODES) {
      lines.push(
        `    <xhtml:link rel="alternate" hreflang="${alt}" href="${getCanonicalUrlForLanguage(alt)}" />`
      );
    }
    lines.push('  </url>');
  }

  lines.push('</urlset>', '');
  return lines.join('\n');
}

export function buildNotFoundHtml(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, follow" />
    <title>Page Not Found – AnchikM Image Converter</title>
    <link rel="icon" type="image/png" sizes="64x64" href="/favicon.png" />
  </head>
  <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#060919;color:#f1f5f9;padding:24px;text-align:center;">
    <main>
      <h1 style="margin:0 0 8px;font-size:1.75rem;">404 — Page Not Found</h1>
      <p style="margin:0 0 20px;color:#cbd5e1;">The requested page does not exist.</p>
      <a href="/" style="color:#7dd3fc;text-decoration:underline;text-underline-offset:4px;">Return to AnchikM Image Converter</a>
    </main>
  </body>
</html>
`;
}
