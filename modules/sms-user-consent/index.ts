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
  getAppSignatures(): Promise<string[]>;
  startSmsConsent(senderPhoneNumber?: string | null): Promise<boolean>;
  startSmsRetriever(): Promise<boolean>;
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

export function isSmsUserConsentAvailable(): boolean {
  return nativeModule !== null;
}

export async function getAndroidAppSignatures(): Promise<string[]> {
  if (!nativeModule) return [];
  try {
    return await nativeModule.getAppSignatures();
  } catch {
    return [];
  }
}

export async function startSmsUserConsent(
  senderPhoneNumber: string | null = null
): Promise<boolean> {
  if (!nativeModule) return false;
  return await nativeModule.startSmsConsent(senderPhoneNumber);
}

export async function startSmsRetriever(): Promise<boolean> {
  if (!nativeModule) return false;
  return await nativeModule.startSmsRetriever();
}

export async function stopSmsUserConsent(): Promise<boolean> {
  if (!nativeModule) return false;
  return await nativeModule.stopSmsConsent();
}

export function addSmsReceivedListener(
  listener: (event: SmsReceivedEvent) => void
): EventSubscription | null {
  if (!nativeModule) return null;
  return nativeModule.addListener('onSmsReceived', listener);
}

export function addSmsErrorListener(
  listener: (event: SmsErrorEvent) => void
): EventSubscription | null {
  if (!nativeModule) return null;
  return nativeModule.addListener('onSmsError', listener);
}
