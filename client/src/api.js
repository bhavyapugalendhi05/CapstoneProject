export async function apiRequest(url, options = {}) {
  let response;

  try {
    response = await fetch(url, options);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Unable to connect to the EcoTrack API. Check that the backend is running.");
    }

    throw error;
  }

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.toLowerCase().includes("json")) {
    throw new Error(
      `The API returned a non-JSON response (HTTP ${response.status}). Check the API URL and backend process.`
    );
  }

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error(`The API returned invalid JSON (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(data?.message || `The API request failed (HTTP ${response.status}).`);
  }

  return data;
}
