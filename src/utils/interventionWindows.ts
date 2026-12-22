import type { Parameters } from "../composables/useParams";

export interface DayWindow {
  start: number;
  end: number;
}

// The windows ignore the `*_enabled` flags: callers decide whether an
// intervention is part of the scenario they draw.

/** Days over which the available vaccine doses are administered. */
export function vaccineWindow(params: Parameters): DayWindow | null {
  if (
    params.vaccine_administration_rate <= 0 ||
    params.vaccine_doses_available <= 0
  ) {
    return null;
  }
  const campaignDays =
    params.vaccine_doses_available / params.vaccine_administration_rate;
  const start = params.vaccine_start;
  const end = Math.min(params.days, start + campaignDays);
  return end > start ? { start, end } : null;
}

/** Days over which social contact is changed. */
export function communityWindow(params: Parameters): DayWindow | null {
  if (params.community_duration <= 0) return null;
  const start = params.community_start;
  const end = Math.min(params.days, start + params.community_duration);
  return end > start ? { start, end } : null;
}

export function formatDayRange(window: DayWindow): string {
  return `${Math.round(window.start)}–${Math.round(window.end)}`;
}
