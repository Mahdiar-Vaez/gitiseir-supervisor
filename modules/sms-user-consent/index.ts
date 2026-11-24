import { requireOptionalNativeModule, type EventSubscription } from 'expo';
import { Platform } from 'react-native';

export interface SmsReceivedEvent {
  message: string;
}

export interface SmsErrorEvent {
  code: string;
  message: string;
}

interface SmsUserConsentNativeInterface {
  startSmsConsent(senderPhoneNumber?: string | null): Promise<boolean>;
  stopSmsConsent(): Promise<boolean>;
  addListener(
    eventName: 'onSmsReceived',
    listener: (event: SmsReceivedEvent) => void
  ): EventSubscription;
  addListener(
    eventName: 'onSmsError',
    listener: (event: SmsErrorEvent) => void
  ): EventSubscription;
}

const nativeModule =
  Platform.OS === 'android'
    ? requireOptionalNativeModule<SmsUserConsentNativeInterface>('SmsUserConsent')
    : null;

/**
 * Returns true only on Android builds that include the SmsUserConsent native module.
 * Safely evaluates to false on Expo Go, iOS, and Web.
 */
export function isSmsUserConsentAvailable(): boolean {
  return nativeModule !== null;
}

/**
 * Starts listening for one incoming OTP SMS via Android SMS User Consent API.
 */
export async function startSmsUserConsent(
  senderPhoneNumber: string | null = null
): Promise<boolean> {
  if (!nativeModule) {
    return false;
  }
  return await nativeModule.startSmsConsent(senderPhoneNumber);
}

/**
 * Stops any active SMS User Consent broadcast listener.
 */
export async function stopSmsUserConsent(): Promise<boolean> {
  if (!nativeModule) {
    return false;
  }
  return await nativeModule.stopSmsConsent();
}

/**
 * Subscribes to consented OTP SMS delivery events.
 */
export function addSmsReceivedListener(
  listener: (event: SmsReceivedEvent) => void
): EventSubscription | null {
  if (!nativeModule) {
    return null;
  }
  return nativeModule.addListener('onSmsReceived', listener);
}

/**
 * Subscribes to SMS User Consent cancellation or timeout events.
 */
export function addSmsErrorListener(
  listener: (event: SmsErrorEvent) => void
): EventSubscription | null {
  if (!nativeModule) {
    return null;
  }
  return nativeModule.addListener('onSmsError', listener);
}
