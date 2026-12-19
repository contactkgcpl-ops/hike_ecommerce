import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let isAdminRefreshing = false;
let adminQueue: Array<{ resolve: (v?: unknown) => void; reject: (e: unknown) => void }> = [];

let isCustomerRefreshing = false;
let customerQueue: Array<{ resolve: (v?: unknown) => void; reject: (e: unknown) => void }> = [];

function flushQueue(queue: typeof adminQueue, error: unknown) {
  queue.forEach((p) => (error ? p.reject(error) : p.resolve(true)));
  queue.length = 0;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const url = originalRequest?.url || '';

    const isAuthCheck =
      url.includes('/auth/login') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/me') ||
      url.includes('/customer/auth/login') ||
      url.includes('/customer/auth/register') ||
      url.includes('/customer/auth/refresh') ||
      url === '/customer/me';

    if (error.response?.status === 401 && !originalRequest?._retry && !isAuthCheck) {
      const isCustomerScope = url.startsWith('/customer') || (url === '/orders' && originalRequest.method === 'post');
      const isAdminScope = url.startsWith('/admin');

      if (isCustomerScope) {
        if (isCustomerRefreshing) {
          return new Promise((resolve, reject) => {
            customerQueue.push({ resolve, reject });
          }).then(() => api(originalRequest));
        }
        originalRequest._retry = true;
        isCustomerRefreshing = true;
        try {
          await api.post('/customer/auth/refresh');
          flushQueue(customerQueue, null);
          return api(originalRequest);
        } catch (refreshError) {
          flushQueue(customerQueue, refreshError);
          return Promise.reject(refreshError);
        } finally {
          isCustomerRefreshing = false;
        }
      }

      if (isAdminScope) {
        if (isAdminRefreshing) {
          return new Promise((resolve, reject) => {
            adminQueue.push({ resolve, reject });
          }).then(() => api(originalRequest));
        }
        originalRequest._retry = true;
        isAdminRefreshing = true;
        try {
          await api.post('/auth/refresh');
          flushQueue(adminQueue, null);
          return api(originalRequest);
        } catch (refreshError) {
          flushQueue(adminQueue, refreshError);
          return Promise.reject(refreshError);
        } finally {
          isAdminRefreshing = false;
        }
      }
    }

    return Promise.reject(error);
  },
);

export function getApiErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; errors?: Array<{ message: string }> } | undefined;
    if (data?.errors && data.errors.length > 0) {
      return data.errors.map((e) => e.message).join(', ');
    }
    if (data?.message) return data.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
