"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatBytes } from "@/lib/utils";

const MAX_BYTES = 3 * 1024 * 1024;
const ALLOWED_EXT = [".pdf", ".docx", ".txt"];

interface ResumeUploadPanelProps {
  inputMode: "file" | "text";
  onInputModeChange: (mode: "file" | "text") => void;
  selectedFile: File | null;
  onFileSelect: (file: File | null) => void;
  resumeText: string;
  onResumeTextChange: (text: string) => void;
  extracting: boolean;
  extractionInfo: string | null;
  fileError: { message: string; suggestion?: string | null } | null;
}

export function ResumeUploadPanel({
  inputMode,
  onInputModeChange,
  selectedFile,
  onFileSelect,
  resumeText,
  onResumeTextChange,
  extracting,
  extractionInfo,
  fileError,
}: ResumeUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const validateAndAcceptFile = (file: File) => {
    setLocalError(null);
    const lowerName = file.name.toLowerCase();
    const validExt = ALLOWED_EXT.some((ext) => lowerName.endsWith(ext));
    if (!validExt) {
      setLocalError("Unsupported file format. Please upload a .pdf, .docx, or .txt file.");
      onFileSelect(null);
      return;
    }
    if (file.size === 0) {
      setLocalError("The selected file is empty (0 bytes). Please choose another file or paste text.");
      onFileSelect(null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setLocalError(
        `File size (${formatBytes(file.size)}) exceeds the 3 MB maximum limit. Compress the file or paste text.`
      );
      onFileSelect(null);
      return;
    }
    onFileSelect(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      validateAndAcceptFile(dropped);
    }
  };

  return (
    <Card className="h-full">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-indigo-400 light:text-indigo-600" />
              1. Your Resume
            </CardTitle>
            <CardDescription className="mt-1">
              Upload PDF, DOCX, or TXT (max 3 MB) or paste resume text directly.
            </CardDescription>
          </div>

          <div
            role="tablist"
            aria-label="Resume input method"
            className="surface-muted inline-flex rounded-xl p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === "file"}
              onClick={() => onInputModeChange("file")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                inputMode === "file"
                  ? "bg-indigo-600 text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              )}
            >
              Upload File
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === "text"}
              onClick={() => onInputModeChange("text")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                inputMode === "text"
                  ? "bg-indigo-600 text-white"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              )}
            >
              Paste Text
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {inputMode === "file" ? (
          <>
            <div
              role="button"
              tabIndex={0}
              aria-label="Drop resume file here or click to browse"
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                dragging
                  ? "border-indigo-400 bg-indigo-500/10"
                  : "border-[var(--border-subtle)] hover:border-indigo-500/50 hover:bg-indigo-500/5"
              )}
            >
              <UploadCloud className="h-10 w-10 text-indigo-400 light:text-indigo-600 mb-3" />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Drag and drop your resume here, or click to browse
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Supports PDF, DOCX, TXT &bull; Max 3 MB &bull; Processed in memory only
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt"
                className="hidden"
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  if (chosen) validateAndAcceptFile(chosen);
                  e.target.value = "";
                }}
              />
            </div>

            {selectedFile && (
              <div className="surface-muted flex items-center justify-between gap-3 rounded-xl px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {formatBytes(selectedFile.size)}
                    {extracting ? " • Extracting text..." : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLocalError(null);
                    onFileSelect(null);
                  }}
                  aria-label="Remove selected file"
                >
                  <Trash2 className="h-4 w-4 text-rose-400" />
                  Remove
                </Button>
              </div>
            )}

            {extractionInfo && !fileError && !localError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300 light:text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{extractionInfo}</span>
              </div>
            )}

            {(localError || fileError) && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300 light:text-rose-800 space-y-2"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span className="font-medium">{localError || fileError?.message}</span>
                </div>
                {fileError?.suggestion && (
                  <p className="pl-6 opacity-90">{fileError.suggestion}</p>
                )}
                <div className="pl-6">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onInputModeChange("text")}
                  >
                    Switch to Paste Text
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <label htmlFor="resume-text-area">Paste your full resume content</label>
              <div className="flex items-center gap-3">
                <span>{resumeText.length.toLocaleString()} chars</span>
                {resumeText && (
                  <button
                    type="button"
                    onClick={() => onResumeTextChange("")}
                    className="text-rose-400 hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <Textarea
              id="resume-text-area"
              value={resumeText}
              onChange={(e) => onResumeTextChange(e.target.value)}
              placeholder="Paste your resume summary, education, work experience, projects, and technical skills..."
              className="min-h-[250px] font-mono text-xs leading-relaxed"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
