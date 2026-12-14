const NESHAN_REVERSE_API_URL = 'https://api.neshan.org/v5/reverse';
const NESHAN_SERVICE_API_KEY =
  process.env.EXPO_PUBLIC_NESHAN_API_KEY ||
  'service.186f6524445347369fecf7c6e98308e8';
const REVERSE_GEOCODE_TIMEOUT_MS = 4000;

export interface NeshanReversePayload {
  status?: string;
  route_name?: string | null;
  neighbourhood?: string | null;
  formatted_address?: string | null;
  city?: string | null;
  state?: string | null;
  municipality_zone?: string | null;
}

const addressCache = new Map<string, string | null>();
const inFlightRequests = new Map<string, Promise<string | null>>();

export function hasValidGeoPair(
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

function makeCoordCacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

function cleanText(value?: string | null): string {
  if (!value || typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim();
}

/**
 * Extracts a concise Persian street/area description from a Neshan reverse-geocode response.
 */
export function extractPersianStreetDescription(
  data?: NeshanReversePayload | null
): string | null {
  if (!data || typeof data !== 'object') return null;

  const routeName = cleanText(data.route_name);
  const neighbourhood = cleanText(data.neighbourhood);
  const formatted = cleanText(data.formatted_address);
  const city = cleanText(data.city);

  const isUsefulRoute =
    routeName.length > 0 &&
    routeName !== 'معبر بدون نام' &&
    routeName !== 'خیابان بدون نام';

  if (isUsefulRoute && neighbourhood && !routeName.includes(neighbourhood)) {
    return `${routeName}، ${neighbourhood}`;
  }
  if (isUsefulRoute) {
    return routeName;
  }
  if (neighbourhood) {
    return city && !neighbourhood.includes(city)
      ? `${neighbourhood}، ${city}`
      : neighbourhood;
  }
  if (formatted) {
    return formatted;
  }
  if (city) {
    return city;
  }
  return null;
}

export async function reverseGeocodeLocationLabel(
  latitude?: number | null,
  longitude?: number | null
): Promise<string | null> {
  if (!hasValidGeoPair(latitude, longitude)) {
    return null;
  }

  const lat = latitude as number;
  const lng = longitude as number;
  const cacheKey = makeCoordCacheKey(lat, lng);

  if (addressCache.has(cacheKey)) {
    return addressCache.get(cacheKey) ?? null;
  }

  const existing = inFlightRequests.get(cacheKey);
  if (existing) {
    return existing;
  }

  const requestPromise = (async (): Promise<string | null> => {
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller
      ? setTimeout(() => controller.abort(), REVERSE_GEOCODE_TIMEOUT_MS)
      : null;

    try {
      const url = `${NESHAN_REVERSE_API_URL}?lat=${encodeURIComponent(
        String(lat)
      )}&lng=${encodeURIComponent(String(lng))}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Api-Key': NESHAN_SERVICE_API_KEY,
        },
        signal: controller?.signal,
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as NeshanReversePayload;
      const label = extractPersianStreetDescription(data);
      if (label) {
        addressCache.set(cacheKey, label);
      }
      return label;
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, requestPromise);
  return requestPromise;
}

export function getCachedReverseGeocodeLabel(
  latitude?: number | null,
  longitude?: number | null
): string | null {
  if (!hasValidGeoPair(latitude, longitude)) return null;
  return addressCache.get(makeCoordCacheKey(latitude as number, longitude as number)) ?? null;
}
