import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import {
  addSmsErrorListener,
  addSmsReceivedListener,
  getAndroidAppSignatures,
  isSmsUserConsentAvailable,
  startSmsUserConsent,
  stopSmsUserConsent,
} from '../../modules/sms-user-consent';
import { extractOtpCodeFromSms } from '@/utils/otp-sms';

interface UseSmsOtpAutofillOptions {
  active: boolean;
  expectedLength?: number;
  onCodeReceived: (code: string) => void;
}

/**
 * Handles SMS OTP autofill across platforms:
 * - Android Native: Pre-arms Google Play Services SMS User Consent BEFORE send-otp fires
 *   (no race condition, fixed Android 11+ package visibility bug).
 * - Web (Android Chrome): Subscribes to WebOTP API (`navigator.credentials.get({ otp })`).
 * - iOS: Relies on `textContentType="oneTimeCode"` on the OTP TextInput.
 */
export function useSmsOtpAutofill({
  active,
  expectedLength = 6,
  onCodeReceived,
}: UseSmsOtpAutofillOptions) {
  const onCodeReceivedRef = useRef(onCodeReceived);
  const preArmedRef = useRef(false);

  useEffect(() => {
    onCodeReceivedRef.current = onCodeReceived;
  }, [onCodeReceived]);

  // Keep native event listeners subscribed for the entire lifetime of the Login screen
  // so pre-armed SMS events arriving during the phone -> otp transition are never missed.
  useEffect(() => {
    if (Platform.OS !== 'android' || !isSmsUserConsentAvailable()) {
      return;
    }

    const receivedSub = addSmsReceivedListener((event) => {
      preArmedRef.current = false;
      const code = extractOtpCodeFromSms(event?.message, expectedLength);
      if (code) {
        onCodeReceivedRef.current(code);
      }
    });

    const errorSub = addSmsErrorListener((event) => {
      preArmedRef.current = false;
      console.log('[OTP-SMS] Status:', event?.code, event?.message);
    });

    return () => {
      receivedSub?.remove();
      errorSub?.remove();
      stopSmsUserConsent().catch(() => {});
      preArmedRef.current = false;
    };
  }, [expectedLength]);

  /**
   * Call BEFORE invoking sendOtp() so the Android SMS listener is active
   * before the SMS leaves the backend (eliminating the fast-SMS race condition).
   */
  const prepareBeforeSendOtp = useCallback(async () => {
    if (Platform.OS !== 'android' || !isSmsUserConsentAvailable()) {
      return;
    }
    try {
      await startSmsUserConsent(null);
      preArmedRef.current = true;
    } catch (err: any) {
      preArmedRef.current = false;
      console.log('[OTP-SMS] Could not pre-arm SMS consent:', err?.message);
    }
  }, []);

  const restartConsent = useCallback(() => {
    void prepareBeforeSendOtp();
  }, [prepareBeforeSendOtp]);

  // If OTP step becomes active and was NOT already pre-armed, start listening immediately.
  // Also starts WebOTP listener on Android Chrome browsers.
  useEffect(() => {
    if (!active) {
      return;
    }

    if (Platform.OS === 'android' && isSmsUserConsentAvailable()) {
      if (!preArmedRef.current) {
        void prepareBeforeSendOtp();
      }
      return;
    }

    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      'OTPCredential' in (globalThis as any) &&
      navigator.credentials &&
      typeof navigator.credentials.get === 'function'
    ) {
      const ac = new AbortController();
      (navigator.credentials as any)
        .get({
          otp: { transport: ['sms'] },
          signal: ac.signal,
        })
        .then((otp: any) => {
          const code = extractOtpCodeFromSms(otp?.code, expectedLength);
          if (code) {
            onCodeReceivedRef.current(code);
          }
        })
        .catch(() => {
          // User dismissed or aborted
        });

      return () => {
        ac.abort();
      };
    }
  }, [active, expectedLength, prepareBeforeSendOtp]);

  return {
    isSmsConsentSupported:
      Platform.OS === 'android' && isSmsUserConsentAvailable(),
    prepareBeforeSendOtp,
    restartConsent,
    getAndroidAppSignatures,
  };
}
