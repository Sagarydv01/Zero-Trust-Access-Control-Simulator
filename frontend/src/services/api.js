const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

function notifySessionExpired(message) {
  // The app shell listens for this event and returns the user to login.
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("ztacs:session-expired", {
        detail: { message },
      }),
    );
  }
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

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error(
      "Cannot connect to Flask. Check that the backend is running on port 5000.",
    );
  }

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const backendMessage = String(
      result.message || result.error || result.msg || "",
    );
    const normalizedMessage = backendMessage.toLowerCase();

    /*
     * Do not log out for every 401: an incorrect MFA code or login
     * credentials can also return 401. Only react to token-specific errors.
     */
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
