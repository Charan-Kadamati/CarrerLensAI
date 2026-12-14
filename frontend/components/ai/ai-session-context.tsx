"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import {
  type DetectedProvider,
  FAST_PROVIDER_MODELS,
  detectProviderFromKey,
} from "@/lib/api";
import type {
  AnalysisMode,
  AnalysisResponse,
  CompareRolesResponse,
  HealthResponse,
  ProviderCapabilities,
  SampleJobDescription,
} from "@/types/analysis";

export interface WorkspaceChatContext {
  resumeText: string;
  jobDescription: string;
  jobTitle: string;
  analysisResult: AnalysisResponse | null;
}

export interface WorkspaceSessionState {
  workspaceMode: "single" | "compare";
  inputMode: "file" | "text";
  selectedFile: File | null;
  resumeText: string;
  extractionInfo: string | null;
  fileError: { message: string; suggestion?: string | null } | null;
  jobTitle: string;
  companyName: string;
  jobDescription: string;
  selectedCompareIds: string[];
  analysisMode: AnalysisMode;
  modeInitialized: boolean;
  result: AnalysisResponse | null;
  comparisonResult: CompareRolesResponse | null;
  health: HealthResponse | null;
  sampleJobs: SampleJobDescription[];
  sampleResumeText: string;
}

const DEFAULT_WORKSPACE_STATE: WorkspaceSessionState = {
  workspaceMode: "single",
  inputMode: "file",
  selectedFile: null,
  resumeText: "",
  extractionInfo: null,
  fileError: null,
  jobTitle: "AI Engineer",
  companyName: "",
  jobDescription: "",
  selectedCompareIds: ["ai-engineer", "backend-developer", "ml-engineer"],
  analysisMode: "rule_based",
  modeInitialized: false,
  result: null,
  comparisonResult: null,
  health: null,
  sampleJobs: [],
  sampleResumeText: "",
};

interface AiSessionContextValue {
  apiKey: string;
  setApiKeyWithAutoDetect: (key: string) => void;
  providerOverride: "auto" | DetectedProvider;
  setProviderOverrideAndModel: (provider: "auto" | DetectedProvider) => void;
  resolvedProvider: DetectedProvider;
  model: string;
  setModel: (model: string) => void;
  aiConsent: boolean;
  setAiConsent: (consent: boolean) => void;
  serverCapabilities: ProviderCapabilities | null;
  setServerCapabilities: (caps: ProviderCapabilities | null) => void;
  bubbleOpen: boolean;
  setBubbleOpen: (open: boolean) => void;
  workspaceContext: WorkspaceChatContext;
  workspaceState: WorkspaceSessionState;
  updateWorkspaceState: (
    updater:
      | Partial<WorkspaceSessionState>
      | ((prev: WorkspaceSessionState) => WorkspaceSessionState)
  ) => void;
  hasReadyAi: boolean;
}

const AiSessionContext = createContext<AiSessionContextValue | null>(null);

export function AiSessionProvider({ children }: { children: React.ReactNode }) {
  const [apiKey, setApiKey] = useState("");
  const [providerOverride, setProviderOverride] = useState<"auto" | DetectedProvider>("auto");
  const [model, setModel] = useState("gemini-2.5-flash");
  const [aiConsent, setAiConsent] = useState(true);
  const [serverCapabilities, setServerCapabilities] = useState<ProviderCapabilities | null>(null);
  const [bubbleOpen, setBubbleOpen] = useState(false);
  const [workspaceState, setWorkspaceState] = useState<WorkspaceSessionState>(
    DEFAULT_WORKSPACE_STATE
  );

  const updateWorkspaceState = useCallback(
    (
      updater:
        | Partial<WorkspaceSessionState>
        | ((prev: WorkspaceSessionState) => WorkspaceSessionState)
    ) => {
      setWorkspaceState((prev) =>
        typeof updater === "function" ? updater(prev) : { ...prev, ...updater }
      );
    },
    []
  );

  const workspaceContext = useMemo<WorkspaceChatContext>(
    () => ({
      resumeText: workspaceState.resumeText,
      jobDescription: workspaceState.jobDescription,
      jobTitle: workspaceState.jobTitle || "Target Role",
      analysisResult: workspaceState.result,
    }),
    [
      workspaceState.jobDescription,
      workspaceState.jobTitle,
      workspaceState.result,
      workspaceState.resumeText,
    ]
  );

  const autoDetected = detectProviderFromKey(apiKey);
  const serverProvider =
    serverCapabilities?.ai_available &&
    (serverCapabilities.configured_provider === "gemini" ||
      serverCapabilities.configured_provider === "anthropic" ||
      serverCapabilities.configured_provider === "openai")
      ? (serverCapabilities.configured_provider as DetectedProvider)
      : "gemini";

  const resolvedProvider: DetectedProvider =
    providerOverride !== "auto"
      ? providerOverride
      : autoDetected ?? serverProvider;

  const setApiKeyWithAutoDetect = useCallback(
    (nextKey: string) => {
      setApiKey(nextKey);
      if (providerOverride === "auto") {
        const detected = detectProviderFromKey(nextKey);
        if (detected) {
          setModel(FAST_PROVIDER_MODELS[detected].defaultModel);
        }
      }
    },
    [providerOverride]
  );

  const setProviderOverrideAndModel = useCallback(
    (nextProvider: "auto" | DetectedProvider) => {
      setProviderOverride(nextProvider);
      const target =
        nextProvider === "auto"
          ? detectProviderFromKey(apiKey) ?? "gemini"
          : nextProvider;
      setModel(FAST_PROVIDER_MODELS[target].defaultModel);
    },
    [apiKey]
  );

  const hasReadyAi = Boolean(serverCapabilities?.ai_available || apiKey.trim().length > 0);

  return (
    <AiSessionContext.Provider
      value={{
        apiKey,
        setApiKeyWithAutoDetect,
        providerOverride,
        setProviderOverrideAndModel,
        resolvedProvider,
        model,
        setModel,
        aiConsent,
        setAiConsent,
        serverCapabilities,
        setServerCapabilities,
        bubbleOpen,
        setBubbleOpen,
        workspaceContext,
        workspaceState,
        updateWorkspaceState,
        hasReadyAi,
      }}
    >
      {children}
    </AiSessionContext.Provider>
  );
}

export function useAiSession() {
  const ctx = useContext(AiSessionContext);
  if (!ctx) {
    throw new Error("useAiSession must be used inside AiSessionProvider");
  }
  return ctx;
}
