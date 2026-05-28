export type EducationLevel = 'HIGH_SCHOOL' | 'ASSOCIATE' | 'BACHELOR' | 'MASTER' | 'PHD';

export interface Candidate {
  id: string;
  education: EducationLevel | null;
  workYears: number | null;
  skills: string[];
  tags: string[];
}

export interface Job {
  id: string;
  title: string;
  department: string;
  description: string;
  minEducation: EducationLevel | null;
  minWorkYears: number | null;
  requiredSkills: string[];
}

export interface MatchResult {
  candidateId: string;
  jobId: string;
  score: number;
  breakdown: MatchBreakdown;
}

export interface MatchBreakdown {
  skillsScore: number;
  educationScore: number;
  experienceScore: number;
  tagScore: number;
  details: string[];
}

const EDUCATION_LEVELS: Record<EducationLevel, number> = {
  HIGH_SCHOOL: 1,
  ASSOCIATE: 2,
  BACHELOR: 3,
  MASTER: 4,
  PHD: 5,
};

export class JobMatcher {
  match(candidate: Candidate, job: Job): MatchResult {
    const breakdown = this.calculateBreakdown(candidate, job);
    const totalScore =
      breakdown.skillsScore * 0.4 +
      breakdown.educationScore * 0.25 +
      breakdown.experienceScore * 0.25 +
      breakdown.tagScore * 0.1;

    return {
      candidateId: candidate.id,
      jobId: job.id,
      score: Math.round(totalScore * 100) / 100,
      breakdown,
    };
  }

  matchAll(candidates: Candidate[], jobs: Job[]): MatchResult[] {
    const results: MatchResult[] = [];
    for (const candidate of candidates) {
      for (const job of jobs) {
        results.push(this.match(candidate, job));
      }
    }
    return results.sort((a, b) => b.score - a.score);
  }

  private calculateBreakdown(candidate: Candidate, job: Job): MatchBreakdown {
    const details: string[] = [];

    const skillsScore = this.calculateSkillsScore(candidate.skills, job.requiredSkills, details);
    const educationScore = this.calculateEducationScore(candidate.education, job.minEducation, details);
    const experienceScore = this.calculateExperienceScore(candidate.workYears, job.minWorkYears, details);
    const tagScore = this.calculateTagScore(candidate.tags, job, details);

    return { skillsScore, educationScore, experienceScore, tagScore, details };
  }

  private calculateSkillsScore(
    candidateSkills: string[],
    requiredSkills: string[],
    details: string[]
  ): number {
    if (requiredSkills.length === 0) return 1.0;

    const candidateLower = candidateSkills.map(s => s.toLowerCase());
    const matched: string[] = [];
    const missing: string[] = [];

    for (const skill of requiredSkills) {
      const found = candidateLower.some(cs => cs.includes(skill.toLowerCase()));
      if (found) {
        matched.push(skill);
      } else {
        missing.push(skill);
      }
    }

    const score = matched.length / requiredSkills.length;

    if (matched.length > 0) {
      details.push(`技能匹配: ${matched.join(', ')}`);
    }
    if (missing.length > 0) {
      details.push(`技能缺失: ${missing.join(', ')}`);
    }

    return score;
  }

  private calculateEducationScore(
    candidateEdu: EducationLevel | null,
    requiredEdu: EducationLevel | null,
    details: string[]
  ): number {
    if (!requiredEdu) return 1.0;
    if (!candidateEdu) return 0.0;

    const candidateLevel = EDUCATION_LEVELS[candidateEdu];
    const requiredLevel = EDUCATION_LEVELS[requiredEdu];

    if (candidateLevel >= requiredLevel) {
      const bonus = Math.min(0.2, (candidateLevel - requiredLevel) * 0.1);
      details.push(`学历满足: ${candidateEdu} (要求: ${requiredEdu})`);
      return 1.0 + bonus;
    }

    const diff = requiredLevel - candidateLevel;
    const score = Math.max(0, 1.0 - diff * 0.3);
    details.push(`学历差距: ${candidateEdu} < ${requiredEdu}`);
    return score;
  }

  private calculateExperienceScore(
    candidateYears: number | null,
    requiredYears: number | null,
    details: string[]
  ): number {
    if (!requiredYears) return 1.0;
    if (candidateYears === null) return 0.3;

    if (candidateYears >= requiredYears) {
      const extra = candidateYears - requiredYears;
      const bonus = Math.min(0.2, extra * 0.05);
      details.push(`工作年限满足: ${candidateYears}年 (要求: ${requiredYears}年)`);
      return 1.0 + bonus;
    }

    const diff = requiredYears - candidateYears;
    const score = Math.max(0.2, 1.0 - diff * 0.15);
    details.push(`工作年限不足: ${candidateYears}年 < ${requiredYears}年`);
    return score;
  }

  private calculateTagScore(
    candidateTags: string[],
    job: Job,
    details: string[]
  ): number {
    if (candidateTags.length === 0) return 0.5;

    const jobText = `${job.title} ${job.department} ${job.description}`.toLowerCase();
    let matched = 0;

    for (const tag of candidateTags) {
      const tagLower = tag.toLowerCase().replace(/^城市:/, '');
      if (jobText.includes(tagLower)) {
        matched++;
        if (matched <= 3) {
          details.push(`标签匹配: ${tag}`);
        }
      }
    }

    const score = candidateTags.length > 0 ? Math.min(1, matched / candidateTags.length + 0.3) : 0.5;
    return Math.min(1, score);
  }

  getRecommendationExplanation(breakdown: MatchBreakdown): string {
    return breakdown.details.join('; ');
  }
}

export const jobMatcher = new JobMatcher();
