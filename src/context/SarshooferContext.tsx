import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  TodayDriverItem,
  ArrivalStatus,
  CreateLangiPayload,
  LangiRequestItem,
  SupervisorDailyBoardResult,
  CompanyServiceLocation,
  TodayExecutionSummaryResult,
} from '@/services/api/types';
import {
  getTodayDriverAssignmentsApi,
  submitDriverArrivalVerificationApi,
  submitDriverAbsentVerificationApi,
  submitLangiRequestApi,
} from '@/services/api/sarshoofer';
import {
  getTodayExecutionSummaryApi,
  getServiceLocationsApi,
} from '@/services/api/supervisor';
import {
  Coordinates,
  getOptionalCurrentCoordinates,
} from '@/services/location/gps';
import { resolveSelectedServiceLocationId } from '@/utils/supervisor-locations';
import { toPersianDigits } from '@/utils/persian-digits';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

export interface SavedBankEntry {
  value: string;
  ownerName: string;
}

export interface SarshooferStats {
  totalDrivers: number;
  arrivedCount: number;
  driverConfirmedCount: number;
  completedByDriverCount: number;
  notArrivedCount: number;
  pendingCount: number;
  langiCount: number;
}

interface SarshooferContextValue {
  drivers: TodayDriverItem[];
  dailyBoard: SupervisorDailyBoardResult | null;
  serviceLocations: CompanyServiceLocation[];
  companyServiceLocationId: number | null;
  locationsLoaded: boolean;
  locationError: string | null;
  isLocationAssignedByLogin: boolean;
  canSwitchServiceLocation: boolean;
  entering: boolean | undefined;
  setCompanyServiceLocationId: (id: number) => void;
  setEntering: (val: boolean | undefined) => void;
  langiList: LangiRequestItem[];
  stats: SarshooferStats;
  todayExecutionSummary: TodayExecutionSummaryResult | null;
  loading: boolean;
  refreshing: boolean;
  lastCoordinates: Coordinates | null;
  savedShabas: SavedBankEntry[];
  savedCards: SavedBankEntry[];
  refreshFleet: () => Promise<void>;
  refreshTodaySummary: () => Promise<void>;
  confirmDriverArrival: (
    tripWorkCalendarId: string,
    status: ArrivalStatus,
    note?: string,
    isDelayed?: boolean,
    delayMinutes?: number
  ) => Promise<{
    success: boolean;
    message: string;
    verifiedAtTime: string;
  }>;
  confirmBulkDriversArrival: (
    tripWorkCalendarIds: string[],
    note?: string
  ) => Promise<{
    succeededCount: number;
    failedCount: number;
  }>;
  markDriverAbsent: (
    tripWorkCalendarId: string,
    reason: string
  ) => Promise<{
    success: boolean;
    message: string;
    verifiedAtTime: string;
  }>;
  submitLangiRequest: (payload: CreateLangiPayload) => Promise<{
    success: boolean;
    message: string;
    langiItem: LangiRequestItem;
  }>;
}

const SarshooferContext = createContext<SarshooferContextValue | null>(null);

