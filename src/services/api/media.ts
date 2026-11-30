import { Platform } from 'react-native';
import { API_BASE_URL, ApiError, translateNetworkError } from './client';
import { API_ENDPOINTS } from './endpoints';
import { ApiResponse, PickedImageAsset } from './types';
import { inferImageMimeType } from '@/utils/media-url';

function buildFullEndpointUrl(endpoint: string): string {
  const normalized = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return endpoint.startsWith('http')
    ? endpoint
    : API_BASE_URL
    ? `${API_BASE_URL}${normalized}`
    : normalized;
}

function extractUploadErrorMessage(data: any, httpStatus: number): string {
  if (data) {
    if (typeof data.message === 'string' && data.message.trim()) {
      return data.message.trim();
    }
    if (
      data.result &&
      typeof data.result === 'object' &&
      typeof data.result.message === 'string' &&
      data.result.message.trim()
    ) {
      return data.result.message.trim();
    }
    if (typeof data.title === 'string' && data.title.trim()) {
      return data.title.trim();
    }
  }

  const effectiveStatus = data?.statusCode || httpStatus;
  if (effectiveStatus === 401) {
    return 'نشست کاربری منقضی شده است. لطفاً دوباره وارد شوید.';
  }
  if (effectiveStatus === 403) {
    return 'شما دسترسی لازم برای بارگذاری تصویر را ندارید.';
  }
  if (effectiveStatus === 413) {
    return 'حجم تصویر انتخاب‌شده بیش از حد مجاز سرور است.';
  }
  if (effectiveStatus === 415) {
    return 'فرمت تصویر انتخاب‌شده توسط سرور پشتیبانی نمی‌شود.';
  }
  if (effectiveStatus >= 500) {
    return 'خطای داخلی سرور رخ داد. لطفاً کمی بعد دوباره تلاش کنید.';
  }
  return 'ارسال تصویر با خطا مواجه شد. لطفاً دوباره تلاش کنید.';
}

async function appendImageAssetToFormData(
  formData: FormData,
  fieldName: string,
  asset: PickedImageAsset
): Promise<void> {
  const fallbackName = `supervisor-photo-${Date.now()}.jpg`;
  const rawName = (asset.fileName || '').trim() || fallbackName;
  const mimeType =
    (asset.mimeType || '').trim() || inferImageMimeType(rawName || asset.uri);

  if (Platform.OS === 'web') {
    if (asset.file) {
      formData.append(fieldName, asset.file, rawName);
      return;
    }
    const response = await fetch(asset.uri);
    const blob = await response.blob();
    const effectiveBlob =
      blob.type && blob.type !== 'application/octet-stream'
        ? blob
        : new Blob([blob], { type: mimeType });
    formData.append(fieldName, effectiveBlob, rawName);
    return;
  }

  formData.append(fieldName, {
    uri: asset.uri,
    name: rawName,
    type: mimeType,
  } as any);
}

function uploadFormDataWithProgress<T = any>(params: {
  endpoint: string;
  formData: FormData;
  token?: string | null;
  onProgress?: (percent: number) => void;
  timeoutMs?: number;
}): Promise<ApiResponse<T>> {
  const { endpoint, formData, token, onProgress, timeoutMs = 45000 } = params;
  const url = buildFullEndpointUrl(endpoint);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.timeout = timeoutMs;
    xhr.setRequestHeader('Accept', 'application/json');
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0 && onProgress) {
        const pct = Math.min(99, Math.max(1, Math.round((event.loaded / event.total) * 100)));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      const status = xhr.status;
      let parsed: any = null;
      try {
        parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        parsed = null;
      }

      if (status < 200 || status >= 300) {
        reject(
          new ApiError(
            extractUploadErrorMessage(parsed, status),
            status,
            parsed,
            endpoint
          )
        );
        return;
      }

      if (
        parsed &&
        (parsed.success === false ||
          (typeof parsed.statusCode === 'number' && parsed.statusCode >= 400))
      ) {
        const errStatus =
          typeof parsed.statusCode === 'number' && parsed.statusCode >= 400
            ? parsed.statusCode
            : 400;
        reject(
          new ApiError(
            extractUploadErrorMessage(parsed, errStatus),
            errStatus,
            parsed,
            endpoint
          )
        );
        return;
      }

      onProgress?.(100);
      resolve(parsed as ApiResponse<T>);
    };

    xhr.onerror = () => {
      reject(
        new ApiError(
          translateNetworkError('network request failed'),
          0,
          null,
          endpoint
        )
      );
    };

    xhr.ontimeout = () => {
      reject(
        new ApiError(
          translateNetworkError('timeout'),
          408,
          null,
          endpoint
        )
      );
    };

    xhr.send(formData as any);
  });
}

/**
 * Uploads a supervisor's face photo binary to the Media service and returns `result.path`.
 * Uses admin Media endpoint if available for admins, otherwise public Media endpoint;
 * the returned path is then saved exclusively to Supervisor's own profile endpoint.
 */
export async function uploadSupervisorProfileMediaApi(
  asset: PickedImageAsset,
  token?: string | null,
  options?: {
    isAdmin?: boolean;
    onProgress?: (percent: number) => void;
  }
): Promise<string> {
  const tryEndpoint = async (endpoint: string): Promise<string> => {
    const formData = new FormData();
    await appendImageAssetToFormData(formData, 'file', asset);
    const res = await uploadFormDataWithProgress<{ path?: string }>({
      endpoint,
      formData,
      token,
      onProgress: options?.onProgress,
    });
    const uploadedPath =
      typeof res?.result?.path === 'string' ? res.result.path.trim() : '';
    if (!uploadedPath) {
      throw new ApiError(
        'مسیر تصویر آپلودشده از سرور دریافت نشد.',
        500,
        res,
        endpoint
      );
    }
    return uploadedPath;
  };

  try {
    return await tryEndpoint(API_ENDPOINTS.MEDIA.UPLOAD_DRIVER_PROFILE);
  } catch (err: any) {
    if (options?.isAdmin && err?.statusCode === 403) {
      return await tryEndpoint(API_ENDPOINTS.MEDIA.UPLOAD_ADMIN);
    }
    throw err;
  }
}
