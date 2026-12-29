import axios from "axios";

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8001";
const baseURL = rawBaseUrl.replace(/\/+$/, "");

const api = axios.create({
  baseURL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

export const checkBackendHealth = async () => {
  const response = await api.get("/api/v1/health");
  return response.data;
};

export const createResearch = (topic) => api.post("/api/v1/research", { topic });
export const getResearchList = () => api.get("/api/v1/research");
export const getResearch = (id) => api.get(`/api/v1/research/${id}`);
export const getActivity = () => api.get("/api/v1/activity");
export const getAnalytics = () => api.get("/api/v1/analytics");
export const getDocuments = (query = "") =>
  api.get("/api/v1/documents", { params: { q: query } });
export const uploadDocument = (file) => {
  const form = new FormData();
  form.append("file", file);
  return api.post("/api/v1/documents/upload", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};
export const getSettings = () => api.get("/api/v1/settings");
export const saveSettings = (preferences) =>
  api.put("/api/v1/settings", { preferences });
export const downloadReport = (id) =>
  api.get(`/api/v1/reports/${id}/pdf`, { responseType: "blob" });

export default api;
