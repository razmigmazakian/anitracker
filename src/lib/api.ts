const baseUrl = (process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000").replace(/\/+$/, "");

type ValidationDetails = {
  fieldErrors?: Record<string, string[]>;
  formErrors?: string[];
};

export class ApiError extends Error {
  readonly status: number;
  readonly details?: ValidationDetails;

  constructor(status: number, message: string, details?: ValidationDetails) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  token?: string;
  body?: unknown;
  signal?: AbortSignal;
};

export async function apiRequest<T>(
  path: `/${string}`,
  { method = "GET", token, body, signal }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(baseUrl + path, {
      method,
      headers,
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "Could not reach AniTracker. Check your connection and try again.");
  }

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => {
    throw new ApiError(response.status, "Unexpected response from AniTracker.");
  });
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error?.message || "Request failed. Please try again.",
      data?.error?.details,
    );
  }
  return data as T;
}
