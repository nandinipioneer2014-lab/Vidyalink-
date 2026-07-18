import { getToken } from './auth/token';

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

async function request<T = any>(path: string, opts: RequestInit = {}, auth = false): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.headers as Record<string, string> || {}),
  };
  if (auth) {
    const token = await getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${BASE}/api${path}`, { ...opts, headers });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const j = await res.json();
      if (Array.isArray(j.detail)) {
        msg = j.detail[0]?.msg || msg;
      } else if (typeof j.detail === 'string') {
        msg = j.detail;
      } else if (typeof j.message === 'string') {
        msg = j.message;
      }
    } catch {}
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as unknown as T;
  return res.json();
}

export const api = {
  register: (body: any) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: any) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request('/auth/me', {}, true),
  categories: () => request('/categories'),
  cities: () => request<string[]>('/cities'),
  tutors: (params: Record<string, any> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, String(v));
    });
    return request<any[]>(`/tutors${qs.toString() ? '?' + qs.toString() : ''}`);
  },
  tutor: (id: string) => request<any>(`/tutors/${id}`),
  createBooking: (body: any) => request('/bookings', { method: 'POST', body: JSON.stringify(body) }, true),
  bookings: () => request<any[]>('/bookings', {}, true),
  cancelBooking: (id: string) => request(`/bookings/${id}`, { method: 'DELETE' }, true),
  toggleWishlist: (tutor_id: string) => request('/wishlist/toggle', { method: 'POST', body: JSON.stringify({ tutor_id }) }, true),
  wishlist: () => request<any[]>('/wishlist', {}, true),
  addReview: (body: any) => request('/reviews', { method: 'POST', body: JSON.stringify(body) }, true),
  // Tutor self-service
  tutorApply: (body: any) => request('/tutor/apply', { method: 'POST', body: JSON.stringify(body) }, true),
  tutorMe: () => request<any>('/tutor/me', {}, true),
  tutorUpdate: (body: any) => request('/tutor/me', { method: 'PATCH', body: JSON.stringify(body) }, true),
  tutorBookings: () => request<any[]>('/tutor/bookings', {}, true),
  tutorEarnings: () => request<any>('/tutor/earnings', {}, true),
  updateBookingStatus: (id: string, status: string) => request(`/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }, true),
  // Admin
  adminStats: () => request<any>('/admin/stats', {}, true),
  adminUsers: () => request<any[]>('/admin/users', {}, true),
  adminTutors: (pending?: boolean) => request<any[]>(`/admin/tutors${pending === undefined ? '' : `?pending=${pending}`}`, {}, true),
  adminPatchTutor: (id: string, body: any) => request<any>(`/admin/tutors/${id}`, { method: 'PATCH', body: JSON.stringify(body) }, true),
  adminDeleteTutor: (id: string) => request(`/admin/tutors/${id}`, { method: 'DELETE' }, true),
  adminBookings: (status?: string) => request<any[]>(`/admin/bookings${status ? `?status_filter=${status}` : ''}`, {}, true),
  adminGetSettings: () => request<any>('/admin/settings', {}, true),
  adminUpdateSettings: (body: any) => request<any>('/admin/settings', { method: 'PATCH', body: JSON.stringify(body) }, true),
  adminAddCategory: (body: any) => request<any>('/admin/categories', { method: 'POST', body: JSON.stringify(body) }, true),
  adminDeleteCategory: (id: string) => request(`/admin/categories/${id}`, { method: 'DELETE' }, true),
  adminAddCity: (name: string) => request<string[]>('/admin/cities', { method: 'POST', body: JSON.stringify({ name }) }, true),
  adminDeleteCity: (name: string) => request<string[]>(`/admin/cities/${encodeURIComponent(name)}`, { method: 'DELETE' }, true),
};
