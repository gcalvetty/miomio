// Minimal typed fetch wrapper for the MIO MIO CRM API.
// Uses same-origin cookies (HttpOnly session cookies set by the worker).

export class ApiClientError extends Error {
  status: number;
  code?: string;
  data?: unknown;

  constructor(message: string, status: number, code?: string, data?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  formData?: FormData;
};

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, formData } = options;
  const init: RequestInit = { method, credentials: "same-origin" };
  if (formData) {
    init.body = formData;
  } else if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }
  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new ApiClientError("No se pudo conectar con el servidor.", 0);
  }
  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload: unknown = isJson ? await response.json().catch(() => null) : await response.text();
  if (!response.ok) {
    let message = `Error HTTP ${response.status}`;
    let code: string | undefined;
    if (payload && typeof payload === "object" && "error" in payload) {
      const record = payload as { error?: unknown; code?: unknown };
      if (typeof record.error === "string") message = record.error;
      if (typeof record.code === "string") code = record.code;
    }
    throw new ApiClientError(message, response.status, code, payload);
  }
  return payload as T;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (err.status === 0) return err.message;
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return "Error inesperado";
}
