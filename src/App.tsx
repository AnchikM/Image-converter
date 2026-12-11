import { useCallback, useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Header } from './components/Header';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import { PromoBanner } from './components/PromoBanner';
import { ResultsSection } from './components/ResultsSection';
import { SettingsPanel } from './components/SettingsPanel';
import { UploadSection } from './components/UploadSection';
import {
  TRANSLATIONS,
  formatTranslation,
  getLanguageDirection,
  isLanguageCode,
  type LanguageCode,
} from './i18n';
import type {
  BatchProgress,
  ConversionSettings,
  ConvertedImageItem,
  UploadedImageItem,
} from './types/converter';
import { trackAnalyticsEvent } from './utils/analytics';
import {
  createZipFromConvertedImages,
  inspectUploadedFile,
  processImageBatch,
  revokeConvertedItemUrls,
  revokeUploadedItemUrls,
  triggerBlobDownload,
} from './utils/imageProcessor';

const DEFAULT_SETTINGS: ConversionSettings = {
  widthInput: '333',
  heightInput: '500',
  resizeMode: 'fit',
  outputFormat: 'webp',
  quality: 100,
};

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'dark';
  try {
    const stored = window.localStorage.getItem('anchikm-theme');
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // Ignore storage errors
  }
  return 'dark';
}

function getInitialLanguage(): LanguageCode {
  if (typeof window === 'undefined') return 'en';
  try {
    const queryLang = new URLSearchParams(window.location.search).get('lang');
    if (isLanguageCode(queryLang)) return queryLang;
    const stored = window.localStorage.getItem('anchikm-lang');
    if (isLanguageCode(stored)) return stored;
  } catch {
    // Ignore URL/storage errors
  }
  return 'en';
}

