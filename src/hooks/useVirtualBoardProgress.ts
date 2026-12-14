import { useEffect, useMemo, useState } from 'react';
import type { DailyBoardTripProgress, TodayDriverItem } from '@/services/api/types';
import {
  getCachedReverseGeocodeLabel,
  hasValidGeoPair,
  reverseGeocodeLocationLabel,
} from '@/services/location/reverse-geocode';
import { buildVirtualBoardProgress } from '@/utils/virtual-stations';

interface ResolvedCoordState {
  key: string;
  label: string | null;
}

function coordKey(lat?: number | null, lng?: number | null): string | null {
  if (!hasValidGeoPair(lat, lng)) return null;
  return `${(lat as number).toFixed(4)},${(lng as number).toFixed(4)}`;
}

/**
 * Returns the real backend DailyBoardTripProgress when real stations exist,
 * otherwise builds temporary UI-only "ایستگاه اول" & "ایستگاه دوم" progress
 * enriched with Neshan Persian street descriptions when start/end coordinates exist.
 */
export function useVirtualBoardProgress(
  item: TodayDriverItem
): DailyBoardTripProgress | null {
  const hasRealStations =
    (item.progress?.totalStations ?? 0) > 0 ||
    (Array.isArray(item.progress?.stations) && item.progress!.stations.length > 0);

  const startLat = item.startLatitude ?? null;
  const startLng = item.startLongitude ?? null;
  const endLat = item.endLatitude ?? null;
  const endLng = item.endLongitude ?? null;

  const startKey = coordKey(startLat, startLng);
  const endKey = coordKey(endLat, endLng);

  const [resolvedStart, setResolvedStart] = useState<ResolvedCoordState | null>(null);
  const [resolvedEnd, setResolvedEnd] = useState<ResolvedCoordState | null>(null);

  const immediateStart =
    item.startAddress?.trim() || getCachedReverseGeocodeLabel(startLat, startLng);
  const immediateEnd =
    item.endAddress?.trim() || getCachedReverseGeocodeLabel(endLat, endLng);

  const shouldFetchStart =
    !hasRealStations && !immediateStart && startKey !== null && resolvedStart?.key !== startKey;
  const shouldFetchEnd =
    !hasRealStations && !immediateEnd && endKey !== null && resolvedEnd?.key !== endKey;

  useEffect(() => {
    if (!shouldFetchStart || !startKey) return;
    let cancelled = false;
    reverseGeocodeLocationLabel(startLat, startLng).then((label) => {
      if (!cancelled) {
        setResolvedStart({ key: startKey, label });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [shouldFetchStart, startKey, startLat, startLng]);

  useEffect(() => {
    if (!shouldFetchEnd || !endKey) return;
    let cancelled = false;
    reverseGeocodeLocationLabel(endLat, endLng).then((label) => {
      if (!cancelled) {
        setResolvedEnd({ key: endKey, label });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [shouldFetchEnd, endKey, endLat, endLng]);

  const effectiveStartAddress =
    immediateStart || (startKey && resolvedStart?.key === startKey ? resolvedStart.label : null);
  const effectiveEndAddress =
    immediateEnd || (endKey && resolvedEnd?.key === endKey ? resolvedEnd.label : null);

  return useMemo(
    () =>
      buildVirtualBoardProgress({
        realProgress: item.progress,
        executionStatus: item.executionStatus,
        startedAtUtc: item.startedAtUtc,
        endedAtUtc: item.endedAtUtc,
        startLatitude: startLat,
        startLongitude: startLng,
        endLatitude: endLat,
        endLongitude: endLng,
        startAddress: effectiveStartAddress,
        endAddress: effectiveEndAddress,
        isResolvingStartAddress: shouldFetchStart,
        isResolvingEndAddress: shouldFetchEnd,
      }),
    [
      item.progress,
      item.executionStatus,
      item.startedAtUtc,
      item.endedAtUtc,
      startLat,
      startLng,
      endLat,
      endLng,
      effectiveStartAddress,
      effectiveEndAddress,
      shouldFetchStart,
      shouldFetchEnd,
    ]
  );
}
