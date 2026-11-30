import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import { buildConfirmAttendancePayload } from '@/utils/supervisor-locations';
import {
  ApiResponse,
  CompanyServiceLocation,
  SupervisorDailyBoardResult,
  SupervisorMobileProfileResult,
  ConfirmAttendanceRequest,
  AssignTemporaryDriverRequest,
  MarkDriverAbsentRequest,
  TodayExecutionSummaryResult,
} from './types';

/**
 * Fetch logged-in supervisor's read-only profile and face photo.
 * Returns 403 / success=false if the authenticated user is not registered as a supervisor.
 * Endpoint: GET /api/SupervisorsMobile/SupervisorsProfile
 */
export async function getSupervisorProfileApi(
  token?: string | null
): Promise<ApiResponse<SupervisorMobileProfileResult | null>> {
  return await apiClient<SupervisorMobileProfileResult | null>(
    API_ENDPOINTS.SUPERVISOR.PROFILE,
    {
      method: 'GET',
      token,
    }
  );
}

/**
 * Persist supervisor's uploaded profile photo path (Strictly Pessimistic).
 * Exclusively updates the Supervisor profile record — never modifies Driver profile.
 * Endpoint: PUT /api/SupervisorsMobile/SupervisorsProfile/face-photo
 */
export async function updateSupervisorFacePhotoApi(
  facePhotoPath: string,
  token?: string | null
): Promise<ApiResponse<any>> {
  return await apiClient<any>(API_ENDPOINTS.SUPERVISOR.UPDATE_FACE_PHOTO, {
    method: 'PUT',
    body: JSON.stringify({ facePhotoPath }),
    token,
  });
}

/**
 * Fetch service locations assigned to the logged-in supervisor (or all active locations for SuperAdmin).
 * Endpoint: GET /api/SupervisorsMobile/Trip/my-locations
 */
export async function getServiceLocationsApi(
  token?: string | null
): Promise<CompanyServiceLocation[]> {
  const res = await apiClient<any>(API_ENDPOINTS.SUPERVISOR.MY_LOCATIONS, {
    method: 'GET',
    token,
  });

  const rawItems = Array.isArray(res?.result)
    ? res.result
    : Array.isArray(res?.result?.items)
    ? res.result.items
    : [];

  return rawItems
    .map((item: any) => {
      const locationId = Number(
        item.companyServiceLocationId ??
          item.CompanyServiceLocationId ??
          item.id ??
          item.Id ??
          0
      );
      if (!locationId || Number.isNaN(locationId)) {
        return null;
      }
      return {
        id: locationId,
        companyServiceLocationId: locationId,
        title: String(item.title ?? item.Title ?? `محل خدمت ${locationId}`),
        companyName:
          item.company?.name ?? item.companyName ?? item.CompanyName ?? null,
        isActive: item.isActive ?? true,
      };
    })
    .filter((loc: CompanyServiceLocation | null): loc is CompanyServiceLocation =>
      Boolean(loc && loc.isActive !== false)
    );
}

export async function getSupervisorDailyBoardApi(
  companyServiceLocationId: number,
  entering?: boolean,
  token?: string | null
): Promise<ApiResponse<SupervisorDailyBoardResult>> {
  const endpoint = API_ENDPOINTS.SUPERVISOR.DAILY_BOARD(
    companyServiceLocationId,
    entering
  );
  return await apiClient<SupervisorDailyBoardResult>(endpoint, {
    method: 'GET',
    token,
  });
}

export async function confirmAttendanceApi(
  payload: ConfirmAttendanceRequest,
  token?: string | null
): Promise<ApiResponse<any>> {
  const requestBody = buildConfirmAttendancePayload(payload);

  return await apiClient<any>(API_ENDPOINTS.SUPERVISOR.CONFIRM_ATTENDANCE, {
    method: 'POST',
    body: JSON.stringify(requestBody),
    token,
  });
}

/**
 * Mark Driver as Absent by Supervisor (100% real backend data)
 * Endpoint: POST /api/SupervisorsMobile/Trip/mark-driver-absent
 */
export async function markDriverAbsentApi(
  payload: MarkDriverAbsentRequest,
  token?: string | null
): Promise<ApiResponse<any>> {
  return await apiClient<any>(API_ENDPOINTS.SUPERVISOR.MARK_ABSENT, {
    method: 'POST',
    body: JSON.stringify({
      calendarDayId: payload.calendarDayId,
      reason: payload.reason.trim(),
    }),
    token,
  });
}

/**
 * Fetch Today's Shift Execution Live Monitoring Summary
 * Endpoint: GET /api/SupervisorsMobile/Trip/today-execution-summary[?companyServiceLocationId={id}]
 */
export async function getTodayExecutionSummaryApi(
  token?: string | null,
  companyServiceLocationId?: number | null
): Promise<ApiResponse<TodayExecutionSummaryResult>> {
  return await apiClient<TodayExecutionSummaryResult>(
    API_ENDPOINTS.SUPERVISOR.TODAY_EXECUTION_SUMMARY(companyServiceLocationId),
    {
      method: 'GET',
      token,
    }
  );
}

export async function assignTemporaryDriverApi(
  payload: AssignTemporaryDriverRequest,
  token?: string | null
): Promise<ApiResponse<any>> {
  const cleanCard = payload.cardNumber.trim();
  const cleanAccount = (payload.cardAccountNumber ?? payload.cardNumber ?? '').trim();
  return await apiClient<any>(API_ENDPOINTS.SUPERVISOR.ASSIGN_TEMPORARY_DRIVER, {
    method: 'POST',
    body: JSON.stringify({
      calendarDayId: payload.calendarDayId,
      name: payload.name.trim(),
      family: payload.family.trim(),
      phoneNumber: payload.phoneNumber.trim(),
      nationalCode: payload.nationalCode.trim(),
      cardNumber: cleanCard,
      cardAccountNumber: cleanAccount,
      reason: payload.reason.trim(),
      price: Number(payload.price) || 0,
    }),
    token,
  });
}
