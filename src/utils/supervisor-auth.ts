export interface SupervisorProfileCheckResult {
  allowed: boolean;
  errorMessage?: string;
}

/**
 * Produces a clear Persian login denial message when a non-supervisor (e.g. driver-only)
 * attempts to sign in to the Supervisor mobile app.
 */
export function buildNonSupervisorLoginMessage(
  isDriver: boolean,
  serverMessage?: string | null
): string {
  if (isDriver) {
    return 'شما به عنوان راننده ثبت شده‌اید و سرشوفر نیستید. لطفاً از اپلیکیشن راننده وارد شوید.';
  }
  const cleanServer = (serverMessage || '').trim();
  if (cleanServer && !/[a-zA-Z]/.test(cleanServer)) {
    return cleanServer;
  }
  return 'شما به عنوان سرشوفر ثبت نشده‌اید و امکان ورود به پنل سرشوفر را ندارید.';
}

/**
 * Validates the backend GET /api/SupervisorsMobile/SupervisorsProfile response
 * during login to strictly block non-supervisors.
 */
export function evaluateSupervisorProfileGate(params: {
  profileResponse?: {
    statusCode?: number;
    success?: boolean;
    message?: string | null;
    result?: any;
  } | null;
  errorStatusCode?: number;
  errorMessage?: string | null;
  isDriver: boolean;
}): SupervisorProfileCheckResult {
  const { profileResponse, errorStatusCode, errorMessage, isDriver } = params;

  if (errorStatusCode === 403) {
    return {
      allowed: false,
      errorMessage: buildNonSupervisorLoginMessage(isDriver, errorMessage),
    };
  }

  if (profileResponse) {
    const isRejected =
      profileResponse.success === false ||
      profileResponse.statusCode === 403 ||
      !profileResponse.result;

    if (isRejected) {
      return {
        allowed: false,
        errorMessage: buildNonSupervisorLoginMessage(
          isDriver,
          profileResponse.message
        ),
      };
    }

    return { allowed: true };
  }

  return {
    allowed: false,
    errorMessage:
      errorMessage ||
      'بررسی دسترسی سرشوفر با خطا مواجه شد. لطفاً دوباره تلاش کنید.',
  };
}
