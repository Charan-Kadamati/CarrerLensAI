"use client";

import { Briefcase, Eraser, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { SampleJobDescription } from "@/types/analysis";

interface JobDescriptionPanelProps {
  jobTitle: string;
  onJobTitleChange: (val: string) => void;
  companyName: string;
  onCompanyNameChange: (val: string) => void;
  jobDescription: string;
  onJobDescriptionChange: (val: string) => void;
  sampleJobs: SampleJobDescription[];
  onSelectSampleJob: (job: SampleJobDescription) => void;
}

export function JobDescriptionPanel({
  jobTitle,
  onJobTitleChange,
  companyName,
  onCompanyNameChange,
  jobDescription,
  onJobDescriptionChange,
  sampleJobs,
  onSelectSampleJob,
}: JobDescriptionPanelProps) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-[var(--accent-info-text)]" />
          2. Target Job Description
        </CardTitle>
        <CardDescription>
          Enter role details or pick a preset role to test skill matching immediately.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {sampleJobs.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-[var(--accent-info-text)]" />
              Sample Job Descriptions
            </span>
            <div className="flex flex-wrap gap-1.5">
              {sampleJobs.map((job) => {
                const isSelected =
                  jobTitle.trim().toLowerCase() === job.job_title.toLowerCase() &&
                  jobDescription.trim() === job.job_description.trim();
                return (
                  <Button
                    key={job.id}
                    type="button"
                    size="sm"
                    variant={isSelected ? "default" : "outline"}
                    onClick={() => onSelectSampleJob(job)}
                  >
                    {job.job_title}
                  </Button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="job-title-input" className="text-xs font-medium text-[var(--text-secondary)]">
              Job Title
            </label>
            <Input
              id="job-title-input"
              value={jobTitle}
              onChange={(e) => onJobTitleChange(e.target.value)}
              placeholder="e.g., AI Engineer"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="company-input" className="text-xs font-medium text-[var(--text-secondary)]">
              Company Name (Optional)
            </label>
            <Input
              id="company-input"
              value={companyName}
              onChange={(e) => onCompanyNameChange(e.target.value)}
              placeholder="e.g., NovaMind AI"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <label htmlFor="jd-textarea">Job Description (Required, Preferred, Qualifications, Experience)</label>
            <div className="flex items-center gap-3">
              <span>{jobDescription.length.toLocaleString()} / 25,000 chars</span>
              {jobDescription && (
                <button
                  type="button"
                  onClick={() => onJobDescriptionChange("")}
                  className="inline-flex items-center gap-1 text-rose-400 hover:underline cursor-pointer"
                >
                  <Eraser className="h-3 w-3" />
                  Clear
                </button>
              )}
            </div>
          </div>
          <Textarea
            id="jd-textarea"
            value={jobDescription}
            onChange={(e) => onJobDescriptionChange(e.target.value)}
            placeholder="Paste the job description including Required Skills, Preferred Skills, Qualifications, Responsibilities, and Experience requirements..."
            className="min-h-[190px] leading-relaxed"
          />
        </div>
      </CardContent>
    </Card>
  );
}
