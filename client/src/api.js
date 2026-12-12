const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed with status ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function authHeaders(sessionToken) {
  return sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {};
}

export const api = {
  getStats: () => request('/donors/stats'),
  getNearbyDonors: (params) => {
    const query = new URLSearchParams();
    if (params.location) query.set('location', params.location);
    if (params.lat !== undefined && params.lat !== null && params.lat !== '') query.set('lat', String(params.lat));
    if (params.lng !== undefined && params.lng !== null && params.lng !== '') query.set('lng', String(params.lng));
    if (params.bloodGroup) query.set('bloodGroup', params.bloodGroup);
    if (params.compatible) query.set('compatible', 'true');
    if (params.radiusKm) query.set('radiusKm', String(params.radiusKm));
    return request(`/donors/nearby?${query.toString()}`);
  },
  registerDonor: (payload) =>
    request('/donors/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyDonorOtp: (payload) =>
    request('/donors/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resendDonorOtp: (payload) =>
    request('/donors/resend-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  reverseGeocode: (lat, lng) =>
    request(`/donors/reverse-geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`),
  createBloodRequest: (payload) =>
    request('/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getRequestForResponse: (responseToken) => request(`/requests/respond/${responseToken}`),
  respondToRequest: (responseToken, decision) =>
    request(`/requests/respond/${responseToken}`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }),

  // OTP-protected Request Tracking
  sendTrackOtp: (email) =>
    request('/requests/track/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  verifyTrackOtp: (email, otp) =>
    request('/requests/track/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    }),
  getMyRequests: (sessionToken) =>
    request('/requests/my-requests', {
      headers: authHeaders(sessionToken),
    }),
  approveDonation: (requestId, sessionToken) =>
    request(`/requests/${requestId}/approve-donation`, {
      method: 'POST',
      headers: authHeaders(sessionToken),
    }),

  // OTP-protected Donor Rewards
  getRewardsCatalog: () => request('/rewards/catalog'),
  sendRewardsOtp: (email) =>
    request('/rewards/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  verifyRewardsOtp: (email, otp) =>
    request('/rewards/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    }),
  getRewardsDashboard: (sessionToken) =>
    request('/rewards/dashboard', {
      headers: authHeaders(sessionToken),
    }),
  claimDonation: (requestId, sessionToken) =>
    request(`/rewards/claim-donation/${requestId}`, {
      method: 'POST',
      headers: authHeaders(sessionToken),
    }),
  redeemReward: ({ catalogId, upiId }, sessionToken) =>
    request('/rewards/redeem', {
      method: 'POST',
      headers: authHeaders(sessionToken),
      body: JSON.stringify({ catalogId, upiId }),
    }),

  getDevStatus: () => request('/dev/status'),
  getDemoOutbox: () => request('/dev/outbox'),
  clearDemoOutbox: () => request('/dev/outbox', { method: 'DELETE' }),
};

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
