import { apiRequest } from './apiClient';

export async function ensureCsrfToken() {
  const res = await apiRequest('/auth/csrf-token');
  return res.data;
}

export async function registerCustomer(payload) {
  const res = await apiRequest('/auth/register', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function loginCustomer(payload) {
  const res = await apiRequest('/auth/login', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function logoutCustomer() {
  const res = await apiRequest('/auth/logout', { method: 'POST' });
  return res.data;
}

export async function fetchCurrentSession() {
  const res = await apiRequest('/auth/me');
  return res.data;
}

export async function verifyCustomerEmail(token) {
  const res = await apiRequest('/auth/verify-email', {
    method: 'POST',
    body: { token },
  });
  return res.data;
}

export async function resendVerificationEmail() {
  const res = await apiRequest('/auth/resend-verification', {
    method: 'POST',
  });
  return res;
}

export async function requestPasswordReset(email) {
  const res = await apiRequest('/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
  return res;
}

export async function submitPasswordReset({ token, newPassword }) {
  const res = await apiRequest('/auth/reset-password', {
    method: 'POST',
    body: { token, newPassword },
  });
  return res;
}

export async function updateCustomerProfile({ name, phone }) {
  const res = await apiRequest('/account/profile', {
    method: 'PATCH',
    body: { name, phone },
  });
  return res.data.user;
}

export async function changeCustomerPassword({ currentPassword, newPassword }) {
  const res = await apiRequest('/account/password', {
    method: 'PUT',
    body: { currentPassword, newPassword },
  });
  return res.data;
}

export async function fetchSavedAddresses() {
  const res = await apiRequest('/account/addresses');
  return res.data.addresses || [];
}

export async function createSavedAddress(address) {
  const res = await apiRequest('/account/addresses', {
    method: 'POST',
    body: address,
  });
  return res.data.address;
}

export async function updateSavedAddress(addressId, address) {
  const res = await apiRequest(`/account/addresses/${encodeURIComponent(addressId)}`, {
    method: 'PATCH',
    body: address,
  });
  return res.data.address;
}

export async function deleteSavedAddress(addressId) {
  const res = await apiRequest(`/account/addresses/${encodeURIComponent(addressId)}`, {
    method: 'DELETE',
  });
  return res.data;
}
