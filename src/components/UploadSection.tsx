import { useRef, useState } from 'react';
import { AlertCircle, Trash2, Upload, X } from 'lucide-react';
import { formatTranslation, type TranslationSchema } from '../i18n';
import type { UploadedImageItem } from '../types/converter';
import { formatBytes } from '../utils/imageGeometry';

interface UploadSectionProps {
  images: UploadedImageItem[];
  isInspecting: boolean;
  isProcessing: boolean;
  uploadWarnings: string[];
  t: TranslationSchema;
  onFilesSelected: (files: FileList | File[]) => void;
  onRemoveImage: (id: string) => void;
  onClearAll: () => void;
  onDismissWarnings: () => void;
}

export function UploadSection({
  images,
  isInspecting,
  isProcessing,
  uploadWarnings,
  t,
  onFilesSelected,
  onRemoveImage,
  onClearAll,
  onDismissWarnings,
}: UploadSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isProcessing) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isProcessing && !isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.currentTarget.contains(event.relatedTarget as Node)) {
      return;
    }
    setIsDragging(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    if (isProcessing) return;

    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      onFilesSelected(event.dataTransfer.files);
    }
  };

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onFilesSelected(event.target.files);
      event.target.value = '';
    }
  };

  const totalBytes = images.reduce((acc, item) => acc + item.originalSize, 0);
  const unitLabel = images.length === 1 ? t.upload.imageSingular : t.upload.imagePlural;

  return (
    <section
      id="upload-section"
      aria-labelledby="upload-heading"
      className="anchikm-surface rounded-2xl border border-indigo-300/75 p-4 sm:p-5 backdrop-blur-md dark:border-indigo-300/25"
    >
      <div className="flex items-start justify-between gap-2.5 pb-3.5 sm:items-center sm:gap-3">
        <div className="min-w-0 flex-1">
          <h2
            id="upload-heading"
            className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50"
          >
            {t.upload.title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 font-mono-tabular dark:text-indigo-100/75">
            {images.length === 0
              ? t.upload.subtitleEmpty
              : formatTranslation(t.upload.summary, {
                  count: images.length,
                  unit: unitLabel,
                  size: formatBytes(totalBytes),
                })}
          </p>
        </div>

        {images.length > 0 && (
          <div className="ms-auto flex shrink-0 items-center">
            <button
              type="button"
              disabled={isProcessing}
              onClick={onClearAll}
              className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-indigo-300/75 bg-white px-2.5 py-1.5 text-center text-xs font-medium whitespace-nowrap text-rose-600 transition-colors hover:border-rose-300 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 dark:border-indigo-400/30 dark:bg-indigo-500/10 dark:text-rose-300 dark:hover:border-rose-400/40 dark:hover:bg-rose-500/15"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.upload.clearAll}</span>
            </button>
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*"
        onChange={handleFileInputChange}
        className="sr-only"
        aria-label={t.upload.chooseImages}
      />

      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          if (!isProcessing) fileInputRef.current?.click();
        }}
        onKeyDown={(event) => {
          if ((event.key === 'Enter' || event.key === ' ') && !isProcessing) {
            event.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-6 text-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
          isDragging
            ? 'border-sky-500 bg-gradient-to-br from-violet-100/90 via-indigo-100/85 to-sky-100/95 dark:border-sky-300 dark:from-[#262b6e]/90 dark:via-[#1e3274]/85 dark:to-[#133e7a]/90'
            : 'border-indigo-400/80 bg-gradient-to-br from-violet-100/70 via-indigo-50/75 to-sky-100/80 hover:border-sky-500 hover:from-violet-100/85 hover:to-sky-100/95 dark:border-indigo-400/80 dark:from-[#1b2056]/85 dark:via-[#17265c]/80 dark:to-[#102e5e]/85 dark:hover:border-sky-300 dark:hover:from-[#212764]/90 dark:hover:to-[#133870]/90'
        } ${isProcessing ? 'pointer-events-none opacity-60' : ''}`}
      >
        <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-300/75 bg-white/95 text-indigo-600 shadow-2xs dark:border-sky-300/35 dark:bg-indigo-500/20 dark:text-sky-200">
          <Upload className="h-5 w-5" aria-hidden="true" />
        </div>

        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
          {isDragging ? t.upload.dropTitleActive : t.upload.dropTitle}
        </p>

        <span className="anchikm-btn-primary mt-3 inline-flex min-h-[38px] max-w-full items-center justify-center rounded-xl px-4 py-2 text-center text-xs font-semibold">
          {t.upload.chooseImages}
        </span>

        <p className="mt-2.5 text-[11px] text-indigo-900/65 dark:text-sky-100/75">
          {isInspecting ? t.upload.readingDimensions : t.upload.supportedFormats}
        </p>
      </div>

      {uploadWarnings.length > 0 && (
        <div
          role="alert"
          className="mt-3.5 flex items-start justify-between gap-3 rounded-xl border border-amber-300/80 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <div>
              <p className="font-medium">{t.upload.warningTitle}</p>
              <ul className="mt-1 list-disc ps-4 space-y-0.5">
                {uploadWarnings.slice(0, 3).map((msg, idx) => (
                  <li key={idx}>{msg}</li>
                ))}
                {uploadWarnings.length > 3 && (
                  <li>
                    {formatTranslation(t.upload.warningMore, {
                      count: uploadWarnings.length - 3,
                    })}
                  </li>
                )}
              </ul>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissWarnings}
            aria-label={t.upload.dismissWarning}
            className="rounded-lg p-1 hover:bg-amber-200/50 dark:hover:bg-amber-900/50"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {images.length > 0 && (
        <div className="mt-4 max-h-[290px] overflow-y-auto pe-1">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {images.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/45 p-2 transition-colors hover:border-sky-300 dark:border-indigo-300/20 dark:bg-[#101c3f]/85 dark:hover:border-sky-300/45"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-indigo-200/80 checkerboard-bg p-0.5 dark:border-indigo-400/25">
                    <img
                      src={item.thumbnailUrl}
                      alt={item.name}
                      loading="lazy"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.name}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 font-mono-tabular dark:text-indigo-100/65">
                      {item.originalWidth}×{item.originalHeight} · {item.originalFormat} ·{' '}
                      {formatBytes(item.originalSize)}
                      {item.isAnimated ? ` · ${t.upload.animatedBadge}` : ''}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => onRemoveImage(item.id)}
                  aria-label={formatTranslation(t.upload.removeAria, { name: item.name })}
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 dark:text-indigo-200/55 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
