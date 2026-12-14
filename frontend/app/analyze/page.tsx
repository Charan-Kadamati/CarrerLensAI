"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Cpu,
  KeyRound,
  Layers,
  Loader2,
  Play,
  Target,
} from "lucide-react";
import { useAiSession } from "@/components/ai/ai-session-context";
import { JobDescriptionPanel } from "@/components/workspace/job-description-panel";
import { MultiRoleDashboard } from "@/components/dashboard/multi-role-dashboard";
import { ResultsDashboard } from "@/components/dashboard/results-dashboard";
import { ResumeUploadPanel } from "@/components/workspace/resume-upload-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ApiClientError,
  FAST_PROVIDER_MODELS,
  analyzeResumeFile,
  analyzeResumeText,
  compareRoles,
  extractResumeFile,
  fetchHealth,
  fetchSampleData,
} from "@/lib/api";
import type { AnalysisMode, AnalysisResponse } from "@/types/analysis";

function AnalyzeWorkspaceContent() {
  const searchParams = useSearchParams();
  const autoSample = searchParams.get("sample") === "true";
  const requestedRole = searchParams.get("role");

  const {
    apiKey,
    resolvedProvider,
    model,
    aiConsent,
    setServerCapabilities,
    setBubbleOpen,
    workspaceState,
    updateWorkspaceState,
    hasReadyAi,
  } = useAiSession();

  const {
    workspaceMode,
    inputMode,
    selectedFile,
    resumeText,
    extractionInfo,
    fileError,
    jobTitle,
    companyName,
    jobDescription,
    selectedCompareIds,
    analysisMode,
    result,
    comparisonResult,
    health,
    sampleJobs,
    sampleResumeText,
  } = workspaceState;

  const [healthError, setHealthError] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<{
    message: string;
    suggestion?: string | null;
    fallbackAvailable?: boolean;
  } | null>(null);

  const autoSampleHandledRef = useRef<boolean>(false);
  const appliedRoleRef = useRef<string | null>(null);
  const cachedInitRef = useRef({ health, sampleJobs, sampleResumeText });

  useEffect(() => {
    cachedInitRef.current = { health, sampleJobs, sampleResumeText };
  }, [health, sampleJobs, sampleResumeText]);

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      try {
        const cached = cachedInitRef.current;
        const [healthData, sampleData] =
          cached.health && cached.sampleJobs.length > 0
            ? [
                cached.health,
                {
                  sample_jobs: cached.sampleJobs,
                  sample_resume_text: cached.sampleResumeText,
                },
              ]
            : await Promise.all([fetchHealth(), fetchSampleData()]);

        if (!active) return;

        setServerCapabilities(healthData.capabilities);
        updateWorkspaceState((prev) => ({
          ...prev,
          health: healthData,
          sampleJobs: sampleData.sample_jobs,
          sampleResumeText: sampleData.sample_resume_text,
          analysisMode:
            !prev.modeInitialized && healthData.capabilities.ai_available
              ? "ai"
              : prev.analysisMode,
          modeInitialized: true,
        }));

        const targetJob =
          (requestedRole
            ? sampleData.sample_jobs.find((j) => j.id === requestedRole)
            : undefined) ?? sampleData.sample_jobs[0];

        if (
          requestedRole &&
          targetJob &&
          !autoSample &&
          appliedRoleRef.current !== requestedRole
        ) {
          appliedRoleRef.current = requestedRole;
          updateWorkspaceState((prev) => ({
            ...prev,
            jobTitle: targetJob.job_title,
            companyName: targetJob.company_name,
            jobDescription: targetJob.job_description,
            result: null,
            comparisonResult: null,
          }));
        }

        if (
          autoSample &&
          !autoSampleHandledRef.current &&
          sampleData.sample_resume_text &&
          targetJob
        ) {
          autoSampleHandledRef.current = true;
          updateWorkspaceState((prev) => ({
            ...prev,
            workspaceMode: "single",
            inputMode: "text",
            selectedFile: null,
            extractionInfo: null,
            fileError: null,
            resumeText: sampleData.sample_resume_text,
            jobTitle: targetJob.job_title,
            companyName: targetJob.company_name,
            jobDescription: targetJob.job_description,
            analysisMode: "rule_based",
            modeInitialized: true,
          }));
          setAnalyzing(true);
          try {
            const sampleResult = await analyzeResumeText({
              resume_text: sampleData.sample_resume_text,
              job_description: targetJob.job_description,
              job_title: targetJob.job_title,
              company_name: targetJob.company_name,
              mode: "rule_based",
              ai_consent: false,
            });
            if (active) {
              updateWorkspaceState({ result: sampleResult, comparisonResult: null });
            }
          } finally {
            if (active) {
              setAnalyzing(false);
            }
          }
        }
      } catch (err) {
        if (!active) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Could not reach the CareerLens AI backend service.";
        setHealthError(
          `${msg} Verify NEXT_PUBLIC_API_URL and confirm the FastAPI server is running.`
        );
      }
    }

    loadInitial();
    return () => {
      active = false;
    };
  }, [autoSample, requestedRole, setServerCapabilities, updateWorkspaceState]);

  const handleFileSelect = useCallback(
    async (file: File | null) => {
      updateWorkspaceState({
        selectedFile: file,
        fileError: null,
        extractionInfo: null,
        ...(file === null ? { resumeText: "" } : {}),
      });
      if (!file) {
        return;
      }

      setExtracting(true);
      try {
        const extracted = await extractResumeFile(file);
        updateWorkspaceState({
          resumeText: extracted.extracted_text,
          extractionInfo: `Extracted ${extracted.character_count.toLocaleString()} characters (${extracted.word_count.toLocaleString()} words) from ${extracted.filename}.`,
        });
      } catch (err) {
        if (err instanceof ApiClientError) {
          updateWorkspaceState({
            fileError: { message: err.message, suggestion: err.suggestion },
          });
        } else {
          updateWorkspaceState({
            fileError: {
              message: "Failed to extract text from the uploaded resume file.",
            },
          });
        }
      } finally {
        setExtracting(false);
      }
    },
    [updateWorkspaceState]
  );

  const toggleCompareRole = (id: string) => {
    updateWorkspaceState((prev) => {
      if (prev.selectedCompareIds.includes(id)) {
        return {
          ...prev,
          selectedCompareIds: prev.selectedCompareIds.filter((item) => item !== id),
        };
      }
      if (prev.selectedCompareIds.length >= 4) {
        return prev;
      }
      return {
        ...prev,
        selectedCompareIds: [...prev.selectedCompareIds, id],
      };
    });
  };

  const aiAvailable = Boolean(health?.capabilities.ai_available);

  const runAnalysis = useCallback(
    async (override?: { mode?: AnalysisMode; consent?: boolean }) => {
      const targetMode = override?.mode ?? analysisMode;
      const targetConsent = override?.consent ?? aiConsent;

      setAnalysisError(null);

      if (targetMode === "ai" && !hasReadyAi) {
        setBubbleOpen(true);
        setAnalysisError({
          message: "Enter your API key (Gemini, Claude, or OpenAI) in the AI Assistant bubble to run AI mode.",
          fallbackAvailable: true,
          suggestion: "Or switch to Rule-Based Demo Mode for instant free analysis.",
        });
        return;
      }

      if (targetMode === "ai" && !targetConsent) {
        setBubbleOpen(true);
        setAnalysisError({
          message: "Confirm the privacy consent checkbox in the AI Assistant bubble before running AI mode.",
          fallbackAvailable: true,
          suggestion: "Or switch to Rule-Based Demo Mode for instant local analysis.",
        });
        return;
      }

      const activeProvider = apiKey.trim() ? resolvedProvider : undefined;
      const activeModel = model.trim() || FAST_PROVIDER_MODELS[resolvedProvider].defaultModel;

      if (workspaceMode === "compare") {
        if (resumeText.trim().length < 30) {
          setAnalysisError({
            message: "Upload a resume or paste at least 30 characters before comparing roles.",
          });
          return;
        }
        const selectedTargets = sampleJobs.filter((j) =>
          selectedCompareIds.includes(j.id)
        );
        if (selectedTargets.length < 2 || selectedTargets.length > 4) {
          setAnalysisError({
            message: "Select 2 to 4 target roles to compare.",
          });
          return;
        }

        setAnalyzing(true);
        try {
          const cmp = await compareRoles({
            resume_text: resumeText,
            targets: selectedTargets.map((j) => ({
              job_title: j.job_title,
              company_name: j.company_name,
              job_description: j.job_description,
            })),
            mode: targetMode,
            ai_consent: targetConsent,
            api_key: apiKey.trim() || undefined,
            provider: activeProvider,
            model: activeModel,
          });
          updateWorkspaceState({ comparisonResult: cmp, result: null });
        } catch (err) {
          if (err instanceof ApiClientError) {
            setAnalysisError({
              message: err.message,
              suggestion: err.suggestion,
              fallbackAvailable: err.fallbackAvailable,
            });
          } else {
            setAnalysisError({
              message: err instanceof Error ? err.message : "Comparison failed unexpectedly.",
              fallbackAvailable: true,
            });
          }
        } finally {
          setAnalyzing(false);
        }
        return;
      }

      if (inputMode === "file" && !selectedFile && resumeText.trim().length < 30) {
        setAnalysisError({
          message: "Upload a resume file or switch to Paste Text.",
        });
        return;
      }
      if (resumeText.trim().length < 30 && !selectedFile) {
        setAnalysisError({
          message: "Resume text must contain at least 30 characters.",
        });
        return;
      }
      if (jobDescription.trim().length < 30) {
        setAnalysisError({
          message: "Job description must contain at least 30 characters.",
        });
        return;
      }

      setAnalyzing(true);
      try {
        let response: AnalysisResponse;
        if (inputMode === "file" && selectedFile) {
          response = await analyzeResumeFile({
            file: selectedFile,
            job_description: jobDescription,
            job_title: jobTitle.trim() || "Target Role",
            company_name: companyName,
            mode: targetMode,
            ai_consent: targetConsent,
            api_key: apiKey.trim() || undefined,
            provider: activeProvider,
            model: activeModel,
          });
        } else {
          response = await analyzeResumeText({
            resume_text: resumeText,
            job_description: jobDescription,
            job_title: jobTitle.trim() || "Target Role",
            company_name: companyName,
            mode: targetMode,
            ai_consent: targetConsent,
            api_key: apiKey.trim() || undefined,
            provider: activeProvider,
            model: activeModel,
          });
        }
        updateWorkspaceState({ result: response, comparisonResult: null });
      } catch (err) {
        if (err instanceof ApiClientError) {
          setAnalysisError({
            message: err.message,
            suggestion: err.suggestion,
            fallbackAvailable: err.fallbackAvailable,
          });
        } else {
          setAnalysisError({
            message:
              err instanceof Error
                ? err.message
                : "Analysis request failed unexpectedly.",
            fallbackAvailable: true,
          });
        }
      } finally {
        setAnalyzing(false);
      }
    },
    [
      aiConsent,
      analysisMode,
      apiKey,
      companyName,
      hasReadyAi,
      inputMode,
      jobDescription,
      jobTitle,
      model,
      resolvedProvider,
      resumeText,
      sampleJobs,
      selectedCompareIds,
      selectedFile,
      setBubbleOpen,
      updateWorkspaceState,
      workspaceMode,
    ]
  );

  const handleLoadSampleInputs = () => {
    if (!sampleResumeText || sampleJobs.length === 0) return;
    const firstJob = sampleJobs[0];
    updateWorkspaceState({
      inputMode: "text",
      selectedFile: null,
      fileError: null,
      extractionInfo: null,
      resumeText: sampleResumeText,
      jobTitle: firstJob.job_title,
      companyName: firstJob.company_name,
      jobDescription: firstJob.job_description,
    });
    setAnalysisError(null);
  };

  const handleReset = () => {
    updateWorkspaceState({ result: null, comparisonResult: null });
    setAnalysisError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const providerLabel = FAST_PROVIDER_MODELS[resolvedProvider].label;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      {/* Compact Workspace Header */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analysis Workspace</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Match your resume against one role or compare multiple roles side by side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!result && !comparisonResult && (
            <div
              role="tablist"
              aria-label="Workspace Analysis Mode"
              className="surface-card inline-flex rounded-xl p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={workspaceMode === "single"}
                onClick={() => {
                  updateWorkspaceState({ workspaceMode: "single" });
                  setAnalysisError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  workspaceMode === "single"
                    ? "bg-blue-600 text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                Single Role
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceMode === "compare"}
                onClick={() => {
                  updateWorkspaceState({ workspaceMode: "compare" });
                  setAnalysisError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  workspaceMode === "compare"
                    ? "bg-blue-600 text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Multi-Role Comparison
              </button>
            </div>
          )}

          {sampleResumeText && !result && !comparisonResult && (
            <Button type="button" variant="outline" size="sm" onClick={handleLoadSampleInputs}>
              <Play className="h-3.5 w-3.5 text-[var(--accent-success-text)]" />
              Load Synthetic Sample
            </Button>
          )}
        </div>
      </div>

      {healthError && (
        <div
          role="alert"
          className="no-print flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300 light:text-rose-800"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{healthError}</span>
        </div>
      )}

      {result ? (
        <ResultsDashboard
          result={result}
          resumeText={resumeText}
          onOpenAiBubble={() => setBubbleOpen(true)}
          onReset={handleReset}
        />
      ) : comparisonResult ? (
        <MultiRoleDashboard
          comparison={comparisonResult}
          resumeText={resumeText}
          onOpenAiBubble={() => setBubbleOpen(true)}
          onReset={handleReset}
        />
      ) : (
        <div className="space-y-6">
          {/* Clean 2-Column Workspace Inputs */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ResumeUploadPanel
              inputMode={inputMode}
              onInputModeChange={(val) => updateWorkspaceState({ inputMode: val })}
              selectedFile={selectedFile}
              onFileSelect={handleFileSelect}
              resumeText={resumeText}
              onResumeTextChange={(val) => updateWorkspaceState({ resumeText: val })}
              extracting={extracting}
              extractionInfo={extractionInfo}
              fileError={fileError}
            />

            {workspaceMode === "single" ? (
              <JobDescriptionPanel
                jobTitle={jobTitle}
                onJobTitleChange={(val) => updateWorkspaceState({ jobTitle: val })}
                companyName={companyName}
                onCompanyNameChange={(val) => updateWorkspaceState({ companyName: val })}
                jobDescription={jobDescription}
                onJobDescriptionChange={(val) => updateWorkspaceState({ jobDescription: val })}
                sampleJobs={sampleJobs}
                onSelectSampleJob={(job) => {
                  updateWorkspaceState({
                    jobTitle: job.job_title,
                    companyName: job.company_name,
                    jobDescription: job.job_description,
                  });
                }}
              />
            ) : (
              <Card className="h-full">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2">
                    <Layers className="h-5 w-5 text-blue-400" />
                    2. Select 2 to 4 Roles to Compare
                  </CardTitle>
                  <CardDescription>
                    Compare one resume side by side and discover which missing skill unlocks multiple roles at once.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {sampleJobs.map((job) => {
                    const checked = selectedCompareIds.includes(job.id);
                    return (
                      <label
                        key={job.id}
                        className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
                          checked
                            ? "border-blue-500/60 bg-blue-500/10"
                            : "border-[var(--border-subtle)] hover:border-blue-500/35"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCompareRole(job.id)}
                          className="mt-1 h-4 w-4 rounded accent-blue-600"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm">{job.job_title}</span>
                            <span className="text-xs text-[var(--text-secondary)]">
                              {job.company_name}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)] line-clamp-1">
                            {job.job_description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </CardContent>
              </Card>
            )}
          </div>

          {analysisError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300 light:text-rose-800 space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">{analysisError.message}</p>
                  {analysisError.suggestion && (
                    <p className="mt-1 text-xs opacity-90">{analysisError.suggestion}</p>
                  )}
                </div>
              </div>
              {analysisError.fallbackAvailable && (
                <div className="pl-7">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      updateWorkspaceState({ analysisMode: "rule_based" });
                      runAnalysis({ mode: "rule_based", consent: false });
                    }}
                  >
                    <Cpu className="h-4 w-4" />
                    Switch to Rule-Based Demo Mode
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Clean Compact Action Bar */}
          <div className="surface-card flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <div className="surface-muted inline-flex rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => {
                    updateWorkspaceState({ analysisMode: "rule_based" });
                    setAnalysisError(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    analysisMode === "rule_based"
                      ? "bg-blue-600 text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Rule-Based Demo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateWorkspaceState({ analysisMode: "ai" });
                    setAnalysisError(null);
                    if (!hasReadyAi || !aiConsent) {
                      setBubbleOpen(true);
                    }
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    analysisMode === "ai"
                      ? "bg-emerald-600 text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  AI-Powered Mode
                </button>
              </div>

              {analysisMode === "ai" && (
                <button
                  type="button"
                  onClick={() => setBubbleOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-info-text)] hover:underline cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {hasReadyAi && aiConsent
                    ? `${providerLabel} (${model}) Ready`
                    : aiAvailable
                      ? "Confirm consent in AI Assistant"
                      : "Enter API key in AI Assistant"}
                </button>
              )}
            </div>

            <Button
              type="button"
              size="lg"
              disabled={analyzing || extracting}
              onClick={() => runAnalysis()}
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {workspaceMode === "compare" ? "Comparing Roles..." : "Analyzing..."}
                </>
              ) : (
                <>
                  {workspaceMode === "compare" ? (
                    <Layers className="h-4 w-4" />
                  ) : (
                    <ArrowRight className="h-4 w-4" />
                  )}
                  {workspaceMode === "compare" ? "Compare Across Roles" : "Analyze Resume"}
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AnalyzePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-[var(--text-secondary)]">
          Loading CareerLens AI workspace...
        </div>
      }
    >
      <AnalyzeWorkspaceContent />
    </Suspense>
  );
}
