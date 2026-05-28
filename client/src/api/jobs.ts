import api from './client';

export interface Job {
  id: string;
  title: string;
  department: string;
  description: string;
  requirements: string[];
  minEducation?: string | null;
  minWorkYears?: number | null;
  requiredSkills: string[];
  status: string;
  createdAt: string;
  updatedAt: string;
  matches?: any[];
  _count?: { matches: number };
}

export interface CreateJobPayload {
  title: string;
  department?: string;
  description?: string;
  requirements?: string[];
  minEducation?: string;
  minWorkYears?: number;
  requiredSkills?: string[];
  status?: string;
}

export const jobApi = {
  create: (data: CreateJobPayload) => api.post<{ job: Job }>('/jobs', data),
  list: (params?: { status?: string }) => api.get<{ jobs: Job[] }>('/jobs', { params }),
  get: (id: string) => api.get<{ job: Job }>(`/jobs/${id}`),
  update: (id: string, data: Partial<Job>) => api.put<{ job: Job }>(`/jobs/${id}`, data),
  delete: (id: string) => api.delete(`/jobs/${id}`),
};
