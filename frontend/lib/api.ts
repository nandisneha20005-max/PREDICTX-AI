import type {
  Alert,
  ApiErrorBody,
  HealthResponse,
  Machine,
  MachineCreate,
  MachineUpdate,
  MaintenanceCreate,
  MaintenanceLog,
  MaintenanceUpdate,
  PredictionRecord,
  PredictionRequest,
  PredictionResponse,
  ReadinessResponse,
} from "./types";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isDatabaseUnavailable(): boolean {
    return this.status === 503 && this.code === "database_unavailable";
  }

  get isModelUnavailable(): boolean {
    return (
      this.status === 503 &&
      (this.code === "model_unavailable" || this.code === "model_error")
    );
  }
}

async function parseError(res: Response): Promise<ApiClientError> {
  let body: ApiErrorBody | null = null;
  try {
    body = (await res.json()) as ApiErrorBody;
  } catch {
    body = null;
  }

  const code = body?.error?.code ?? `http_${res.status}`;
  const message =
    body?.error?.message ??
    body?.detail ??
    (res.statusText || `Request failed with status ${res.status}`);

  return new ApiClientError(res.status, code, message, body?.error?.details);
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch (err) {
    throw new ApiClientError(
      0,
      "network_error",
      err instanceof Error ? err.message : "Unable to reach backend API.",
    );
  }

  if (!res.ok) {
    throw await parseError(res);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== "") {
      sp.set(key, String(val));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export const api = {
  health: {
    check: () => apiFetch<HealthResponse>("/api/health"),
    ready: () => apiFetch<ReadinessResponse>("/api/health/ready"),
  },

  predictions: {
    predict: (payload: PredictionRequest, machineId?: number | null) =>
      apiFetch<PredictionResponse>(
        `/api/predictions/predict${buildQuery({ machine_id: machineId })}`,
        { method: "POST", body: JSON.stringify(payload) },
      ),
    history: (params?: {
      machine_id?: number;
      predicted_failure?: boolean;
      limit?: number;
      offset?: number;
    }) =>
      apiFetch<PredictionRecord[]>(
        `/api/predictions/history${buildQuery(params ?? {})}`,
      ),
  },

  machines: {
    list: (params?: { status?: string; limit?: number; offset?: number }) =>
      apiFetch<Machine[]>(`/api/machines${buildQuery(params ?? {})}`),
    get: (id: number) => apiFetch<Machine>(`/api/machines/${id}`),
    create: (payload: MachineCreate) =>
      apiFetch<Machine>("/api/machines", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: MachineUpdate) =>
      apiFetch<Machine>(`/api/machines/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    remove: (id: number) =>
      apiFetch<void>(`/api/machines/${id}`, { method: "DELETE" }),
  },

  maintenance: {
    list: (params?: {
      machine_id?: number;
      status?: string;
      limit?: number;
      offset?: number;
    }) =>
      apiFetch<MaintenanceLog[]>(`/api/maintenance${buildQuery(params ?? {})}`),
    create: (payload: MaintenanceCreate) =>
      apiFetch<MaintenanceLog>("/api/maintenance", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: MaintenanceUpdate) =>
      apiFetch<MaintenanceLog>(`/api/maintenance/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
  },

  alerts: {
    list: (params?: {
      machine_id?: number;
      acknowledged?: boolean;
      limit?: number;
      offset?: number;
    }) => apiFetch<Alert[]>(`/api/alerts${buildQuery(params ?? {})}`),
    acknowledge: (id: number) =>
      apiFetch<Alert>(`/api/alerts/${id}/acknowledge`, { method: "POST" }),
  },
};