export function SarshooferProvider({ children }: { children: React.ReactNode }) {
  const { token, isAuthenticated, companyServiceId } = useAuth();
  const { showSuccess, showError } = useToast();

  const [drivers, setDrivers] = useState<TodayDriverItem[]>([]);
  const [dailyBoard, setDailyBoard] = useState<SupervisorDailyBoardResult | null>(null);
  const [serviceLocations, setServiceLocations] = useState<CompanyServiceLocation[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(null);
  const [locationsLoaded, setLocationsLoaded] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [entering, setEnteringState] = useState<boolean | undefined>(undefined);

  const selectedLocationIdRef = useRef<number | null>(null);
  const enteringRef = useRef<boolean | undefined>(undefined);
  const serviceLocationsRef = useRef<CompanyServiceLocation[]>([]);

  const isLocationAssignedByLogin =
    serviceLocations.length === 1 ||
    Boolean(companyServiceId && companyServiceId > 0);
  const canSwitchServiceLocation = serviceLocations.length > 1;
  const companyServiceLocationId = selectedLocationId;

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [lastCoordinates, setLastCoordinates] = useState<Coordinates | null>(null);

  const [savedShabas, setSavedShabas] = useState<SavedBankEntry[]>([]);
  const [savedCards, setSavedCards] = useState<SavedBankEntry[]>([]);

  const [todayExecutionSummary, setTodayExecutionSummary] =
    useState<TodayExecutionSummaryResult | null>(null);

  const refreshTodaySummary = useCallback(
    async (explicitLocationId?: number | null) => {
      const targetLocationId =
        explicitLocationId !== undefined
          ? explicitLocationId
          : selectedLocationIdRef.current;

      if (!token || !isAuthenticated || !targetLocationId) {
        setTodayExecutionSummary(null);
        return;
      }

      try {
        const res = await getTodayExecutionSummaryApi(token, targetLocationId);
        if (res?.result) {
          setTodayExecutionSummary(res.result);
        }
      } catch (err: any) {
        if (err?.statusCode === 403) {
          setTodayExecutionSummary(null);
        }
        console.log('[SarshooferContext] today-execution-summary info:', err?.message);
      }
    },
    [token, isAuthenticated]
  );

  const loadBoardAndSummary = useCallback(
    async (
      targetLocationId: number,
      targetEntering: boolean | undefined
    ) => {
      if (!token || !isAuthenticated) return;

      setLocationError(null);
      const { drivers: fetchedDrivers, dailyBoard: fetchedBoard } =
        await getTodayDriverAssignmentsApi(
          token,
          targetLocationId,
          targetEntering
        );
      setDrivers(fetchedDrivers);
      setDailyBoard(fetchedBoard);
      await refreshTodaySummary(targetLocationId);
    },
    [token, isAuthenticated, refreshTodaySummary]
  );

  const loadData = useCallback(async () => {
    if (!token || !isAuthenticated) {
      serviceLocationsRef.current = [];
      selectedLocationIdRef.current = null;
      setDrivers([]);
      setDailyBoard(null);
      setServiceLocations([]);
      setSelectedLocationId(null);
      setLocationsLoaded(false);
      setLocationError(null);
      setTodayExecutionSummary(null);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setLoading(true);
      setLocationError(null);

      const locs = await getServiceLocationsApi(token);
      serviceLocationsRef.current = locs;
      setServiceLocations(locs);
      setLocationsLoaded(true);

      const effectiveLocationId = resolveSelectedServiceLocationId({
        locations: locs,
        currentSelectedId: selectedLocationIdRef.current,
        loginCompanyServiceId: companyServiceId,
      });

      selectedLocationIdRef.current = effectiveLocationId;
      setSelectedLocationId(effectiveLocationId);

      if (effectiveLocationId === null) {
        setDrivers([]);
        setDailyBoard(null);
        setTodayExecutionSummary(null);
        return;
      }

      await loadBoardAndSummary(effectiveLocationId, enteringRef.current);
    } catch (err: any) {
      setDrivers([]);
      setDailyBoard(null);
      setTodayExecutionSummary(null);
      setLocationsLoaded(true);
      const msg =
        err?.statusCode === 403
          ? err?.message || 'شما دسترسی مجاز برای مشاهده اطلاعات این محل خدمت را ندارید.'
          : err?.message || 'خطا در دریافت اطلاعات بورد روزانه سرشوفر از سرور.';
      setLocationError(msg);
      showError(msg, 'خطای دریافت بورد روزانه');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, isAuthenticated, companyServiceId, loadBoardAndSummary, showError]);

  const setCompanyServiceLocationId = useCallback(
    (id: number) => {
      if (!serviceLocationsRef.current.some((loc) => loc.id === id)) {
        return;
      }
      if (selectedLocationIdRef.current === id) {
        return;
      }
      selectedLocationIdRef.current = id;
      setSelectedLocationId(id);
      setLoading(true);
      loadBoardAndSummary(id, enteringRef.current)
        .catch((err: any) => {
          setDrivers([]);
          setDailyBoard(null);
          setTodayExecutionSummary(null);
          const msg =
            err?.statusCode === 403
              ? err?.message || 'دسترسی شما به این محل خدمت مجاز نیست.'
              : err?.message || 'خطا در دریافت بورد محل خدمت انتخابی.';
          setLocationError(msg);
          showError(msg, 'خطای تغییر محل خدمت');
        })
        .finally(() => {
          setLoading(false);
        });
    },
    [loadBoardAndSummary, showError]
  );

  const setEntering = useCallback(
    (val: boolean | undefined) => {
      enteringRef.current = val;
      setEnteringState(val);
      const targetId = selectedLocationIdRef.current;
      if (!targetId) return;

      setLoading(true);
      loadBoardAndSummary(targetId, val)
        .catch((err: any) => {
          const msg = err?.message || 'خطا در بروزرسانی فیلتر جهت سرویس.';
          showError(msg, 'خطای دریافت بورد روزانه');
        })
        .finally(() => {
          setLoading(false);
        });
    },
    [loadBoardAndSummary, showError]
  );

  const syncBoardSilently = useCallback(async () => {
    const targetId = selectedLocationIdRef.current;
    if (!token || !isAuthenticated || !targetId) return;
    try {
      const { drivers: fetchedDrivers, dailyBoard: fetchedBoard } =
        await getTodayDriverAssignmentsApi(token, targetId, enteringRef.current);
      setDrivers(fetchedDrivers);
      setDailyBoard(fetchedBoard);
    } catch (err: any) {
      console.log('[SarshooferContext] silent board resync info:', err?.message);
    }
  }, [token, isAuthenticated]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      await Promise.resolve();
      if (active) {
        await loadData();
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [loadData]);

  const refreshFleet = useCallback(async () => {
    setRefreshing(true);
    await loadData();
  }, [loadData]);

  const confirmDriverArrival = useCallback(
    async (
      tripWorkCalendarId: string,
      status: ArrivalStatus,
      note?: string,
      isDelayed?: boolean,
      delayMinutes?: number
    ) => {
      try {
        const gpsCoords =
          status === 'arrived' ? await getOptionalCurrentCoordinates() : null;
        if (gpsCoords) {
          setLastCoordinates(gpsCoords);
        }

        const res = await submitDriverArrivalVerificationApi(
          tripWorkCalendarId,
          status,
          note,
          isDelayed,
          delayMinutes,
          token,
          gpsCoords
        );

        const resolvedNote =
          note ||
          (status === 'arrived'
            ? 'تأیید حضور توسط سرشوفر'
            : 'ثبت عدم حضور راننده توسط سرشوفر');

        setDrivers((prev) =>
          prev.map((d) => {
            if (d.tripWorkCalendarId !== tripWorkCalendarId) return d;

            if (status === 'not_arrived') {
              return {
                ...d,
                arrivalStatus: 'not_arrived',
                isConfirmedBySupervisor: true,
                supervisorNote: resolvedNote,
                isDelayed: false,
                delayMinutes: null,
                executionStatus: 4,
                executionStatusTitle: 'عدم حضور راننده (غیبت)',
                gpsStamp: {
                  latitude: 0,
                  longitude: 0,
                  verifiedAtTime: res.verifiedAtTime,
                  note: resolvedNote,
                },
              };
            }

            return {
              ...d,
              arrivalStatus: 'arrived',
              isConfirmedBySupervisor: true,
              supervisorNote: resolvedNote,
              isDelayed: Boolean(res.isDelayed),
              delayMinutes: res.delayMinutes ?? null,
              gpsStamp: {
                latitude: gpsCoords?.latitude ?? 0,
                longitude: gpsCoords?.longitude ?? 0,
                verifiedAtTime: res.verifiedAtTime,
                note: resolvedNote,
              },
            };
          })
        );

        showSuccess(res.message, 'ثبت وضعیت حضور');
        await Promise.allSettled([syncBoardSilently(), refreshTodaySummary()]);

        return {
          success: res.success,
          message: res.message,
          verifiedAtTime: res.verifiedAtTime,
        };
      } catch (err: any) {
        showError(
          err?.message || 'خطا در ثبت حضور راننده در سرور.',
          'خطا در تأیید حضور'
        );
        throw err;
      }
    },
    [token, showSuccess, showError, syncBoardSilently, refreshTodaySummary]
  );

  const confirmBulkDriversArrival = useCallback(
    async (tripWorkCalendarIds: string[], note?: string) => {
      const targetIds = Array.from(
        new Set(tripWorkCalendarIds.filter((id) => Boolean(id && id.trim())))
      );
      if (targetIds.length === 0) {
        return { succeededCount: 0, failedCount: 0 };
      }

      const gpsCoords = await getOptionalCurrentCoordinates();
      if (gpsCoords) {
        setLastCoordinates(gpsCoords);
      }

      const effectiveNote =
        note?.trim() || 'تأیید دسته‌جمعی حضور راننده توسط سرشوفر';
      const succeededIds = new Map<string, string>();
      let failedCount = 0;
      let lastErrorMessage = '';

      for (const id of targetIds) {
        try {
          const res = await submitDriverArrivalVerificationApi(
            id,
            'arrived',
            effectiveNote,
            false,
            undefined,
            token,
            gpsCoords
          );
          succeededIds.set(id, res.verifiedAtTime);
        } catch (err: any) {
          failedCount += 1;
          lastErrorMessage =
            err?.message || 'خطا در تأیید برخی از رانندگان در سرور.';
        }
      }

      if (succeededIds.size > 0) {
        setDrivers((prev) =>
          prev.map((d) => {
            const verifiedTime = succeededIds.get(d.tripWorkCalendarId);
            if (!verifiedTime) return d;

            return {
              ...d,
              arrivalStatus: 'arrived',
              isConfirmedBySupervisor: true,
              supervisorNote: effectiveNote,
              isDelayed: false,
              delayMinutes: null,
              gpsStamp: {
                latitude: gpsCoords?.latitude ?? 0,
                longitude: gpsCoords?.longitude ?? 0,
                verifiedAtTime: verifiedTime,
                note: effectiveNote,
              },
            };
          })
        );
        await Promise.allSettled([syncBoardSilently(), refreshTodaySummary()]);
      }

      const succeededCount = succeededIds.size;
      if (succeededCount > 0 && failedCount === 0) {
        showSuccess(
          `حضور ${toPersianDigits(succeededCount)} راننده با موفقیت در سامانه ثبت شد.`,
          'تأیید یک‌باره رانندگان'
        );
      } else if (succeededCount > 0 && failedCount > 0) {
        showError(
          `حضور ${toPersianDigits(succeededCount)} راننده ثبت شد، اما ${toPersianDigits(failedCount)} مورد با خطا مواجه شد: ${lastErrorMessage}`,
          'نتیجه تأیید یک‌باره'
        );
      } else if (failedCount > 0) {
        showError(
          lastErrorMessage || 'خطا در تأیید دسته‌جمعی رانندگان در سرور.',
          'خطا در تأیید یک‌باره'
        );
      }

      return { succeededCount, failedCount };
    },
    [token, showSuccess, showError, syncBoardSilently, refreshTodaySummary]
  );

  const markDriverAbsent = useCallback(
    async (tripWorkCalendarId: string, reason: string) => {
      try {
        const res = await submitDriverAbsentVerificationApi(
          tripWorkCalendarId,
          reason,
          token
        );

        const resolvedReason = reason || 'عدم حضور راننده';

        setDrivers((prev) =>
          prev.map((d) =>
            d.tripWorkCalendarId === tripWorkCalendarId
              ? {
                  ...d,
                  arrivalStatus: 'not_arrived',
                  isConfirmedBySupervisor: true,
                  supervisorNote: resolvedReason,
                  executionStatus: 4,
                  executionStatusTitle: 'عدم حضور راننده (غیبت)',
                  gpsStamp: {
                    latitude: 0,
                    longitude: 0,
                    verifiedAtTime: res.verifiedAtTime,
                    note: resolvedReason,
                  },
                }
              : d
          )
        );

        showSuccess(res.message, 'ثبت عدم حضور');
        await Promise.allSettled([syncBoardSilently(), refreshTodaySummary()]);

        return {
          success: res.success,
          message: res.message,
          verifiedAtTime: res.verifiedAtTime,
        };
      } catch (err: any) {
        showError(
          err?.message || 'خطا در ثبت عدم حضور راننده در سرور.',
          'خطا در ثبت غیبت'
        );
        throw err;
      }
    },
    [token, showSuccess, showError, syncBoardSilently, refreshTodaySummary]
  );

  const submitLangiRequest = useCallback(
    async (payload: CreateLangiPayload) => {
      try {
        const res = await submitLangiRequestApi(payload, token);

        const fullName = `${payload.name} ${payload.family}`.trim();
        if (payload.paymentType === 'shaba' && payload.cardAccountNumber) {
          setSavedShabas((prev) => {
            if (prev.some((s) => s.value === payload.cardAccountNumber)) return prev;
            return [{ value: payload.cardAccountNumber, ownerName: fullName }, ...prev].slice(0, 8);
          });
        } else if (payload.paymentType === 'card' && payload.cardNumber) {
          setSavedCards((prev) => {
            if (prev.some((c) => c.value === payload.cardNumber)) return prev;
            return [{ value: payload.cardNumber, ownerName: fullName }, ...prev].slice(0, 8);
          });
        }

        setDrivers((prev) =>
          prev.map((d) =>
            d.tripWorkCalendarId === payload.tripWorkCalendarId
              ? {
                  ...d,
                  hasLangi: true,
                  actualDriverFullName: fullName,
                  actualDriverMobile: payload.phoneNumber,
                  langi: res.langiItem,
                }
              : d
          )
        );

        showSuccess(res.message, 'ثبت راننده موقت (لنگی)');
        await Promise.allSettled([syncBoardSilently(), refreshTodaySummary()]);
        return res;
      } catch (err: any) {
        showError(
          err?.message || 'خطا در ثبت راننده موقت (لنگی) در سرور.',
          'خطا در ثبت راننده موقت (لنگی)'
        );
        throw err;
      }
    },
    [token, showSuccess, showError, syncBoardSilently, refreshTodaySummary]
  );

  const langiList = useMemo<LangiRequestItem[]>(() => {
    return drivers.filter((d) => d.hasLangi && d.langi).map((d) => d.langi!);
  }, [drivers]);

  const stats = useMemo<SarshooferStats>(() => {
    const totalDrivers = drivers.length;
    const arrivedCount = drivers.filter(
      (d) => d.isConfirmedBySupervisor && d.executionStatus !== 4 && d.arrivalStatus === 'arrived'
    ).length;
    const driverConfirmedCount = drivers.filter(
      (d) =>
        d.driverConfirmedArrival ||
        d.executionStatus === 1 ||
        d.executionStatus === 3 ||
        Boolean(d.startedAtUtc) ||
        Boolean(d.endedAtUtc)
    ).length;
    const completedByDriverCount = drivers.filter(
      (d) => d.executionStatus === 3 || Boolean(d.endedAtUtc)
    ).length;
    const notArrivedCount = drivers.filter(
      (d) => d.arrivalStatus === 'not_arrived' || d.executionStatus === 4
    ).length;
    const pendingCount = drivers.filter(
      (d) =>
        !d.isConfirmedBySupervisor &&
        d.arrivalStatus === 'pending' &&
        d.executionStatus !== 6
    ).length;
    const langiCount = drivers.filter((d) => d.hasLangi).length;
    return {
      totalDrivers,
      arrivedCount,
      driverConfirmedCount,
      completedByDriverCount,
      notArrivedCount,
      pendingCount,
      langiCount,
    };
  }, [drivers]);

  const value = useMemo<SarshooferContextValue>(
    () => ({
      drivers,
      dailyBoard,
      serviceLocations,
      companyServiceLocationId,
      locationsLoaded,
      locationError,
      isLocationAssignedByLogin,
      canSwitchServiceLocation,
      entering,
      setCompanyServiceLocationId,
      setEntering,
      langiList,
      stats,
      todayExecutionSummary,
      loading,
      refreshing,
      lastCoordinates,
      savedShabas,
      savedCards,
      refreshFleet,
      refreshTodaySummary,
      confirmDriverArrival,
      confirmBulkDriversArrival,
      markDriverAbsent,
      submitLangiRequest,
    }),
    [
      drivers,
      dailyBoard,
      serviceLocations,
      companyServiceLocationId,
      locationsLoaded,
      locationError,
      isLocationAssignedByLogin,
      canSwitchServiceLocation,
      setCompanyServiceLocationId,
      entering,
      setEntering,
      langiList,
      stats,
      todayExecutionSummary,
      loading,
      refreshing,
      lastCoordinates,
      savedShabas,
      savedCards,
      refreshFleet,
      refreshTodaySummary,
      confirmDriverArrival,
      confirmBulkDriversArrival,
      markDriverAbsent,
      submitLangiRequest,
    ]
  );

  return <SarshooferContext.Provider value={value}>{children}</SarshooferContext.Provider>;
}

export function useSarshoofer(): SarshooferContextValue {
  const ctx = useContext(SarshooferContext);
  if (!ctx) {
    throw new Error('useSarshoofer must be used within a SarshooferProvider');
  }
  return ctx;
}
