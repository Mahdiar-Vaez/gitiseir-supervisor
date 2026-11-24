import type {
  CompanyServiceLocation,
  ConfirmAttendanceRequest,
} from '@/services/api/types';

export interface ResolveServiceLocationParams {
  locations: CompanyServiceLocation[];
  currentSelectedId: number | null;
  loginCompanyServiceId?: number | null;
}

/**
 * Resolves the active companyServiceLocationId strictly from server-authorized locations:
 * - 0 locations => null (no board calls should be issued)
 * - 1 location => automatically selected
 * - >1 locations => preserves current selection if still authorized, else login default, else first item
 */
export function resolveSelectedServiceLocationId({
  locations,
  currentSelectedId,
  loginCompanyServiceId,
}: ResolveServiceLocationParams): number | null {
  if (!Array.isArray(locations) || locations.length === 0) {
    return null;
  }

  if (locations.length === 1) {
    return locations[0].id;
  }

  if (
    currentSelectedId !== null &&
    locations.some((loc) => loc.id === currentSelectedId)
  ) {
    return currentSelectedId;
  }

  if (
    loginCompanyServiceId &&
    loginCompanyServiceId > 0 &&
    locations.some((loc) => loc.id === loginCompanyServiceId)
  ) {
    return loginCompanyServiceId;
  }

  return locations[0].id;
}

/**
 * Builds the sanitized POST /api/SupervisorsMobile/Trip/confirm-attendance body.
 * Includes optional delay fields and GPS coordinates only when valid.
 */
export function buildConfirmAttendancePayload(
  payload: ConfirmAttendanceRequest
): Record<string, any> {
  const hasValidDelay =
    Boolean(payload.isDelayed) && Number(payload.delayMinutes) > 0;
  const hasValidCoordinates =
    typeof payload.latitude === 'number' &&
    Number.isFinite(payload.latitude) &&
    typeof payload.longitude === 'number' &&
    Number.isFinite(payload.longitude);

  const requestBody: Record<string, any> = {
    calendarDayId: payload.calendarDayId,
    note: payload.note || '',
  };

  if (hasValidDelay) {
    requestBody.isDelayed = true;
    requestBody.delayMinutes = Math.round(Number(payload.delayMinutes));
  }

  if (hasValidCoordinates) {
    requestBody.latitude = payload.latitude;
    requestBody.longitude = payload.longitude;
  }

  return requestBody;
}
