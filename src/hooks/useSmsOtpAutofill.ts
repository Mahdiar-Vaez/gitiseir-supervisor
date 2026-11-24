import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import {
  addSmsErrorListener,
  addSmsReceivedListener,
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
 * Subscribes to Android's one-tap SMS User Consent prompt while OTP verification is active.
 * Safely degrades to a no-op on iOS, Web, and Expo Go where the native module is absent.
 */
export function useSmsOtpAutofill({
  active,
  expectedLength = 6,
  onCodeReceived,
}: UseSmsOtpAutofillOptions) {
  const onCodeReceivedRef = useRef(onCodeReceived);

  useEffect(() => {
    onCodeReceivedRef.current = onCodeReceived;
  }, [onCodeReceived]);

  const restartConsent = useCallback(() => {
    if (Platform.OS !== 'android' || !isSmsUserConsentAvailable()) {
      return;
    }
    startSmsUserConsent(null).catch((err) => {
      console.log('[OTP-SMS] Could not start SMS consent:', err?.message);
    });
  }, []);

  useEffect(() => {
    if (!active || Platform.OS !== 'android' || !isSmsUserConsentAvailable()) {
      return;
    }

    const receivedSub = addSmsReceivedListener((event) => {
      const code = extractOtpCodeFromSms(event?.message, expectedLength);
      if (code) {
        onCodeReceivedRef.current(code);
      }
    });

    const errorSub = addSmsErrorListener((event) => {
      console.log('[OTP-SMS] SMS consent status:', event?.code, event?.message);
    });

    startSmsUserConsent(null).catch((err) => {
      console.log('[OTP-SMS] SMS consent unavailable:', err?.message);
    });

    return () => {
      receivedSub?.remove();
      errorSub?.remove();
      stopSmsUserConsent().catch(() => {});
    };
  }, [active, expectedLength]);

  return {
    isSmsConsentSupported:
      Platform.OS === 'android' && isSmsUserConsentAvailable(),
    restartConsent,
  };
}
