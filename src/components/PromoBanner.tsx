import { ExternalLink } from 'lucide-react';
import type { TranslationSchema } from '../i18n';

interface PromoBannerProps {
  t: TranslationSchema;
  onSmartReaderClick: () => void;
  onSmartDreamDiaryClick: () => void;
}

export function PromoBanner({
  t,
  onSmartReaderClick,
  onSmartDreamDiaryClick,
}: PromoBannerProps) {
  return (
    <section aria-labelledby="other-projects-heading" className="mt-5">
      <h2
        id="other-projects-heading"
        className="mb-2 text-[11px] font-semibold tracking-wider text-purple-700/85 uppercase dark:text-purple-300/80"
      >
        {t.promo.sectionTitle}
      </h2>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <a
          href="https://anchikm-smart-reader.ai.studio"
          target="_blank"
          rel="noopener noreferrer"
          onClick={onSmartReaderClick}
          className="group flex h-full items-center justify-between gap-3.5 rounded-2xl border border-purple-200/85 bg-white/80 px-4 py-3.5 shadow-xs backdrop-blur-sm transition-colors hover:border-purple-400 hover:bg-purple-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-500 dark:border-purple-500/25 dark:bg-[#14102b]/80 dark:hover:border-purple-400/55 dark:hover:bg-[#1a153a]/90"
        >
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-purple-300/75 bg-gradient-to-br from-purple-100/90 via-violet-100/85 to-fuchsia-100/80 p-1 shadow-2xs transition-colors group-hover:border-purple-400 dark:border-purple-400/35 dark:from-[#23194a] dark:via-[#2a1d57] dark:to-[#1e1642] dark:group-hover:border-purple-400/60">
              <img
                src="/assets/smart-reader-icon.webp"
                alt="AnchikM Smart Reader"
                width={40}
                height={40}
                loading="lazy"
                className="h-full w-full object-contain"
              />
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                AnchikM Smart Reader
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-purple-200/75">
                {t.promo.smartReaderDescription}
              </p>
            </div>
          </div>

          <ExternalLink
            className="h-4 w-4 shrink-0 text-purple-500 transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 dark:text-purple-300"
            aria-hidden="true"
          />
        </a>

        <a
          href="https://anchikm-smart-dream-diary.ai.studio"
          target="_blank"
          rel="noopener noreferrer"
          onClick={onSmartDreamDiaryClick}
          className="group flex h-full items-center justify-between gap-3.5 rounded-2xl border border-purple-200/85 bg-white/80 px-4 py-3.5 shadow-xs backdrop-blur-sm transition-colors hover:border-purple-400 hover:bg-purple-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-500 dark:border-purple-500/25 dark:bg-[#14102b]/80 dark:hover:border-purple-400/55 dark:hover:bg-[#1a153a]/90"
        >
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-purple-300/75 bg-[#120d2d] shadow-2xs transition-colors group-hover:border-purple-400 dark:border-purple-400/35 dark:group-hover:border-purple-400/60">
              <img
                src="/assets/smart-dream-diary-icon.webp"
                alt="AnchikM Smart Dream Diary"
                width={40}
                height={40}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                AnchikM Smart Dream Diary
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-purple-200/75">
                {t.promo.smartDreamDiaryDescription}
              </p>
            </div>
          </div>

          <ExternalLink
            className="h-4 w-4 shrink-0 text-purple-500 transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 dark:text-purple-300"
            aria-hidden="true"
          />
        </a>
      </div>
    </section>
  );
}
