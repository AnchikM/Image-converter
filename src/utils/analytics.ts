declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown> | unknown[]>;
    gtag?: (...args: unknown[]) => void;
    __anchikmGtmInit?: boolean;
    __anchikmAppMounted?: () => void;
  }
}

export type AnalyticsEventName =
  | 'images_uploaded'
  | 'conversion_started'
  | 'conversion_completed'
  | 'format_selected'
  | 'image_downloaded'
  | 'zip_downloaded'
  | 'smart_reader_banner_click'
  | 'story_styler_banner_click'
  | 'smart_dream_diary_banner_click';

/**
 * Pushes privacy-safe aggregate events to GTM dataLayer.
 * Never includes filenames, image bytes, personal data, or user identifiers.
 */
export function trackAnalyticsEvent(
  eventName: AnalyticsEventName,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: eventName,
    ...(params ?? {}),
  });
}
