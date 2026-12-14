import type { DailyBoardTripProgress } from '@/services/api/types';

export interface VirtualBoardProgressInput {
  realProgress?: DailyBoardTripProgress | null;
  executionStatus?: number;
  startedAtUtc?: string | null;
  endedAtUtc?: string | null;
  startLatitude?: number | null;
  startLongitude?: number | null;
  endLatitude?: number | null;
  endLongitude?: number | null;
  startAddress?: string | null;
  endAddress?: string | null;
  isResolvingStartAddress?: boolean;
  isResolvingEndAddress?: boolean;
}

export function hasValidCoordinatePair(
  lat?: number | null,
  lng?: number | null
): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    !Number.isNaN(lat) &&
    !Number.isNaN(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    (lat !== 0 || lng !== 0)
  );
}

/**
 * Builds temporary UI-only DailyBoardTripProgress with "ایستگاه اول" (start point)
 * and "ایستگاه دوم" (end point) ONLY when the backend has no real stations defined.
 */
export function buildVirtualBoardProgress(
  input: VirtualBoardProgressInput
): DailyBoardTripProgress | null {
  const realTotal = input.realProgress?.totalStations ?? 0;
  const realStationsCount = Array.isArray(input.realProgress?.stations)
    ? input.realProgress!.stations.length
    : 0;

  if (realTotal > 0 || realStationsCount > 0) {
    return input.realProgress ?? null;
  }

  const hasStartCoords = hasValidCoordinatePair(
    input.startLatitude,
    input.startLongitude
  );
  const hasEndCoords = hasValidCoordinatePair(
    input.endLatitude,
    input.endLongitude
  );
  const status = input.executionStatus ?? 0;
  const isBlocked = status === 4 || status === 6;

  if (isBlocked) {
    return null;
  }

  const hasStarted = Boolean(
    input.startedAtUtc ||
      hasStartCoords ||
      input.endedAtUtc ||
      hasEndCoords ||
      status === 1 ||
      status === 2 ||
      status === 3
  );
  const hasEnded = Boolean(input.endedAtUtc || hasEndCoords || status === 3);

  if (!hasStarted) {
    return null;
  }

  const startDescription =
    input.startAddress?.trim() ||
    (input.isResolvingStartAddress && hasStartCoords
      ? 'در حال دریافت نام خیابان...'
      : 'ثبت‌شده در لحظه شروع سرویس');

  const endDescription = hasEnded
    ? input.endAddress?.trim() ||
      (input.isResolvingEndAddress && hasEndCoords
        ? 'در حال دریافت نام خیابان...'
        : 'ثبت‌شده در لحظه پایان سرویس')
    : 'با پایان سرویس توسط راننده ثبت می‌شود';

  const visitedStations = hasEnded ? 2 : 1;
  const remainingStations = hasEnded ? 0 : 1;

  return {
    totalStations: 2,
    visitedStations,
    remainingStations,
    progressPercent: hasEnded ? 100 : 50,
    nextStationId: hasEnded ? null : -2,
    nextStationTitle: hasEnded ? null : 'ایستگاه دوم',
    nextStopOrder: hasEnded ? null : 2,
    stations: [
      {
        tripStationId: -1,
        stationId: -1,
        stationTitle: 'ایستگاه اول',
        description: startDescription,
        stopOrder: 1,
        isVisited: true,
        visitedAt: input.startedAtUtc ?? null,
        actualLatitude: hasStartCoords ? (input.startLatitude as number) : null,
        actualLongitude: hasStartCoords ? (input.startLongitude as number) : null,
        isVirtual: true,
      },
      {
        tripStationId: -2,
        stationId: -2,
        stationTitle: 'ایستگاه دوم',
        description: endDescription,
        stopOrder: 2,
        isVisited: hasEnded,
        visitedAt: input.endedAtUtc ?? null,
        actualLatitude: hasEndCoords ? (input.endLatitude as number) : null,
        actualLongitude: hasEndCoords ? (input.endLongitude as number) : null,
        isVirtual: true,
      },
    ],
  };
}
