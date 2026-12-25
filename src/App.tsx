import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Header } from './components/Header';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import { PromoBanner } from './components/PromoBanner';
import { ResultsSection } from './components/ResultsSection';
import { SettingsPanel } from './components/SettingsPanel';
import { UploadSection } from './components/UploadSection';
import {
  OG_LOCALE_MAP,
  TRANSLATIONS,
  formatTranslation,
  getCanonicalUrlForLanguage,
  getLanguageDirection,
  getLanguageFromPathname,
  getLanguagePath,
  isLanguageCode,
  type LanguageCode,
} from './i18n';
import { buildJsonLdObject } from './utils/seoConfig';
import type {
  BatchProgress,
  ConversionSettings,
  ConvertedImageItem,
  SizingMode,
  UploadedImageItem,
  UserPreset,
} from './types/converter';
import { trackAnalyticsEvent } from './utils/analytics';
import {
  createDefaultSettings,
  getActiveOutputVersions,
  getConversionSignature,
} from './utils/imageGeometry';
import {
  createZipFromConvertedImages,
  inspectUploadedFile,
  partitionConvertedBySourceId,
  processImageBatch,
  revokeConvertedItemUrls,
  revokeUploadedItemUrls,
  triggerBlobDownload,
} from './utils/imageProcessor';
import {
  cloneSettingsSnapshot,
  loadUserPresets,
  saveUserPresets,
  settingsEqual,
} from './utils/presetsStorage';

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

function resolveLanguageFromLocation(location: Location): LanguageCode {
  const pathLang = getLanguageFromPathname(location.pathname);
  if (pathLang) return pathLang;
  const queryLang = new URLSearchParams(location.search).get('lang');
  if (isLanguageCode(queryLang)) return queryLang;
  return 'en';
}

function getInitialLanguage(): LanguageCode {
  if (typeof window === 'undefined') return 'en';
  try {
    return resolveLanguageFromLocation(window.location);
  } catch {
    // Ignore URL errors
  }
  return 'en';
}

