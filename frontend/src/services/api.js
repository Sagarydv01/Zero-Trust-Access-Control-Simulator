
const LOCAL_API_BASE_URL = "http://127.0.0.1:5000";

const CLOUD_API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  "https://ztacs-backend.onrender.com";

function notifySessionExpired(message) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("ztacs:session-expired", {
        detail: { message },
      }),
    );
  }
}

async function getApiBaseUrl() {
  // Local development and packaged desktop application.
  if (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
  ) {
    return LOCAL_API_BASE_URL;
  }

  // Deployed web application.
  return CLOUD_API_BASE_URL.replace(/\/+$/, "");
}

export async function apiRequest(
  endpoint,
  { method = "GET", token, body } = {},
) {
  const headers = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const API_BASE_URL = await getApiBaseUrl();

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error(
      "Cannot connect to the backend. Make sure the local Flask backend is running.",
    );
  }

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const backendMessage = String(
      result.message || result.error || result.msg || "",
    );

    const normalizedMessage = backendMessage.toLowerCase();

    const tokenIsInvalid =
      Boolean(token) &&
      response.status === 401 &&
      (
        normalizedMessage.includes("token has expired") ||
        normalizedMessage.includes("expired token") ||
        normalizedMessage.includes("token is expired") ||
        normalizedMessage.includes("token has been revoked") ||
        normalizedMessage.includes("revoked token") ||
        normalizedMessage.includes("invalid token") ||
        normalizedMessage.includes("signature verification failed")
      );

    if (tokenIsInvalid) {
      notifySessionExpired(
        "Your session has expired or is no longer valid. Please sign in again.",
      );
    }

    const error = new Error(
      backendMessage || `Request failed with status ${response.status}`,
    );

    error.status = response.status;
    error.data = result;
    error.sessionExpired = tokenIsInvalid;

    throw error;
  }

  return result;
}