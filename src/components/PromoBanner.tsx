import { ExternalLink } from 'lucide-react';
import type { TranslationSchema } from '../i18n';

interface PromoBannerProps {
  t: TranslationSchema;
  onSmartReaderClick: () => void;
  onStoryStylerClick: () => void;
  onSmartDreamDiaryClick: () => void;
}

export function PromoBanner({
  t,
  onSmartReaderClick,
  onStoryStylerClick,
  onSmartDreamDiaryClick,
}: PromoBannerProps) {
  return (
    <section aria-labelledby="other-projects-heading" className="mt-5">
      <h2
        id="other-projects-heading"
        className="mb-2 text-[11px] font-semibold tracking-wider text-indigo-700/85 uppercase dark:text-sky-300/85"
      >
        {t.promo.sectionTitle}
      </h2>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        <a
          href="https://anchikm-smart-reader.ai.studio"
          target="_blank"
          rel="noopener noreferrer"
          onClick={onSmartReaderClick}
          className="anchikm-surface anchikm-surface-interactive group flex h-full min-w-0 items-center justify-between gap-3 rounded-2xl border border-indigo-300/75 px-3.5 py-3 backdrop-blur-md transition-colors hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 sm:gap-3.5 sm:px-4 sm:py-3.5 dark:border-indigo-300/25 dark:hover:border-sky-300/55"
        >
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-indigo-300/75 bg-gradient-to-br from-violet-100/90 via-indigo-100/85 to-sky-100/80 p-1 shadow-2xs transition-colors group-hover:border-sky-400 dark:border-indigo-400/35 dark:from-[#1b2252] dark:via-[#192b60] dark:to-[#13254b] dark:group-hover:border-sky-300/60">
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
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-indigo-100/75">
                {t.promo.smartReaderDescription}
              </p>
            </div>
          </div>

          <ExternalLink
            className="h-4 w-4 shrink-0 text-indigo-600 transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 dark:text-sky-300"
            aria-hidden="true"
          />
        </a>

        <a
          href="https://anchikm-story-styler.ai.studio/"
          target="_blank"
          rel="noopener noreferrer"
          onClick={onStoryStylerClick}
          className="anchikm-surface anchikm-surface-interactive group flex h-full min-w-0 items-center justify-between gap-3 rounded-2xl border border-indigo-300/75 px-3.5 py-3 backdrop-blur-md transition-colors hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 sm:gap-3.5 sm:px-4 sm:py-3.5 dark:border-indigo-300/25 dark:hover:border-sky-300/55"
        >
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-indigo-300/75 bg-gradient-to-br from-violet-100/90 via-indigo-100/85 to-sky-100/80 p-1 shadow-2xs transition-colors group-hover:border-sky-400 dark:border-indigo-400/35 dark:from-[#1b2252] dark:via-[#192b60] dark:to-[#13254b] dark:group-hover:border-sky-300/60">
              <img
                src="/assets/story-styler-icon.webp"
                alt="AnchikM Story Styler"
                width={40}
                height={40}
                loading="lazy"
                className="h-full w-full object-contain"
              />
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                AnchikM Story Styler
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-indigo-100/75">
                {t.promo.storyStylerDescription}
              </p>
            </div>
          </div>

          <ExternalLink
            className="h-4 w-4 shrink-0 text-indigo-600 transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 dark:text-sky-300"
            aria-hidden="true"
          />
        </a>

        <a
          href="https://anchikm-smart-dream-diary.ai.studio"
          target="_blank"
          rel="noopener noreferrer"
          onClick={onSmartDreamDiaryClick}
          className="anchikm-surface anchikm-surface-interactive group flex h-full min-w-0 items-center justify-between gap-3 rounded-2xl border border-indigo-300/75 px-3.5 py-3 backdrop-blur-md transition-colors hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 sm:gap-3.5 sm:px-4 sm:py-3.5 dark:border-indigo-300/25 dark:hover:border-sky-300/55"
        >
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-indigo-300/75 bg-[#0e1535] shadow-2xs transition-colors group-hover:border-sky-400 dark:border-indigo-400/35 dark:group-hover:border-sky-300/60">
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
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-indigo-100/75">
                {t.promo.smartDreamDiaryDescription}
              </p>
            </div>
          </div>

          <ExternalLink
            className="h-4 w-4 shrink-0 text-indigo-600 transition-transform duration-150 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 dark:text-sky-300"
            aria-hidden="true"
          />
        </a>
      </div>
    </section>
  );
}