function buildLanguageUrl(targetLang: LanguageCode, currentHref: string): string {
  const url = new URL(currentHref);
  url.pathname = getLanguagePath(targetLang);
  url.searchParams.delete('lang');
  return `${url.pathname}${url.search}${url.hash}`;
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
  const [settings, setSettings] = useState<ConversionSettings>(createDefaultSettings);
  const [userPresets, setUserPresets] = useState<UserPreset[]>(loadUserPresets);
  const [activeUserPresetId, setActiveUserPresetId] = useState<string | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [uploadWarnings, setUploadWarnings] = useState<string[]>([]);
  const [previewItem, setPreviewItem] = useState<ConvertedImageItem | null>(null);
  const [lastConvertedSignature, setLastConvertedSignature] = useState<string | null>(null);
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

  const activeUserPreset = activeUserPresetId
    ? userPresets.find((p) => p.id === activeUserPresetId) ?? null
    : null;
  const isPresetModified = Boolean(
    activeUserPreset && !settingsEqual(settings, activeUserPreset.settings)
  );
  const activePresetName =
    activeUserPreset && !isPresetModified ? activeUserPreset.name : null;
  const currentSettingsSignature = getConversionSignature(
    settings,
    userPresets,
    activePresetName
  );
  const hasOutdatedResults = Boolean(
    !progress.isProcessing &&
      convertedImages.length > 0 &&
      lastConvertedSignature !== null &&
      currentSettingsSignature !== lastConvertedSignature
  );

  useEffect(() => {
    window.__anchikmAppMounted?.();
  }, []);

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

    const seo = TRANSLATIONS[language].seo;
    document.title = seo.title;
    updateMetaContent('meta[name="description"]', seo.description);
    updateMetaContent('meta[property="og:title"]', seo.title);
    updateMetaContent('meta[property="og:description"]', seo.description);
    updateMetaContent('meta[name="twitter:title"]', seo.title);
    updateMetaContent('meta[name="twitter:description"]', seo.description);

    const canonicalHref = getCanonicalUrlForLanguage(language);
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) {
      canonical.href = canonicalHref;
    }
    updateMetaContent('meta[property="og:url"]', canonicalHref);
    updateMetaContent('meta[name="twitter:url"]', canonicalHref);
    updateMetaContent('meta[property="og:locale"]', OG_LOCALE_MAP[language]);

    const jsonLdEl = document.querySelector<HTMLScriptElement>('script[type="application/ld+json"]');
    if (jsonLdEl) {
      jsonLdEl.textContent = JSON.stringify(buildJsonLdObject(language, seo.description));
    }

    // Normalize legacy ?lang=<code> or missing trailing slash without reload
    const currentUrl = new URL(window.location.href);
    const hasLegacyQuery = currentUrl.searchParams.has('lang');
    const desiredPath = getLanguagePath(language);
    if (hasLegacyQuery || (language !== 'en' && currentUrl.pathname !== desiredPath)) {
      const normalized = buildLanguageUrl(language, window.location.href);
      window.history.replaceState(null, '', normalized);
    }
  }, [language, direction]);

  useEffect(() => {
    const handlePopState = () => {
      setLanguage(resolveLanguageFromLocation(window.location));
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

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
    try {
      window.localStorage.setItem('anchikm-lang', nextLang);
    } catch {
      // Ignore storage errors
    }
    const targetUrl = buildLanguageUrl(nextLang, window.location.href);
    const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (targetUrl !== currentRelative) {
      window.history.pushState(null, '', targetUrl);
    }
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

  const handleSelectBuiltInPreset = useCallback((mode: SizingMode) => {
    setActiveUserPresetId(null);
    setSettings((prev) => ({
      ...prev,
      sizingMode: mode,
      widthInput: mode === 'custom' ? '' : prev.widthInput,
      heightInput: mode === 'custom' ? '' : prev.heightInput,
    }));
  }, []);

  const handleSelectUserPreset = useCallback((preset: UserPreset) => {
    setActiveUserPresetId(preset.id);
    setSettings(cloneSettingsSnapshot(preset.settings));
  }, []);

  const handleSaveNewPreset = useCallback(
    (name: string) => {
      const newPreset: UserPreset = {
        id: `preset-${crypto.randomUUID()}`,
        name: name.trim().slice(0, 60),
        settings: cloneSettingsSnapshot(settings),
        updatedAt: Date.now(),
      };
      setUserPresets((prev) => {
        const next = [...prev, newPreset];
        saveUserPresets(next);
        return next;
      });
      setActiveUserPresetId(newPreset.id);
    },
    [settings]
  );

  const handleUpdateActivePreset = useCallback(() => {
    if (!activeUserPresetId) return;
    setUserPresets((prev) => {
      const next = prev.map((preset) =>
        preset.id === activeUserPresetId
          ? {
              ...preset,
              settings: cloneSettingsSnapshot(settings),
              updatedAt: Date.now(),
            }
          : preset
      );
      saveUserPresets(next);
      return next;
    });
  }, [activeUserPresetId, settings]);

  const handleRenameUserPreset = useCallback((id: string, nextName: string) => {
    const cleanName = nextName.trim().slice(0, 60);
    if (!cleanName) return;
    setUserPresets((prev) => {
      const next = prev.map((preset) =>
        preset.id === id ? { ...preset, name: cleanName, updatedAt: Date.now() } : preset
      );
      saveUserPresets(next);
      return next;
    });
  }, []);

  const handleDeleteUserPreset = useCallback(
    (id: string) => {
      const deletedPreset = userPresets.find((p) => p.id === id);
      if (deletedPreset) {
        setSettings((prev) => ({
          ...prev,
          extraVersions: prev.extraVersions.map((ver) =>
            ver.presetId === id
              ? {
                  id: ver.id,
                  name: deletedPreset.name,
                  sizingMode: deletedPreset.settings.sizingMode,
                  widthInput: deletedPreset.settings.widthInput,
                  heightInput: deletedPreset.settings.heightInput,
                  resizeMode: deletedPreset.settings.resizeMode,
                  outputFormat: deletedPreset.settings.outputFormat,
                  quality: deletedPreset.settings.quality,
                  optimizationMode: deletedPreset.settings.optimizationMode,
                  targetSizeValue: deletedPreset.settings.targetSizeValue,
                  targetSizeUnit: deletedPreset.settings.targetSizeUnit,
                  icoSizes: deletedPreset.settings.icoSizes,
                }
              : ver
          ),
        }));
      }
      setUserPresets((prev) => {
        const next = prev.filter((preset) => preset.id !== id);
        saveUserPresets(next);
        return next;
      });
      setActiveUserPresetId((prev) => (prev === id ? null : prev));
    },
    [userPresets]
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
          /\.(jpe?g|png|webp|gif|bmp|avif|svg|tiff?|ico)$/i.test(file.name);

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
    const targetUpload = uploadedRef.current.find((item) => item.id === id);
    if (targetUpload) {
      revokeUploadedItemUrls([targetUpload]);
    }
    const nextUploaded = uploadedRef.current.filter((item) => item.id !== id);
    uploadedRef.current = nextUploaded;
    setUploadedImages(nextUploaded);

    const { remaining, removed } = partitionConvertedBySourceId(convertedRef.current, id);
    if (removed.length > 0) {
      revokeConvertedItemUrls(removed);
      convertedRef.current = remaining;
      setConvertedImages(remaining);
      setPreviewItem((prev) => (prev?.sourceId === id ? null : prev));
      if (remaining.length === 0) {
        setLastConvertedSignature(null);
      }
    }
  }, []);

  const handleDeleteResult = useCallback((id: string) => {
    const target = convertedRef.current.find((item) => item.id === id);
    if (target) {
      revokeConvertedItemUrls([target]);
    }
    const nextConverted = convertedRef.current.filter((item) => item.id !== id);
    convertedRef.current = nextConverted;
    setConvertedImages(nextConverted);
    setPreviewItem((prev) => (prev?.id === id ? null : prev));
    if (nextConverted.length === 0) {
      setLastConvertedSignature(null);
    }
  }, []);

  const handleClearUploaded = useCallback(() => {
    revokeUploadedItemUrls(uploadedRef.current);
    setUploadedImages([]);
    setUploadWarnings([]);
  }, []);

  const handleClearConverted = useCallback(() => {
    revokeConvertedItemUrls(convertedRef.current);
    convertedRef.current = [];
    setConvertedImages([]);
    setPreviewItem(null);
    setLastConvertedSignature(null);
  }, []);

  const handleConvert = useCallback(async () => {
    if (uploadedRef.current.length === 0 || progress.isProcessing) return;

    revokeConvertedItemUrls(convertedRef.current);
    convertedRef.current = [];
    setConvertedImages([]);
    setPreviewItem(null);
    setLastConvertedSignature(null);

    const snapshot = [...uploadedRef.current];
    const convertedSignature = getConversionSignature(settings, userPresets, activePresetName);
    const activeVersions = getActiveOutputVersions(
      settings,
      userPresets,
      activePresetName,
      t.settings.presetOriginal
    );
    const totalTasks = snapshot.length * activeVersions.length;

    trackAnalyticsEvent('conversion_started', {
      image_count: snapshot.length,
      version_count: activeVersions.length,
      output_format: settings.outputFormat,
      resize_mode: settings.resizeMode,
    });

    setProgress({
      isProcessing: true,
      processed: 0,
      total: totalTasks,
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
        },
        t.settings.gifAnimatedWarning,
        userPresets,
        activePresetName,
        t.settings.presetOriginal
      );
      convertedRef.current = results;
      setConvertedImages(results);
      if (results.length > 0) {
        setLastConvertedSignature(convertedSignature);
      }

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
  }, [
    activePresetName,
    progress.isProcessing,
    settings,
    t.settings.gifAnimatedWarning,
    t.settings.presetOriginal,
    userPresets,
  ]);

  const handleDownloadSingle = useCallback((item: ConvertedImageItem) => {
    if (item.status !== 'success') return;
    triggerBlobDownload(item.blob, item.outputName);
    trackAnalyticsEvent('image_downloaded', {
      output_format: item.outputFormat,
    });
  }, []);

  const handleDownloadAllZip = useCallback(async () => {
    const successfulItems = convertedRef.current.filter((item) => item.status === 'success');
    if (isZipping || successfulItems.length === 0) return;
    setIsZipping(true);
    try {
      const distinctVersions = new Set(successfulItems.map((item) => item.versionId));
      const useVersionFolders =
        distinctVersions.size > 1 ||
        (settings.multipleVersionsEnabled && settings.extraVersions.length > 0);
      const zipBlob = await createZipFromConvertedImages(convertedRef.current, useVersionFolders);
      triggerBlobDownload(zipBlob, 'anchikm-converted-images.zip');
      trackAnalyticsEvent('zip_downloaded', {
        image_count: successfulItems.length,
      });
    } finally {
      setIsZipping(false);
    }
  }, [isZipping, settings.extraVersions.length, settings.multipleVersionsEnabled]);

  const handleSmartReaderBannerClick = useCallback(() => {
    trackAnalyticsEvent('smart_reader_banner_click', {
      destination: 'anchikm-smart-reader',
    });
  }, []);

  const handleStoryStylerBannerClick = useCallback(() => {
    trackAnalyticsEvent('story_styler_banner_click', {
      destination: 'anchikm-story-styler',
    });
  }, []);

  const handleSmartDreamDiaryBannerClick = useCallback(() => {
    trackAnalyticsEvent('smart_dream_diary_banner_click', {
      destination: 'anchikm-dream-diary',
    });
  }, []);

  const taglineParts = t.hero.tagline.split(' · ');

  return (
    <div
      id="top"
      className="anchikm-page-bg flex min-h-screen flex-col overflow-x-clip text-slate-900 dark:text-slate-100"
    >
      <Header
        theme={theme}
        language={language}
        t={t}
        onToggleTheme={handleToggleTheme}
        onChangeLanguage={handleChangeLanguage}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 pt-4 pb-6 sm:px-6 sm:pt-6 lg:px-8">
        {/* Centered Brand Hero */}
        <div className="mx-auto mb-8 max-w-2xl text-center sm:mb-9">
          <h1 className="anchikm-title-gradient text-[1.75rem] leading-[1.22] font-extrabold tracking-tight text-balance sm:text-[2.375rem] sm:leading-[1.18]">
            AnchikM Image Converter
          </h1>
          <p className="mt-1.5 text-[13px] font-semibold tracking-tight text-slate-900 sm:text-base dark:text-white">
            {taglineParts.map((part, index) => (
              <Fragment key={`${index}-${part}`}>
                {index > 0 && (
                  <span aria-hidden="true" className="mx-1.5 opacity-60">
                    ·
                  </span>
                )}
                <span>{part}</span>
              </Fragment>
            ))}
          </p>
          <p className="mt-3.5 text-xs leading-relaxed text-slate-600 sm:mt-4 sm:text-sm dark:text-indigo-100/75">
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
              activeUserPresetId={activeUserPresetId}
              isPresetModified={isPresetModified}
              userPresets={userPresets}
              uploadedImages={uploadedImages}
              hasResults={convertedImages.length > 0}
              hasOutdatedResults={hasOutdatedResults}
              progress={progress}
              t={t}
              onChangeSettings={handleChangeSettings}
              onSelectBuiltInPreset={handleSelectBuiltInPreset}
              onSelectUserPreset={handleSelectUserPreset}
              onSaveNewPreset={handleSaveNewPreset}
              onUpdateActivePreset={handleUpdateActivePreset}
              onRenameUserPreset={handleRenameUserPreset}
              onDeleteUserPreset={handleDeleteUserPreset}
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
          className="anchikm-surface mt-6 flex items-start gap-3 rounded-2xl border border-indigo-300/70 px-4 py-3.5 backdrop-blur-md sm:items-center dark:border-indigo-300/25"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/70 bg-emerald-50 text-emerald-600 shadow-[0_0_16px_rgba(16,185,129,0.28)] dark:border-emerald-400/45 dark:bg-emerald-500/20 dark:text-emerald-300 dark:shadow-[0_0_18px_rgba(52,211,153,0.34)]">
            <ShieldCheck
              className="h-4 w-4 drop-shadow-[0_0_6px_rgba(16,185,129,0.45)] dark:drop-shadow-[0_0_8px_rgba(52,211,153,0.55)]"
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {t.privacy.title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-indigo-100/75">
              {t.privacy.description}
            </p>
          </div>
        </aside>

        {/* Other AnchikM Projects Promo Banners */}
        <PromoBanner
          t={t}
          onSmartReaderClick={handleSmartReaderBannerClick}
          onStoryStylerClick={handleStoryStylerBannerClick}
          onSmartDreamDiaryClick={handleSmartDreamDiaryBannerClick}
        />
      </main>

      <footer className="border-t border-indigo-200/70 py-4 dark:border-indigo-300/15">
        <div className="mx-auto flex max-w-6xl items-center justify-center px-4 text-center text-xs text-slate-600 sm:px-6 lg:px-8 dark:text-slate-400">
          <p>
            {t.footer.createdBy}{' '}
            <a
              href="https://anchik.net/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-indigo-700 transition-colors hover:text-sky-600 hover:underline underline-offset-4 dark:text-sky-300 dark:hover:text-violet-300"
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
