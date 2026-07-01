// src/services/auth.service.ts
import api from '@/lib/api-client';

export const authService = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }).then((r) => r.data.data),
  register: (data: any) =>
    api.post('/auth/register', data).then((r) => r.data.data),
  refresh: (refreshToken: string) =>
    api.post('/auth/refresh', { refreshToken }).then((r) => r.data.data),
  logout: (refreshToken?: string) =>
    api.post('/auth/logout', { refreshToken }).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.patch('/users/me/change-password', { currentPassword, newPassword }).then((r) => r.data),
};
