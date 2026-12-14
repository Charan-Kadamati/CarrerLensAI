export type AnalysisMode = "rule_based" | "ai";
export type ComparisonStatus = "matched" | "partial" | "missing";
export type PriorityLevel = "High" | "Medium" | "Low";

export interface ResumeSummary {
  technical_skills: string[];
  qualifications: string[];
  experience: string[];
  projects: string[];
}

export interface JobRequirements {
  required_skills: string[];
  preferred_skills: string[];
  qualifications: string[];
  experience_requirements: string[];
}

export interface SkillCoverage {
  percentage: number | null;
  available: boolean;
  matched_count: number;
  required_count: number;
  formula: string;
  label: string;
}

export interface SkillMatch {
  skill: string;
  evidence: string;
  matched_via?: string | null;
}

export interface PreferredSkillMatch {
  skill: string;
  evidence: string;
}

export interface QualificationComparison {
  requirement: string;
  status: ComparisonStatus;
  evidence: string;
}

export interface ExperienceComparison {
  requirement: string;
  status: ComparisonStatus;
  evidence: string;
}

export interface Recommendation {
  skill: string;
  priority: PriorityLevel;
  action: string;
  reason: string;
}

export interface RoadmapItem {
  week: number;
  topic: string;
  task: string;
  target_skill: string;
}

export interface ResumeImprovement {
  section: string;
  suggestion: string;
  rationale: string;
}

export interface AnalysisResponse {
  analysis_mode: AnalysisMode;
  provider: string;
  model: string | null;
  job_title: string;
  company_name: string | null;
  resume_summary: ResumeSummary;
  job_requirements: JobRequirements;
  skill_coverage: SkillCoverage;
  matching_skills: SkillMatch[];
  missing_skills: string[];
  preferred_skill_matches: PreferredSkillMatch[];
  missing_preferred_skills: string[];
  qualification_analysis: QualificationComparison[];
  experience_analysis: ExperienceComparison[];
  recommendations: Recommendation[];
  learning_roadmap: RoadmapItem[];
  resume_improvements: ResumeImprovement[];
  skill_categories: Record<string, string>;
  limitations: string[];
  privacy_notice: string;
}

export interface CompareRoleTarget {
  job_title: string;
  company_name?: string | null;
  job_description: string;
}

export interface SharedMissingSkill {
  skill: string;
  category: string;
  missing_in_roles: string[];
  role_count: number;
}

export interface CompareRolesResponse {
  results: AnalysisResponse[];
  best_fit_role: string | null;
  shared_missing_skills: SharedMissingSkill[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatResponse {
  reply: string;
  provider: string;
  model: string;
}

export interface ProviderCapabilities {
  rule_based_available: boolean;
  ai_available: boolean;
  configured_provider: string;
  configured_model: string | null;
  ai_disabled_reason: string | null;
}

export interface HealthResponse {
  status: "ok";
  app_name: string;
  version: string;
  available_modes: AnalysisMode[];
  capabilities: ProviderCapabilities;
  max_file_size_bytes: number;
}

export interface SampleJobDescription {
  id: string;
  job_title: string;
  company_name: string;
  job_description: string;
}

export interface SampleDataResponse {
  sample_resume_title: string;
  sample_resume_text: string;
  sample_jobs: SampleJobDescription[];
}

export interface ExtractResumeResponse {
  filename: string;
  file_type: "pdf" | "docx" | "txt";
  file_size_bytes: number;
  character_count: number;
  word_count: number;
  extracted_text: string;
  warnings: string[];
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  fallback_available?: boolean;
  suggestion?: string | null;
}
