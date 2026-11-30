/**
 * Centralized Backend API Endpoints for Gitiseir Driver & Supervisor Mobile Apps
 * Base URL: https://backend.vaezprojects.ir
 */
export const API_ENDPOINTS = {
  AUTH: {
    SEND_OTP: '/api/Auth/send-otp',
    LOGIN: '/api/Auth/login',
  },

  DRIVER_TRIPS: {
    ACTIVE: '/api/driversMobile/Trip/active',
    TODAY: '/api/driversMobile/Trip/today',
    SUMMARY: (tripId: number | string) => `/api/driversMobile/Trip/${tripId}/summary`,
    START: (calendarDayId: string) => `/api/driversMobile/Trip/${calendarDayId}/start`,
    END: (calendarDayId: string) => `/api/driversMobile/Trip/${calendarDayId}/end`,
    STATIONS: (tripId: number | string) => `/api/driversMobile/Trip/${tripId}/stations`,
    VISIT_STATION: (tripId: number | string, tripStationId: number | string) =>
      `/api/driversMobile/Trip/${tripId}/stations/${tripStationId}/visit`,
    PERFORMANCE_SUMMARY: (driverId: number | string, year?: number, month?: number) => {
      let url = `/api/driversMobile/Trip/performance-summary?driverId=${driverId}`;
      if (year !== undefined) url += `&year=${year}`;
      if (month !== undefined) url += `&month=${month}`;
      return url;
    },
  },

  WORK_CALENDAR: {
    MONTHLY: (year: number, month: number, passengerId?: number | null) => {
      let url = `/api/my-work-calendar?year=${year}&month=${month}`;
      if (passengerId !== undefined && passengerId !== null) {
        url += `&passengerId=${passengerId}`;
      }
      return url;
    },
    DAY_TRIPS_GRID: (year: number, month: number, day: number) =>
      `/api/my-work-calendar/day-trips-grid?year=${year}&month=${month}&day=${day}`,
  },

  CONTACTS: {
    CREATE: '/api/Contacts',
  },

  MEDIA: {
    UPLOAD_DRIVER_PROFILE: '/api/Media/driver-profile',
    UPLOAD_ADMIN: '/api/administration/Media',
  },

  SUPERVISOR: {
    PROFILE: '/api/SupervisorsMobile/SupervisorsProfile',
    UPDATE_FACE_PHOTO: '/api/SupervisorsMobile/SupervisorsProfile/face-photo',
    MY_LOCATIONS: '/api/SupervisorsMobile/Trip/my-locations',
    DAILY_BOARD: (companyServiceLocationId: number, entering?: boolean) => {
      let url = `/api/SupervisorsMobile/Trip/daily-board?companyServiceLocationId=${companyServiceLocationId}`;
      if (entering !== undefined && entering !== null) {
        url += `&entering=${entering}`;
      }
      return url;
    },
    CONFIRM_ATTENDANCE: '/api/SupervisorsMobile/Trip/confirm-attendance',
    MARK_ABSENT: '/api/SupervisorsMobile/Trip/mark-driver-absent',
    TODAY_EXECUTION_SUMMARY: (companyServiceLocationId?: number | null) => {
      if (
        companyServiceLocationId !== undefined &&
        companyServiceLocationId !== null
      ) {
        return `/api/SupervisorsMobile/Trip/today-execution-summary?companyServiceLocationId=${companyServiceLocationId}`;
      }
      return '/api/SupervisorsMobile/Trip/today-execution-summary';
    },
    ASSIGN_TEMPORARY_DRIVER: '/api/SupervisorsMobile/Trip/assign-temporary-driver',
  },
} as const;
