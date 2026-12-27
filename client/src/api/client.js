const API_BASE = import.meta.env.VITE_API_URL || "/api";

export const getToken = () => localStorage.getItem("token");
export const setToken = (token) => {
  if (token) localStorage.setItem("token", token);
  else localStorage.removeItem("token");
};

const unreachable =
  "Cannot reach the API server. Make sure the backend is running on port 5000 " +
  "(run `npm run demo` inside the server/ folder), then try again.";

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch {
    // Network-level failure (backend down, offline, DNS…)
    const error = new Error(unreachable);
    error.status = 0;
    error.data = {};
    throw error;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    // Vite's dev proxy answers 500/502/504 when the backend is not running.
    const proxyDown =
      !data.message && [500, 502, 504].includes(response.status);
    const message = proxyDown
      ? unreachable
      : data.message || `Request failed (HTTP ${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}
