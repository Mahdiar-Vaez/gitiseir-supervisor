import * as Location from 'expo-location';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

// Default fallback coordinates (Tehran center) when GPS hardware is off
export const DEFAULT_COORDINATES: Coordinates = {
  latitude: 35.7219,
  longitude: 51.3347,
};

/**
 * Safely obtain current device coordinates with permission check and last-known fallback.
 * Logs with console.log in English to avoid triggering React Native LogBox warning banners.
 */
export async function getCurrentCoordinates(): Promise<Coordinates> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      console.log('[GPS] Location permission not granted, using default coordinates');
      return DEFAULT_COORDINATES;
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    return {
      latitude: Number(location.coords.latitude.toFixed(6)),
      longitude: Number(location.coords.longitude.toFixed(6)),
    };
  } catch (error: any) {
    try {
      const lastKnown = await Location.getLastKnownPositionAsync();
      if (lastKnown?.coords) {
        console.log('[GPS] Using last known position');
        return {
          latitude: Number(lastKnown.coords.latitude.toFixed(6)),
          longitude: Number(lastKnown.coords.longitude.toFixed(6)),
        };
      }
    } catch {
      // Ignore secondary error
    }
    console.log('[GPS] Could not fetch live device position, using default coordinates:', error?.message);
    return DEFAULT_COORDINATES;
  }
}

/**
 * Safely tries to obtain real device coordinates without throwing or stalling UI actions.
 * Returns null instead of dummy fallback coordinates when permission is denied or GPS is unavailable.
 */
export async function getOptionalCurrentCoordinates(
  timeoutMs = 3500
): Promise<Coordinates | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return null;
    }

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    try {
      const location = await Promise.race([
        Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }),
        new Promise<null>((resolve) => {
          timeoutId = setTimeout(() => resolve(null), timeoutMs);
        }),
      ]);

      if (location?.coords) {
        return {
          latitude: Number(location.coords.latitude.toFixed(6)),
          longitude: Number(location.coords.longitude.toFixed(6)),
        };
      }
    } finally {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    }

    const lastKnown = await Location.getLastKnownPositionAsync();
    if (lastKnown?.coords) {
      return {
        latitude: Number(lastKnown.coords.latitude.toFixed(6)),
        longitude: Number(lastKnown.coords.longitude.toFixed(6)),
      };
    }

    return null;
  } catch (error: any) {
    console.log('[GPS] Optional coordinates unavailable:', error?.message);
    return null;
  }
}
