const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

async function parseErrorDetail(response, path) {
  try {
    const payload = await response.json();
    if (typeof payload?.detail === "string") {
      return payload.detail;
    }
    if (Array.isArray(payload?.detail) && payload.detail.length > 0) {
      return payload.detail.map((item) => item.msg || String(item)).join("; ");
    }
  } catch {
    // Ignore non-JSON error bodies and fall back to status text.
  }
  return `API error ${response.status} on ${path}`;
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    const message = await parseErrorDetail(response, path);
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

export function fetchHealth() {
  return request("/health");
}

export function fetchAreas() {
  return request("/areas");
}

export function fetchSubmissions({ areaId = null, deviceId = "" } = {}) {
  const params = new URLSearchParams();
  if (areaId !== null && areaId !== undefined) {
    params.set("area_id", String(areaId));
  }
  if (deviceId) {
    params.set("device_id", deviceId);
  }
  const query = params.toString();
  return request(query ? `/submissions?${query}` : "/submissions");
}

export function submitReport(formData) {
  // Note: Do NOT set Content-Type manually for FormData; the browser adds the multipart boundary.
  return request("/submissions", {
    method: "POST",
    body: formData,
  });
}

export function confirmSubmission(submissionId, deviceId) {
  return request(`/submissions/${submissionId}/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ device_id: deviceId }),
  });
}
