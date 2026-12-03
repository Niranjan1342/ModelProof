import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

export const dashboardAPI = {
  getStats: async () => (await api.get('/dashboard/stats')).data,
  getPerformance: async () => (await api.get('/dashboard/performance')).data,
};

export const modelsAPI = {
  list: async () => (await api.get('/models/')).data,
  upload: async (formData) => {
    const res = await api.post('/models/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  },
};

export const predictionsAPI = {
  predict: async (data) => (await api.post('/predict/', data)).data,
  getAuditTrail: async (params = {}) => (await api.get('/predict/audit', { params })).data,
  getAuditDetail: async (predictionId) => (await api.get(`/predict/audit/${predictionId}`)).data,
};

export const verificationAPI = {
  verify: async (formData) => {
    const res = await api.post('/verify/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  },
  simulateTampering: async (formData) => {
    const res = await api.post('/verify/simulate-tampering', formData, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });
    return res.data;
  },
  getLogs: async () => (await api.get('/verify/logs')).data,
};

export const blockchainAPI = {
  getStatus: async () => (await api.get('/blockchain/status')).data,
  getTransactions: async () => (await api.get('/blockchain/transactions')).data,
};

export const reportsAPI = {
  downloadVerificationPdf: async (verificationId) => {
    const res = await api.get(`/reports/verification/${verificationId}/pdf`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `ModelProof_Verification_Report_${verificationId}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const assistantAPI = {
  ask: async (question, currentRoute = '/') =>
    (await api.post('/assistant/ask', { question, current_route: currentRoute })).data,
};

export default api;
