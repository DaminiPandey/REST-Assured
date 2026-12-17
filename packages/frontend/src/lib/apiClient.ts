import axios from "axios";
import { getCookie, deleteCookie } from "cookies-next";

/**
 * Axios instance for the REST-Assured backend. Sends the logged-in user's
 * token and sends the user back to /login when the backend rejects it.
 */
const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
});

apiClient.interceptors.request.use((config) => {
  const storedUser = getCookie("user");
  const token = storedUser ? JSON.parse(storedUser as string)?.token : null;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && typeof window !== "undefined") {
      localStorage.removeItem("user");
      deleteCookie("user");
      window.location.href = "/login";
    }

    return Promise.reject(error);
  }
);

export default apiClient;
