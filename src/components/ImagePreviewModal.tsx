import { useEffect } from 'react';
import { Download, X } from 'lucide-react';
import type { TranslationSchema } from '../i18n';
import type { ConvertedImageItem } from '../types/converter';
import { calculateReductionPercent, formatBytes } from '../utils/imageGeometry';

interface ImagePreviewModalProps {
  item: ConvertedImageItem | null;
  t: TranslationSchema;
  onClose: () => void;
  onDownload: (item: ConvertedImageItem) => void;
}

export function ImagePreviewModal({ item, t, onClose, onDownload }: ImagePreviewModalProps) {
  useEffect(() => {
    if (!item) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const reduction = calculateReductionPercent(item.originalSize, item.finalSize);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090717]/80 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-purple-300/80 bg-white shadow-2xl dark:border-purple-500/35 dark:bg-[#14102b]"
      >
        <div className="flex items-center justify-between gap-4 border-b border-purple-200/70 px-5 py-3.5 dark:border-purple-500/20">
          <div className="min-w-0">
            <h3
              id="preview-modal-title"
              className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              {item.outputName}
            </h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 font-mono-tabular dark:text-purple-200/75">
              <span className="uppercase">{item.outputFormat}</span>
              <span aria-hidden="true">·</span>
              <span>
                {item.outputWidth} × {item.outputHeight} px
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {formatBytes(item.originalSize)} → {formatBytes(item.finalSize)}
              </span>
              {reduction !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    -{reduction}%
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDownload(item)}
              className="anchikm-btn-primary inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.results.download}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.results.closePreview}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-purple-200/80 text-slate-600 transition-colors hover:bg-purple-50 dark:border-purple-500/30 dark:text-purple-200 dark:hover:bg-purple-500/15"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto checkerboard-bg p-6">
          <img
            src={item.previewUrl}
            alt={item.outputName}
            className="max-h-[68vh] max-w-full rounded-md object-contain shadow-sm"
          />
        </div>
      </div>
    </div>
  );
}
