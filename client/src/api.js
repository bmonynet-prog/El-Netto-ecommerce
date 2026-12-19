import axios from "axios";

const apiBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";

const API = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
});

API.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401) {
    window.dispatchEvent(new Event("auth:unauthorized"));
  }
  return Promise.reject(error);
});

export default API;