function updateMetaContent(selector: string, content: string): void {
  const el = document.querySelector<HTMLMetaElement>(selector);
  if (el) {
    el.setAttribute('content', content);
  }
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [language, setLanguage] = useState<LanguageCode>(getInitialLanguage);
  const [uploadedImages, setUploadedImages] = useState<UploadedImageItem[]>([]);
  const [convertedImages, setConvertedImages] = useState<ConvertedImageItem[]>([]);
  const [settings, setSettings] = useState<ConversionSettings>(DEFAULT_SETTINGS);
  const [isInspecting, setIsInspecting] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [uploadWarnings, setUploadWarnings] = useState<string[]>([]);
  const [previewItem, setPreviewItem] = useState<ConvertedImageItem | null>(null);
  const [progress, setProgress] = useState<BatchProgress>({
    isProcessing: false,
    processed: 0,
    total: 0,
    currentFileName: '',
  });

  const t = TRANSLATIONS[language];
  const direction = getLanguageDirection(language);

  const uploadedRef = useRef<UploadedImageItem[]>([]);
  const convertedRef = useRef<ConvertedImageItem[]>([]);
  uploadedRef.current = uploadedImages;
  convertedRef.current = convertedImages;

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('anchikm-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.dir = direction;

    try {
      window.localStorage.setItem('anchikm-lang', language);
    } catch {
      // Ignore storage errors
    }

    // Sync localized SEO metadata
    const seo = TRANSLATIONS[language].seo;
    document.title = seo.title;
    updateMetaContent('meta[name="description"]', seo.description);
    updateMetaContent('meta[property="og:title"]', seo.title);
    updateMetaContent('meta[property="og:description"]', seo.description);
    updateMetaContent('meta[name="twitter:title"]', seo.title);
    updateMetaContent('meta[name="twitter:description"]', seo.description);

    // Sync canonical and ?lang query URL cleanly without creating phantom paths
    const url = new URL(window.location.href);
    if (language === 'en' && !url.searchParams.has('lang')) {
      // Keep clean root URL for default English when no ?lang is set
    } else {
      url.searchParams.set('lang', language);
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }

    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) {
      canonical.href = `${window.location.origin}${window.location.pathname}${
        language === 'en' ? '' : `?lang=${language}`
      }`;
    }
  }, [language, direction]);

  useEffect(() => {
    return () => {
      revokeUploadedItemUrls(uploadedRef.current);
      revokeConvertedItemUrls(convertedRef.current);
    };
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleChangeLanguage = useCallback((nextLang: LanguageCode) => {
    setLanguage(nextLang);
    const url = new URL(window.location.href);
    if (nextLang === 'en') {
      url.searchParams.delete('lang');
    } else {
      url.searchParams.set('lang', nextLang);
    }
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const handleChangeSettings = useCallback(
    (nextSettings: ConversionSettings) => {
      if (nextSettings.outputFormat !== settings.outputFormat) {
        trackAnalyticsEvent('format_selected', {
          output_format: nextSettings.outputFormat,
        });
      }
      setSettings(nextSettings);
    },
    [settings.outputFormat]
  );

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      setIsInspecting(true);
      const warnings: string[] = [];
      const newItems: UploadedImageItem[] = [];

      for (const file of files) {
        const looksLikeImage =
          file.type.startsWith('image/') ||
          /\.(jpe?g|png|webp|gif|bmp|avif|svg|tiff?)$/i.test(file.name);

        if (!looksLikeImage) {
          warnings.push(
            formatTranslation(TRANSLATIONS[language].upload.warningUnsupported, {
              name: file.name,
            })
          );
          continue;
        }

        try {
          const inspected = await inspectUploadedFile(file);
          newItems.push(inspected);
        } catch {
          warnings.push(
            formatTranslation(TRANSLATIONS[language].upload.warningDecode, {
              name: file.name,
            })
          );
        }
      }

      if (newItems.length > 0) {
        setUploadedImages((prev) => [...prev, ...newItems]);
        trackAnalyticsEvent('images_uploaded', {
          image_count: newItems.length,
        });
      }
      if (warnings.length > 0) {
        setUploadWarnings((prev) => [...prev, ...warnings]);
      }
      setIsInspecting(false);
    },
    [language]
  );

  const handleRemoveImage = useCallback((id: string) => {
    setUploadedImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        revokeUploadedItemUrls([target]);
      }
      return prev.filter((item) => item.id !== id);
    });
  }, []);

  const handleDeleteResult = useCallback((id: string) => {
    setConvertedImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        revokeConvertedItemUrls([target]);
      }
      return prev.filter((item) => item.id !== id);
    });
    setPreviewItem((prev) => (prev?.id === id ? null : prev));
  }, []);

  const handleClearUploaded = useCallback(() => {
    revokeUploadedItemUrls(uploadedRef.current);
    setUploadedImages([]);
    setUploadWarnings([]);
  }, []);

  const handleClearConverted = useCallback(() => {
    revokeConvertedItemUrls(convertedRef.current);
    setConvertedImages([]);
    setPreviewItem(null);
  }, []);

  const handleConvert = useCallback(async () => {
    if (uploadedRef.current.length === 0 || progress.isProcessing) return;

    revokeConvertedItemUrls(convertedRef.current);
    setConvertedImages([]);
    setPreviewItem(null);

    const snapshot = [...uploadedRef.current];
    trackAnalyticsEvent('conversion_started', {
      image_count: snapshot.length,
      output_format: settings.outputFormat,
      resize_mode: settings.resizeMode,
    });

    setProgress({
      isProcessing: true,
      processed: 0,
      total: snapshot.length,
      currentFileName: snapshot[0]?.name ?? '',
    });

    try {
      const results = await processImageBatch(
        snapshot,
        settings,
        (processed, total, currentFileName) => {
          setProgress({
            isProcessing: true,
            processed,
            total,
            currentFileName,
          });
        }
      );
      setConvertedImages(results);

      const successCount = results.filter((r) => r.status === 'success').length;
      const errorCount = results.length - successCount;
      if (successCount > 0) {
        trackAnalyticsEvent('conversion_completed', {
          success_count: successCount,
          error_count: errorCount,
          output_format: settings.outputFormat,
        });
      }
    } finally {
      setProgress({
        isProcessing: false,
        processed: 0,
        total: 0,
        currentFileName: '',
      });
    }
  }, [progress.isProcessing, settings]);

  const handleDownloadSingle = useCallback((item: ConvertedImageItem) => {
    if (item.status !== 'success') return;
    triggerBlobDownload(item.blob, item.outputName);
    trackAnalyticsEvent('image_downloaded', {
      output_format: item.outputFormat,
    });
  }, []);

  const handleDownloadAllZip = useCallback(async () => {
    const successfulCount = convertedRef.current.filter((item) => item.status === 'success').length;
    if (isZipping || successfulCount === 0) return;
    setIsZipping(true);
    try {
      const zipBlob = await createZipFromConvertedImages(convertedRef.current);
      triggerBlobDownload(zipBlob, 'anchikm-converted-images.zip');
      trackAnalyticsEvent('zip_downloaded', {
        image_count: successfulCount,
      });
    } finally {
      setIsZipping(false);
    }
  }, [isZipping]);

  const handleSmartReaderBannerClick = useCallback(() => {
    trackAnalyticsEvent('smart_reader_banner_click', {
      destination: 'anchikm-smart-reader',
    });
  }, []);

  return (
    <div
      id="top"
      className="anchikm-page-bg flex min-h-screen flex-col text-slate-900 dark:text-slate-100"
    >
      <Header
        theme={theme}
        language={language}
        t={t}
        onToggleTheme={handleToggleTheme}
        onChangeLanguage={handleChangeLanguage}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-2 pb-6 sm:px-6 lg:px-8">
        {/* Centered Brand Hero */}
        <div className="mx-auto mb-5 max-w-2xl text-center">
          <h1 className="anchikm-title-gradient text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            AnchikM Image Converter
          </h1>
          <p className="mt-1.5 text-sm font-medium text-purple-800 dark:text-purple-200/90">
            {t.hero.tagline}
          </p>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm dark:text-purple-200/70">
            {t.hero.description}
          </p>
        </div>

        {/* Main Workspace: Upload & Settings side by side on wide screens */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-7">
            <UploadSection
              images={uploadedImages}
              isInspecting={isInspecting}
              isProcessing={progress.isProcessing}
              uploadWarnings={uploadWarnings}
              t={t}
              onFilesSelected={handleFilesSelected}
              onRemoveImage={handleRemoveImage}
              onClearAll={handleClearUploaded}
              onDismissWarnings={() => setUploadWarnings([])}
            />
          </div>

          <div className="lg:col-span-5">
            <SettingsPanel
              settings={settings}
              imageCount={uploadedImages.length}
              hasResults={convertedImages.length > 0}
              progress={progress}
              t={t}
              onChangeSettings={handleChangeSettings}
              onConvert={handleConvert}
            />
          </div>
        </div>

        {/* Converted Images (only visible when results exist) */}
        {convertedImages.length > 0 && (
          <div className="mt-5">
            <ResultsSection
              results={convertedImages}
              isProcessing={progress.isProcessing}
              isZipping={isZipping}
              t={t}
              onDownloadSingle={handleDownloadSingle}
              onDownloadAllZip={handleDownloadAllZip}
              onDeleteResult={handleDeleteResult}
              onClearAll={handleClearConverted}
              onPreview={setPreviewItem}
            />
          </div>
        )}

        {/* Compact Privacy First Block */}
        <aside
          aria-label={t.privacy.title}
          className="mt-6 flex items-start gap-3 rounded-2xl border border-purple-200/80 bg-white/75 px-4 py-3.5 backdrop-blur-sm sm:items-center dark:border-purple-500/20 dark:bg-[#14102b]/70"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-purple-300/70 bg-purple-50 text-purple-600 dark:border-purple-400/30 dark:bg-purple-500/15 dark:text-purple-300">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {t.privacy.title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-purple-200/70">
              {t.privacy.description}
            </p>
          </div>
        </aside>

        {/* Other AnchikM Projects Promo Banner */}
        <PromoBanner t={t} onBannerClick={handleSmartReaderBannerClick} />
      </main>

      <footer className="border-t border-purple-200/60 py-4 dark:border-purple-500/15">
        <div className="mx-auto flex max-w-6xl items-center justify-center px-4 text-center text-xs text-slate-600 sm:px-6 lg:px-8 dark:text-slate-400">
          <p>
            {t.footer.createdBy}{' '}
            <a
              href="https://www.anchik.net"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-pink-700 transition-colors hover:text-pink-800 hover:underline underline-offset-4 dark:text-pink-400 dark:hover:text-pink-300"
            >
              AnchikM
            </a>{' '}
            {t.footer.rights}
          </p>
        </div>
      </footer>

      <ImagePreviewModal
        item={previewItem}
        t={t}
        onClose={() => setPreviewItem(null)}
        onDownload={handleDownloadSingle}
      />
    </div>
  );
}
