/** Deterministic 合拍 tab / photo display rules for ha2. Not LLM scoring. */

export const PHOTO_PRESENTATION = "unretouched_confirmed" as const;
export const PHOTO_PRESENTATION_LABEL = "已确认无美颜，与真人一致";

/** ha2 local 心动 is a crush row with status mutual. */
export function isActiveHa2Heartbeat(status: string | null | undefined): boolean {
  return status === "mutual";
}

/** Hide 合拍 only while a heartbeat is active. */
export function harmonyTabVisible(hasActiveHeartbeat: boolean): boolean {
  return !hasActiveHeartbeat;
}

/** Unpaid clients must not receive an image URL. */
export function visiblePhotoUrl(
  unlocked: boolean,
  url: string | null | undefined,
): string | null {
  if (!unlocked) return null;
  const trimmed = (url || "").trim();
  return trimmed || null;
}

export function photoPresentation(hasCatalogPhoto: boolean): {
  photo_presentation: typeof PHOTO_PRESENTATION | null;
  photo_presentation_label: string | null;
} {
  if (!hasCatalogPhoto) {
    return { photo_presentation: null, photo_presentation_label: null };
  }
  return {
    photo_presentation: PHOTO_PRESENTATION,
    photo_presentation_label: PHOTO_PRESENTATION_LABEL,
  };
}
