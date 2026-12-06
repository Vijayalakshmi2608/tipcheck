import type { Language } from '@/features/i18n/strings'
import type { TipLogEntry } from '@/features/log/log'
import { widgetPropsFor } from '@/features/widget/widget-props'

/**
 * Pushes the newest saved check to the home screen widget.
 *
 * The widget module is loaded lazily and every failure is swallowed on purpose:
 * a phone without the widget on its home screen, or a dev client built before
 * expo-widgets was added, must never break saving a check.
 */
export async function updateTipCheckWidget(
  entries: readonly TipLogEntry[],
  language: Language,
): Promise<void> {
  try {
    const { default: widget } = await import('./tip-check-widget')
    widget.updateSnapshot(widgetPropsFor(entries[0], language))
  } catch {
    // No widget installed, or the widget runtime is unavailable in this build.
  }
}
