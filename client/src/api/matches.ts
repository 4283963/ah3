import api from './client';

export interface Match {
  id: string;
  candidateId: string;
  jobId: string;
  score: number;
  status: string;
  createdAt: string;
  updatedAt: string;
  candidate?: any;
  job?: any;
  reviewedBy?: any;
}

export interface FunnelData {
  status: string;
  count: number;
}

export const matchApi = {
  run: (data?: { candidateIds?: string[]; jobIds?: string[] }) =>
    api.post<{ matches: Match[]; totalGenerated: number }>('/matches/run', data),
  list: (params?: { jobId?: string; candidateId?: string; status?: string; minScore?: number }) =>
    api.get<{ matches: Match[] }>('/matches', { params }),
  funnel: () => api.get<{ funnel: FunnelData[] }>('/matches/funnel'),
  update: (id: string, data: { status: string }) =>
    api.patch<{ match: Match }>(`/matches/${id}`, data),
  delete: (id: string) => api.delete(`/matches/${id}`),
};
