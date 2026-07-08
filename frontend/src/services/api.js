const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const request = async (endpoint, options = {}) => {
  const token = localStorage.getItem('token');
  
  const headers = {
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong');
  }

  return data;
};

export const authAPI = {
  register: (userData) => request('/auth/register', { method: 'POST', body: JSON.stringify(userData) }),
  login: (credentials) => request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
  getMe: () => request('/auth/me'),
  updateProfile: (profileData) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(profileData) }),
  forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (token, password) => request(`/auth/reset-password/${token}`, { method: 'POST', body: JSON.stringify({ password }) }),
};

export const departmentAPI = {
  getAll: () => request('/departments'),
};

export const complaintAPI = {
  create: (formData) => request('/complaints', { method: 'POST', body: formData }),
  getAll: (status = '') => request(`/complaints${status ? `?status=${status}` : ''}`),
  getAssigned: () => request('/complaints/assigned'),
  updateStatus: (id, formData) => request(`/complaints/${id}/status`, { method: 'PUT', body: formData }),
  submitFeedback: (id, feedback) => request(`/complaints/${id}/feedback`, { method: 'PUT', body: JSON.stringify(feedback) }),
};

export const adminAPI = {
  getDashboard: () => request('/admin/dashboard'),
  getUsers: () => request('/admin/users'),
  toggleUserStatus: (id, status) => request(`/admin/users/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
  getOfficers: () => request('/admin/officers'),
  createOfficer: (officerData) => request('/admin/officers', { method: 'POST', body: JSON.stringify(officerData) }),
  reassignOfficer: (id, departmentId) => request(`/admin/officers/${id}/department`, { method: 'PUT', body: JSON.stringify({ departmentId }) }),
  createDepartment: (deptData) => request('/admin/departments', { method: 'POST', body: JSON.stringify(deptData) }),
  updateDepartment: (id, deptData) => request(`/admin/departments/${id}`, { method: 'PUT', body: JSON.stringify(deptData) }),
  getAiLogs: () => request('/admin/ai-logs'),
  manualOverride: (id, overrideData) => request(`/admin/complaints/${id}/override`, { method: 'PUT', body: JSON.stringify(overrideData) }),
  getAnalytics: () => request('/admin/analytics'),
  getReports: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/admin/reports${query ? `?${query}` : ''}`);
  },
};

export const aiAPI = {
  chat: (chatData) => request('/ai/chat', { method: 'POST', body: JSON.stringify(chatData) }),
};

export const notificationAPI = {
  getAll: () => request('/notifications'),
  markAsRead: (id) => request(`/notifications/${id}/read`, { method: 'PUT' }),
  markAllAsRead: () => request('/notifications/read-all', { method: 'PUT' }),
};
