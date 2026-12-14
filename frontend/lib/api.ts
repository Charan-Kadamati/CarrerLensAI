import type {
  AnalysisMode,
  AnalysisResponse,
  ApiErrorDetail,
  ChatMessage,
  ChatResponse,
  CompareRolesResponse,
  CompareRoleTarget,
  ExtractResumeResponse,
  HealthResponse,
  SampleDataResponse,
} from "@/types/analysis";

const RAW_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, "");

export class ApiClientError extends Error {
  code: string;
  status: number;
  fallbackAvailable: boolean;
  suggestion?: string | null;

  constructor(
    message: string,
    options: {
      code?: string;
      status?: number;
      fallbackAvailable?: boolean;
      suggestion?: string | null;
    } = {}
  ) {
    super(message);
    this.name = "ApiClientError";
    this.code = options.code || "API_ERROR";
    this.status = options.status || 500;
    this.fallbackAvailable = Boolean(options.fallbackAvailable);
    this.suggestion = options.suggestion;
  }
}

async function parseErrorResponse(res: Response): Promise<never> {
  let detail: ApiErrorDetail | string | undefined;
  try {
    const body = await res.json();
    detail = body?.detail;
  } catch {
    // Ignore non-JSON error bodies
  }

  if (detail && typeof detail === "object") {
    throw new ApiClientError(detail.message || "Request failed.", {
      code: detail.code,
      status: res.status,
      fallbackAvailable: detail.fallback_available,
      suggestion: detail.suggestion,
    });
  }

  if (typeof detail === "string") {
    throw new ApiClientError(detail, { status: res.status });
  }

  throw new ApiClientError(`Request failed with HTTP ${res.status}.`, {
    status: res.status,
  });
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE_URL}/health`, {
    method: "GET",
    cache: "no-store",
  });
  if (!res.ok) return parseErrorResponse(res);
  return res.json();
}

export async function fetchSampleData(): Promise<SampleDataResponse> {
  const res = await fetch(`${API_BASE_URL}/api/sample`, {
    method: "GET",
    cache: "no-store",
  });
  if (!res.ok) return parseErrorResponse(res);
  return res.json();
}

export async function extractResumeFile(file: File): Promise<ExtractResumeResponse> {
  const form = new FormData();
  form.append("file", file);

  const res = await fetch(`${API_BASE_URL}/api/extract-resume`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) return parseErrorResponse(res);
  return res.json();
}

export type DetectedProvider = "gemini" | "anthropic" | "openai";

export const FAST_PROVIDER_MODELS: Record<
  DetectedProvider,
  { label: string; defaultModel: string; models: string[] }
> = {
  gemini: {
    label: "Google Gemini",
    defaultModel: "gemini-2.5-flash",
    models: ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"],
  },
  anthropic: {
    label: "Anthropic Claude",
    defaultModel: "claude-haiku-5-5",
    models: ["claude-haiku-5-5", "claude-sonnet-5-5"],
  },
  openai: {
    label: "OpenAI ChatGPT",
    defaultModel: "gpt-5.4-mini",
    models: ["gpt-5.4-mini", "gpt-5.4-nano", "gpt-6-luna"],
  },
};

export function detectProviderFromKey(apiKey: string): DetectedProvider | null {
  const trimmed = apiKey.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("AIza")) return "gemini";
  if (trimmed.startsWith("sk-ant-")) return "anthropic";
  if (trimmed.startsWith("sk-")) return "openai";
  return "gemini";
}

export async function analyzeResumeText(payload: {
  resume_text: string;
  job_description: string;
  job_title: string;
  company_name?: string;
  mode: AnalysisMode;
  ai_consent: boolean;
  api_key?: string;
  provider?: string;
  model?: string;
}): Promise<AnalysisResponse> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (payload.api_key?.trim()) {
    headers["X-Api-Key"] = payload.api_key.trim();
  }
  const res = await fetch(`${API_BASE_URL}/api/analyze`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      resume_text: payload.resume_text,
      job_description: payload.job_description,
      job_title: payload.job_title,
      company_name: payload.company_name?.trim() || null,
      mode: payload.mode,
      ai_consent: payload.ai_consent,
      provider: payload.provider?.trim() || null,
      model: payload.model?.trim() || null,
    }),
  });
  if (!res.ok) return parseErrorResponse(res);
  return res.json();
}

export async function analyzeResumeFile(payload: {
  file: File;
  job_description: string;
  job_title: string;
  company_name?: string;
  mode: AnalysisMode;
  ai_consent: boolean;
  api_key?: string;
  provider?: string;
  model?: string;
}): Promise<AnalysisResponse> {
  const form = new FormData();
  form.append("file", payload.file);
  form.append("job_description", payload.job_description);
  form.append("job_title", payload.job_title);
  if (payload.company_name?.trim()) {
    form.append("company_name", payload.company_name.trim());
  }
  form.append("mode", payload.mode);
  form.append("ai_consent", String(payload.ai_consent));
  if (payload.provider?.trim()) {
    form.append("provider", payload.provider.trim());
  }
  if (payload.model?.trim()) {
    form.append("model", payload.model.trim());
  }

  const headers: Record<string, string> = {};
  if (payload.api_key?.trim()) {
    headers["X-Api-Key"] = payload.api_key.trim();
  }

  const res = await fetch(`${API_BASE_URL}/api/analyze-file`, {
    method: "POST",
    headers,
    body: form,
  });
  if (!res.ok) return parseErrorResponse(res);
  return res.json();
}

export async function compareRoles(payload: {
  resume_text: string;
  targets: CompareRoleTarget[];
  mode: AnalysisMode;
  ai_consent: boolean;
  api_key?: string;
  provider?: string;
  model?: string;
}): Promise<CompareRolesResponse> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (payload.api_key?.trim()) {
    headers["X-Api-Key"] = payload.api_key.trim();
  }
  const res = await fetch(`${API_BASE_URL}/api/compare-roles`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      resume_text: payload.resume_text,
      targets: payload.targets,
      mode: payload.mode,
      ai_consent: payload.ai_consent,
      provider: payload.provider?.trim() || null,
      model: payload.model?.trim() || null,
    }),
  });
  if (!res.ok) return parseErrorResponse(res);
  return res.json();
}

export async function sendChatMessage(payload: {
  messages: ChatMessage[];
  resume_text?: string;
  job_description?: string;
  job_title?: string;
  analysis_context?: Record<string, unknown>;
  ai_consent: boolean;
  api_key?: string;
  provider?: string;
  model?: string;
}): Promise<ChatResponse> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (payload.api_key?.trim()) {
    headers["X-Api-Key"] = payload.api_key.trim();
  }
  const res = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      messages: payload.messages,
      resume_text: payload.resume_text || null,
      job_description: payload.job_description || null,
      job_title: payload.job_title || "Target Role",
      analysis_context: payload.analysis_context,
      ai_consent: payload.ai_consent,
      provider: payload.provider?.trim() || null,
      model: payload.model?.trim() || null,
    }),
  });
  if (!res.ok) return parseErrorResponse(res);
  return res.json();
}
