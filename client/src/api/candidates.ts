import api from './client';

export interface Experience {
  id: string;
  company: string;
  position: string;
  startDate?: string;
  endDate?: string;
  description?: string;
}

export type NoShowRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';

export interface NoShowFactor {
  key: string;
  name: string;
  impact: 'positive' | 'negative';
  description: string;
  weight: number;
}

export interface NoShowPrediction {
  score: number;
  level: NoShowRiskLevel;
  label: string;
  color: string;
  factors: NoShowFactor[];
  details: {
    jobChangeFrequency: number;
    averageTenureMonths: number;
    commuteDistanceKm: number;
    commuteScore: number;
    jobHopScore: number;
  };
}

export interface Candidate {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  education?: string | null;
  workYears?: number | null;
  skills: string[];
  tags: string[];
  rawText: string;
  sourceFile?: string | null;
  sourceType?: string | null;
  score?: number | null;
  commuteDistanceKm?: number | null;
  createdAt: string;
  updatedAt: string;
  experiences?: Experience[];
  matches?: any[];
  noShowPrediction?: NoShowPrediction;
}

export interface CandidateListResponse {
  candidates: Candidate[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface CandidateStats {
  total: number;
  education: { level: string | null; count: number }[];
  workYears: { label: string; count: number }[];
  topTags: { tag: string; count: number }[];
  noShowRisk: Record<NoShowRiskLevel, number>;
}

export interface CandidateQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  education?: string;
  minWorkYears?: number;
  tag?: string;
  skill?: string;
  sortBy?: string;
  sortOrder?: string;
  noShowRisk?: NoShowRiskLevel | 'HIGH_PLUS' | 'ALL';
}

export interface BatchUploadResult {
  fileName: string;
  success: boolean;
  candidate?: Candidate;
  error?: string;
}

export interface BatchUploadResponse {
  success: boolean;
  message: string;
  total: number;
  successCount: number;
  failCount: number;
  results: BatchUploadResult[];
}

export const candidateApi = {
  upload: (file: File) => {
    const formData = new FormData();
    formData.append('resume', file);
    return api.post('/candidates/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  batchUpload: (files: File[]) => {
    const formData = new FormData();
    files.forEach(file => formData.append('resumes', file));
    return api.post<BatchUploadResponse>('/candidates/batch-upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  parseOnly: (file: File) => {
    const formData = new FormData();
    formData.append('resume', file);
    return api.post('/candidates/parse-only', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  list: (params?: CandidateQuery) =>
    api.get<CandidateListResponse>('/candidates', { params }),
  get: (id: string) => api.get<{ candidate: Candidate }>(`/candidates/${id}`),
  update: (id: string, data: Partial<Candidate>) =>
    api.put<{ candidate: Candidate }>(`/candidates/${id}`, data),
  updateCommute: (id: string, commuteDistanceKm: number) =>
    api.patch<{ candidate: Candidate }>(`/candidates/${id}/commute`, { commuteDistanceKm }),
  predict: (id: string, commuteDistanceKm?: number) =>
    api.post<{ prediction: NoShowPrediction }>(`/candidates/${id}/predict`, { commuteDistanceKm }),
  delete: (id: string) => api.delete(`/candidates/${id}`),
  stats: () => api.get<{ stats: CandidateStats }>('/candidates/stats'),
};
