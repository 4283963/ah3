export const serializeArray = (arr: string[] | null | undefined): string => {
  if (!arr || !Array.isArray(arr)) return '[]';
  try {
    return JSON.stringify(arr);
  } catch {
    return '[]';
  }
};

export const deserializeArray = (str: string | null | undefined): string[] => {
  if (!str || typeof str !== 'string') return [];
  try {
    const parsed = JSON.parse(str);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const serializeCandidate = (candidate: any) => ({
  ...candidate,
  skills: deserializeArray(candidate.skills),
  tags: deserializeArray(candidate.tags),
});

export const serializeJob = (job: any) => ({
  ...job,
  requirements: deserializeArray(job.requirements),
  requiredSkills: deserializeArray(job.requiredSkills),
});

export const serializeMatch = (match: any) => ({
  ...match,
  candidate: match.candidate ? serializeCandidate(match.candidate) : undefined,
  job: match.job ? serializeJob(match.job) : undefined,
});
