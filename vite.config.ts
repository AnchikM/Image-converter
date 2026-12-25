import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {
  SUPPORTED_LANG_CODES,
  buildNotFoundHtml,
  buildSitemapXml,
  getLanguageFromPathname,
  localizeHtmlDocument,
  type LocalizedSeoPayload,
  type SupportedLangCode,
} from './src/utils/seoConfig.ts';

function readLocalePayload(rootDir: string, code: SupportedLangCode): LocalizedSeoPayload {
  const filePath = path.resolve(rootDir, 'src/locales', `${code}.json`);
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as LocalizedSeoPayload;
  return {
    seo: parsed.seo,
    hero: parsed.hero,
    privacy: parsed.privacy,
  };
}

function isStaticOrInternalPath(pathname: string): boolean {
  if (
    pathname.startsWith('/@') ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/node_modules/') ||
    pathname.startsWith('/assets/')
  ) {
    return true;
  }
  // Any request with a file extension (e.g. .js, .css, .png, .xml, .txt, .html)
  return /\.[a-z0-9]+$/i.test(pathname);
}

function multilingualSeoPlugin(): Plugin {
  const rootDir = import.meta.dirname;

  return {
    name: 'anchikm-multilingual-seo',

    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) {
          return next();
        }
        const pathname = req.url.split('?')[0] ?? '/';
        if (isStaticOrInternalPath(pathname)) {
          return next();
        }
        const lang = getLanguageFromPathname(pathname);
        if (!lang || lang === 'en') {
          return next();
        }

        try {
          const rawTemplate = fs.readFileSync(path.resolve(rootDir, 'index.html'), 'utf8');
          const transformed = await server.transformIndexHtml(req.url, rawTemplate);
          const localized = localizeHtmlDocument(
            transformed,
            lang,
            readLocalePayload(rootDir, lang)
          );
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(req.method === 'HEAD' ? undefined : localized);
        } catch (err) {
          next(err as Error);
        }
      });
    },

    configurePreviewServer(server) {
      const distDir = path.resolve(rootDir, 'dist');
      server.middlewares.use((req, res, next) => {
        if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) {
          return next();
        }
        const pathname = req.url.split('?')[0] ?? '/';
        if (pathname === '/' || isStaticOrInternalPath(pathname)) {
          return next();
        }

        const lang = getLanguageFromPathname(pathname);
        if (lang) {
          const htmlFile =
            lang === 'en'
              ? path.resolve(distDir, 'index.html')
              : path.resolve(distDir, lang, 'index.html');
          if (fs.existsSync(htmlFile)) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(req.method === 'HEAD' ? undefined : fs.readFileSync(htmlFile, 'utf8'));
            return;
          }
        }

        const notFoundFile = path.resolve(distDir, '404.html');
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('X-Robots-Tag', 'noindex');
        res.end(
          req.method === 'HEAD'
            ? undefined
            : fs.existsSync(notFoundFile)
              ? fs.readFileSync(notFoundFile, 'utf8')
              : buildNotFoundHtml()
        );
      });
    },

    closeBundle(error?: Error): void {
      if (error) {
        return;
      }
      const distDir = path.resolve(rootDir, 'dist');
      const indexFile = path.resolve(distDir, 'index.html');
      if (!fs.existsSync(indexFile)) {
        return;
      }

      const templateHtml = fs.readFileSync(indexFile, 'utf8');

      // Generate prerendered English root (ensuring JSON-LD / hreflang consistency)
      fs.writeFileSync(
        indexFile,
        localizeHtmlDocument(templateHtml, 'en', readLocalePayload(rootDir, 'en')),
        'utf8'
      );

      // Generate prerendered localized HTML for every non-English supported language
      for (const code of SUPPORTED_LANG_CODES) {
        if (code === 'en') continue;
        const langDir = path.resolve(distDir, code);
        fs.mkdirSync(langDir, {recursive: true});
        const localizedHtml = localizeHtmlDocument(
          templateHtml,
          code,
          readLocalePayload(rootDir, code)
        );
        fs.writeFileSync(path.resolve(langDir, 'index.html'), localizedHtml, 'utf8');
      }

      // Regenerate sitemap.xml from the shared supported language configuration
      fs.writeFileSync(path.resolve(distDir, 'sitemap.xml'), buildSitemapXml(), 'utf8');

      // Emit a non-indexable 404 page for hosts that serve 404.html on unknown routes
      fs.writeFileSync(path.resolve(distDir, '404.html'), buildNotFoundHtml(), 'utf8');
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      multilingualSeoPlugin(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react-vendor',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              },
              {
                name: 'icons-vendor',
                test: /node_modules[\\/]lucide-react[\\/]/,
              },
            ],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
