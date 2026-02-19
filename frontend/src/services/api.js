import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ─── Auth ──────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
  updatePreferences: (data) => api.put('/auth/preferences', data),
};

// ─── Projects ─────────────────────────────────────────────────────────────
export const projectsAPI = {
  getAll: (params) => api.get('/projects', { params }),
  getOne: (id) => api.get(`/projects/${id}`),
  create: (data) => api.post('/projects', data),
  update: (id, data) => api.put(`/projects/${id}`, data),
  delete: (id) => api.delete(`/projects/${id}`),
  getStats: (id) => api.get(`/projects/${id}/stats`),
};

// ─── Posts ────────────────────────────────────────────────────────────────
export const postsAPI = {
  getAll: (params) => api.get('/posts', { params }),
  getOne: (id) => api.get(`/posts/${id}`),
  getByProject: (projectId, params) => api.get(`/posts/project/${projectId}`, { params }),
  update: (id, data) => api.put(`/posts/${id}`, data),
  approve: (id) => api.put(`/posts/${id}/approve`),
  reject: (id, reason) => api.put(`/posts/${id}/reject`, { reason }),
  publish: (id) => api.put(`/posts/${id}/publish`),
  delete: (id) => api.delete(`/posts/${id}`),
};

// ─── Generate ─────────────────────────────────────────────────────────────
export const generateAPI = {
  generatePosts: (data) => api.post('/generate/posts', data),
  generateImage: (data) => api.post('/generate/image', data),
  regeneratePost: (postId) => api.post(`/generate/regenerate/${postId}`),
};

export default api;
