import axios from 'axios'
const API_URL = import.meta.env.VITE_API_URL || '/api'
const api = axios.create({ baseURL: API_URL })

export const patientService = {
  getAll: async () => (await api.get('/patients')).data,
  getById: async (id) => (await api.get(`/patients/${id}`)).data,
  create: async (data) => (await api.post('/patients', data)).data,
  update: async (id, data) => (await api.put(`/patients/${id}`, data)).data,
  exportToPDF: async (id) => (await api.get(`/patients/${id}/export/pdf`, { responseType: 'blob' })).data,
  exportAllToCSV: async () => (await api.get('/export/csv', { responseType: 'blob' })).data,
}

export const visitService = {
  update: async (id, data) => (await api.put(`/visits/${id}`, data)).data,
}

export const questionnaireService = {
  createLink: async (payload) => (await api.post('/questionnaires/create-link', payload)).data,
  getByToken: async (token) => (await api.get(`/questionnaire/${token}`)).data,
  submit: async (token, responses) => (await api.post(`/questionnaire/${token}/submit`, { responses })).data,
  exportToExcel: async () => (await api.get('/questionnaires/export/excel', { responseType: 'blob' })).data,
  exportPDF: async (token) => (await api.get(`/questionnaire/${token}/report/pdf`, { responseType: 'blob' })).data,
  exportPDFById: async (id) => (await api.get(`/questionnaires/${id}/report/pdf`, { responseType: 'blob' })).data,
}
