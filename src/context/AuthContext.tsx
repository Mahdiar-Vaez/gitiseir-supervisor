import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AuthUser, LoginResult, SupervisorMobileProfileResult } from '@/services/api/types';
import { sendOtpApi, loginApi } from '@/services/api/auth';
import { getSupervisorProfileApi } from '@/services/api/supervisor';
import { secureStorage, STORAGE_KEYS } from '@/services/storage/secure-storage';
import { resetVerificationAttempts } from '@/utils/security';
import { evaluateSupervisorProfileGate } from '@/utils/supervisor-auth';

export interface AuthContextType {
  token: string | null;
  user: AuthUser | null;
  companyServiceId: number | null;
  isDriver: boolean;
  isAdmin: boolean;
  isLeadDriver: boolean;
  tokenExpireDate: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  sendOtp: (mobile: string) => Promise<{ success: boolean; message: string }>;
  login: (
    mobile: string,
    code: string
  ) => Promise<{ success: boolean; message: string; user?: AuthUser }>;
  updateUserFacePhoto: (facePhotoPath: string | null) => Promise<void>;
  logout: () => Promise<void>;
}

function extractCompanyServiceIdFromJwt(jwtToken?: string | null): number | null {
  if (!jwtToken) return null;
  try {
    const parts = jwtToken.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const globalBuffer = (globalThis as Record<string, any>).Buffer;
    const decoded =
      typeof atob === 'function'
        ? atob(padded)
        : globalBuffer
        ? globalBuffer.from(padded, 'base64').toString('utf8')
        : '';
    if (!decoded) return null;
    const payload = JSON.parse(decoded);
    const raw =
      payload?.CompanyServiceId ??
      payload?.companyServiceId ??
      payload?.CompanyServiceLocationId;
    const num = Number(raw);
    return !Number.isNaN(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [companyServiceId, setCompanyServiceId] = useState<number | null>(null);
  const [isDriver, setIsDriver] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [isLeadDriver, setIsLeadDriver] = useState<boolean>(true);
  const [tokenExpireDate, setTokenExpireDate] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function restoreSession() {
      try {
        const [savedToken, savedUserJson, savedExpire] = await Promise.all([
          secureStorage.getItem(STORAGE_KEYS.TOKEN),
          secureStorage.getItem(STORAGE_KEYS.USER),
          secureStorage.getItem(STORAGE_KEYS.EXPIRE),
        ]);

        if (savedToken && savedUserJson) {
          if (savedExpire) {
            const expireTimestamp = new Date(savedExpire).getTime();
            if (!isNaN(expireTimestamp) && expireTimestamp <= Date.now()) {
              await Promise.all([
                secureStorage.removeItem(STORAGE_KEYS.TOKEN),
                secureStorage.removeItem(STORAGE_KEYS.USER),
                secureStorage.removeItem(STORAGE_KEYS.EXPIRE),
              ]);
              setIsLoading(false);
              return;
            }
          }

          const parsedUser = JSON.parse(savedUserJson) as AuthUser & {
            _isAdmin?: boolean;
            _isDriver?: boolean;
            _isLeadDriver?: boolean;
          };
          const resolvedServiceId =
            (parsedUser?.companyServiceId && Number(parsedUser.companyServiceId) > 0
              ? Number(parsedUser.companyServiceId)
              : null) ?? extractCompanyServiceIdFromJwt(savedToken);

          const roleNames = Array.isArray(parsedUser?.userRoles)
            ? parsedUser.userRoles.map((ur) => String(ur?.role?.name || '').toLowerCase())
            : [];
          const restoredIsAdmin =
            typeof parsedUser?._isAdmin === 'boolean'
              ? parsedUser._isAdmin
              : roleNames.some((r) => r.includes('admin'));
          const restoredIsDriver =
            typeof parsedUser?._isDriver === 'boolean'
              ? parsedUser._isDriver
              : Boolean(parsedUser?.driverId) || roleNames.some((r) => r.includes('driver'));
          const restoredIsLeadDriver =
            typeof parsedUser?._isLeadDriver === 'boolean' ? parsedUser._isLeadDriver : true;

          const enrichedUser: AuthUser = {
            ...parsedUser,
            companyServiceId: resolvedServiceId,
          };

          setToken(savedToken);
          setUser(enrichedUser);
          setCompanyServiceId(resolvedServiceId);
          setIsAdmin(restoredIsAdmin);
          setIsDriver(restoredIsDriver);
          setTokenExpireDate(savedExpire);
          setIsLeadDriver(restoredIsLeadDriver);
        }
      } catch (error) {
        console.log('[AuthContext] Error restoring session:', error);
      } finally {
        setIsLoading(false);
      }
    }

    restoreSession();
  }, []);

  const sendOtp = useCallback(async (mobile: string): Promise<{ success: boolean; message: string }> => {
    try {
      const response = await sendOtpApi(mobile);
      return {
        success: response.success,
        message: response.message || 'کد با موفقیت ارسال شد.',
      };
    } catch (error: any) {
      return {
        success: false,
        message: error.message || 'خطا در ارسال کد تایید.',
      };
    }
  }, []);

  const login = useCallback(
    async (
      mobile: string,
      code: string
    ): Promise<{ success: boolean; message: string; user?: AuthUser }> => {
      try {
        const response = await loginApi(mobile, code);
        const result: LoginResult = response.result;

        if (!result || !result.token) {
          throw new Error('پاسخ نامعتبر از سرور دریافت شد.');
        }

        // Strict Supervisor-only login gate via GET /api/SupervisorsMobile/SupervisorsProfile
        let supervisorProfile: SupervisorMobileProfileResult | null = null;
        let gateResult: { allowed: boolean; errorMessage?: string };

        try {
          const profileResponse = await getSupervisorProfileApi(result.token);
          gateResult = evaluateSupervisorProfileGate({
            profileResponse,
            isDriver: Boolean(result.isDriver),
          });
          if (gateResult.allowed && profileResponse.result) {
            supervisorProfile = profileResponse.result;
          }
        } catch (profileErr: any) {
          gateResult = evaluateSupervisorProfileGate({
            errorStatusCode: profileErr?.statusCode,
            errorMessage: profileErr?.message,
            isDriver: Boolean(result.isDriver),
          });
        }

        if (!gateResult.allowed) {
          return {
            success: false,
            message:
              gateResult.errorMessage ||
              'شما به عنوان سرشوفر ثبت نشده‌اید و امکان ورود به پنل سرشوفر را ندارید.',
          };
        }

        const resolvedServiceId =
          (result.companyServiceId && Number(result.companyServiceId) > 0
            ? Number(result.companyServiceId)
            : null) ??
          (result.user?.companyServiceId && Number(result.user.companyServiceId) > 0
            ? Number(result.user.companyServiceId)
            : null) ??
          extractCompanyServiceIdFromJwt(result.token);

        const enrichedUser: AuthUser & {
          _isAdmin?: boolean;
          _isDriver?: boolean;
          _isLeadDriver?: boolean;
        } = {
          ...result.user,
          name: supervisorProfile?.name || result.user?.name || '',
          family: supervisorProfile?.family || result.user?.family || '',
          phoneNumber: supervisorProfile?.phoneNumber || result.user?.phoneNumber || mobile,
          facePhotoPath:
            supervisorProfile?.facePhotoPath ?? result.user?.facePhotoPath ?? null,
          companyServiceId: resolvedServiceId,
          _isAdmin: Boolean(result.isAdmin),
          _isDriver: Boolean(result.isDriver),
          _isLeadDriver: Boolean(result.isLeadDriver ?? true),
        };

        await Promise.all([
          secureStorage.setItem(STORAGE_KEYS.TOKEN, result.token),
          secureStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(enrichedUser)),
          secureStorage.setItem(STORAGE_KEYS.EXPIRE, result.tokenExpireDate || ''),
        ]);

        resetVerificationAttempts(mobile);

        setToken(result.token);
        setUser(enrichedUser);
        setCompanyServiceId(resolvedServiceId);
        setIsDriver(Boolean(result.isDriver));
        setIsAdmin(Boolean(result.isAdmin));
        setIsLeadDriver(Boolean(result.isLeadDriver ?? true));
        setTokenExpireDate(result.tokenExpireDate);

        return {
          success: true,
          message: 'ورود به سامانه سرشوفر با موفقیت انجام شد.',
          user: enrichedUser,
        };
      } catch (error: any) {
        return {
          success: false,
          message: error.message || 'کد تایید نامعتبر است.',
        };
      }
    },
    []
  );

  const updateUserFacePhoto = useCallback(async (facePhotoPath: string | null): Promise<void> => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, facePhotoPath };
      secureStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updated)).catch((err) => {
        console.log('[AuthContext] Error persisting updated supervisor facePhotoPath:', err);
      });
      return updated;
    });
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await Promise.all([
        secureStorage.removeItem(STORAGE_KEYS.TOKEN),
        secureStorage.removeItem(STORAGE_KEYS.USER),
        secureStorage.removeItem(STORAGE_KEYS.EXPIRE),
      ]);
    } catch (error) {
      console.log('[AuthContext] Error during logout cleanup:', error);
    } finally {
      setToken(null);
      setUser(null);
      setCompanyServiceId(null);
      setIsDriver(false);
      setIsAdmin(false);
      setIsLeadDriver(false);
      setTokenExpireDate(null);
    }
  }, []);

  const value: AuthContextType = {
    token,
    user,
    companyServiceId,
    isDriver,
    isAdmin,
    isLeadDriver,
    tokenExpireDate,
    isAuthenticated: Boolean(token && user),
    isLoading,
    sendOtp,
    login,
    updateUserFacePhoto,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
