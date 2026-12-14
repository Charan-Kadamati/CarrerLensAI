"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Bot,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MessageCircle,
  Send,
  Settings2,
  Trash2,
  User,
  X,
} from "lucide-react";
import { useAiSession } from "@/components/ai/ai-session-context";
import { FormattedChatMessage } from "@/components/ai/formatted-chat-message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ApiClientError,
  type DetectedProvider,
  FAST_PROVIDER_MODELS,
  sendChatMessage,
} from "@/lib/api";
import type { ChatMessage } from "@/types/analysis";

const QUICK_QUESTIONS = [
  "Tailor my project bullets honestly",
  "5 interview questions for my gaps",
  "Fast Week 1 plan for missing skills",
];

export function AiBubble() {
  const {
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
    bubbleOpen,
    setBubbleOpen,
    workspaceContext,
    hasReadyAi,
  } = useAiSession();

  const [showKey, setShowKey] = useState(false);
  const [showConfig, setShowConfig] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const providerMeta = FAST_PROVIDER_MODELS[resolvedProvider];

  const handleSend = async (overrideText?: string) => {
    const query = (overrideText ?? draft).trim();
    if (!query || sending) return;

    setError(null);
    if (!hasReadyAi) {
      setShowConfig(true);
      setError("Paste a Gemini, Claude, or OpenAI API key first.");
      return;
    }
    if (!aiConsent) {
      setShowConfig(true);
      setError("Confirm the consent checkbox before sending your query.");
      return;
    }

    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content: query },
    ];
    setMessages(nextMessages);
    if (!overrideText) setDraft("");
    setSending(true);

    try {
      const analysisSummary = workspaceContext.analysisResult
        ? {
            skill_coverage: workspaceContext.analysisResult.skill_coverage,
            matched_skills: workspaceContext.analysisResult.matching_skills.map((m) => m.skill),
            missing_skills: workspaceContext.analysisResult.missing_skills,
          }
        : undefined;

      const resp = await sendChatMessage({
        messages: nextMessages,
        resume_text: workspaceContext.resumeText,
        job_description: workspaceContext.jobDescription,
        job_title: workspaceContext.jobTitle,
        analysis_context: analysisSummary,
        ai_consent: aiConsent,
        api_key: apiKey.trim() || undefined,
        provider: apiKey.trim() ? resolvedProvider : undefined,
        model: model.trim() || providerMeta.defaultModel,
      });

      setMessages([...nextMessages, { role: "assistant", content: resp.reply }]);
      setShowConfig(false);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : "Failed to reach AI chat.");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="no-print fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {bubbleOpen && (
        <div
          role="dialog"
          aria-label="CareerLens AI Assistant"
          className="surface-card flex w-[min(410px,calc(100vw-2rem))] max-h-[min(620px,calc(100vh-6rem))] flex-col overflow-hidden rounded-2xl shadow-2xl border border-[var(--border-subtle)]"
        >
          {/* Bubble Header */}
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                <Bot className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold truncate">AI Career Assistant</p>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      hasReadyAi && aiConsent ? "bg-emerald-400" : "bg-amber-400"
                    }`}
                  />
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">
                  {providerMeta.label} &bull; {model || providerMeta.defaultModel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setShowConfig((prev) => !prev)}
                aria-label="Toggle API Key & Model settings"
                title="API Key & Model Settings"
              >
                <Settings2 className="h-4 w-4" />
              </Button>
              {messages.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setMessages([]);
                    setError(null);
                  }}
                  aria-label="Clear chat"
                  title="Clear chat"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setBubbleOpen(false)}
                aria-label="Close AI Assistant"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Collapsible Multi-Provider Key & Model Setup */}
          {showConfig && (
            <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/60 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                  <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                  Any Model API Key (Session Only)
                </span>
                <Badge variant={apiKey.trim() ? "success" : "default"}>
                  {apiKey.trim() ? `Detected: ${providerMeta.label}` : "Gemini • Claude • GPT"}
                </Badge>
              </div>

              <div className="relative">
                <Input
                  id="bubble-api-key"
                  type={showKey ? "text" : "password"}
                  value={apiKey}
                  onChange={(e) => setApiKeyWithAutoDetect(e.target.value)}
                  placeholder={
                    serverCapabilities?.ai_available
                      ? "Using server key (or paste AIza / sk-ant / sk-)"
                      : "Paste AIza... (Gemini), sk-ant-... (Claude), or sk-... (ChatGPT)"
                  }
                  className="h-9 pr-9 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  aria-label={showKey ? "Hide API key" : "Show API key"}
                  className="absolute right-2.5 top-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <select
                    aria-label="Provider"
                    value={providerOverride}
                    onChange={(e) =>
                      setProviderOverrideAndModel(
                        e.target.value as "auto" | DetectedProvider
                      )
                    }
                    className="h-8 w-full appearance-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 pr-7 text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="auto">Auto-detect key</option>
                    <option value="gemini">Google Gemini</option>
                    <option value="anthropic">Anthropic Claude</option>
                    <option value="openai">OpenAI ChatGPT</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-2 h-4 w-4 text-[var(--text-secondary)]" />
                </div>

                <div className="relative">
                  <select
                    aria-label="Fast Model"
                    value={
                      providerMeta.models.includes(model)
                        ? model
                        : "__custom__"
                    }
                    onChange={(e) => {
                      if (e.target.value !== "__custom__") {
                        setModel(e.target.value);
                      }
                    }}
                    className="h-8 w-full appearance-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 pr-7 font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {providerMeta.models.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                    {!providerMeta.models.includes(model) && (
                      <option value="__custom__">{model}</option>
                    )}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-2 h-4 w-4 text-[var(--text-secondary)]" />
                </div>
              </div>

              <label className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)] cursor-pointer leading-snug">
                <input
                  type="checkbox"
                  checked={aiConsent}
                  onChange={(e) => setAiConsent(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 rounded accent-blue-600"
                />
                <span>
                  Send redacted resume/JD context (emails, phones &amp; links masked) to{" "}
                  {providerMeta.label}. Keys stay in memory only.
                </span>
              </label>
            </div>
          )}

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-[200px]">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {workspaceContext.resumeText
                    ? `Grounded in your current resume & ${workspaceContext.jobTitle} context.`
                    : "Ask any career, resume, or skill-gap question. Open the Workspace to ground replies in your resume."}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSend(q)}
                      disabled={sending}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-left text-xs text-[var(--text-primary)] hover:border-blue-500/50 transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-2 ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-500/20 text-emerald-400 light:text-emerald-700">
                      <Bot className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.role === "user"
                        ? "bg-blue-600 text-white whitespace-pre-wrap"
                        : "surface-muted text-[var(--text-primary)]"
                    }`}
                  >
                    {msg.role === "user" ? (
                      msg.content
                    ) : (
                      <FormattedChatMessage content={msg.content} />
                    )}
                  </div>
                  {msg.role === "user" && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-500/20 text-blue-400 light:text-blue-700">
                      <User className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
              ))
            )}
            {sending && (
              <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
                <span>Responding with {model || providerMeta.defaultModel}...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {error && (
            <div
              role="alert"
              className="mx-3.5 mb-2 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-[11px] text-rose-300 light:text-rose-800"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
          >
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask AI anything about your fit..."
              className="h-9 text-xs"
              disabled={sending}
            />
            <Button
              type="submit"
              size="sm"
              disabled={sending || !draft.trim()}
              aria-label="Send message"
            >
              {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            </Button>
          </form>
        </div>
      )}

      {/* Floating Bubble Trigger Button (compact icon badge on < sm viewports to avoid obscuring content) */}
      <button
        type="button"
        onClick={() => setBubbleOpen(!bubbleOpen)}
        aria-label="Open AI Assistant"
        className="group relative inline-flex items-center gap-2 rounded-full bg-blue-600 p-3 sm:px-4 sm:py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/30 transition-all hover:bg-blue-500 hover:scale-[1.02] active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
      >
        <MessageCircle className="h-5 w-5" />
        <span className="hidden sm:inline">AI Assistant</span>
        <span
          className={`h-2 w-2 rounded-full ${
            hasReadyAi ? "bg-emerald-300" : "bg-amber-300"
          }`}
        />
      </button>
    </div>
  );
}
