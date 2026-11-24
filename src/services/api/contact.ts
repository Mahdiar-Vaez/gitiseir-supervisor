import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import { ApiResponse, CreateContactPayload } from './types';

/**
 * Submits a user contact message to the site administrator via POST /api/Contacts.
 */
export async function submitContactMessageApi(
  payload: CreateContactPayload,
  token?: string | null
): Promise<ApiResponse<any>> {
  return await apiClient<any>(API_ENDPOINTS.CONTACTS.CREATE, {
    method: 'POST',
    body: JSON.stringify({
      name: payload.name.trim(),
      family: payload.family.trim(),
      content: payload.content.trim(),
      phoneNumber: (payload.phoneNumber ?? '').trim(),
      email: (payload.email ?? '').trim(),
    }),
    token,
  });
}
