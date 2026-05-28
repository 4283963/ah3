export interface NoShowPrediction {
  score: number;
  level: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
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

export interface NoShowFactor {
  key: string;
  name: string;
  impact: 'positive' | 'negative';
  description: string;
  weight: number;
}

interface ExperienceInfo {
  startDate?: Date | null;
  endDate?: Date | null;
  company?: string;
}

interface PredictInput {
  experiences: ExperienceInfo[];
  commuteDistanceKm?: number;
  workYears?: number | null;
}

export class NoShowPredictor {
  predict(input: PredictInput): NoShowPrediction {
    const { experiences, commuteDistanceKm = 0, workYears } = input;

    const { jobHopScore, averageTenureMonths, jobChangeFrequency } = this.calculateJobHopScore(
      experiences,
      workYears || 0
    );

    const { commuteScore } = this.calculateCommuteScore(commuteDistanceKm);

    const totalScore = this.calculateTotalScore(jobHopScore, commuteScore);

    const level = this.getLevel(totalScore);

    const factors = this.generateFactors(
      jobHopScore,
      commuteScore,
      averageTenureMonths,
      commuteDistanceKm,
      experiences.length
    );

    return {
      score: Math.round(totalScore),
      level,
      label: this.getLevelLabel(level),
      color: this.getLevelColor(level),
      factors,
      details: {
        jobChangeFrequency,
        averageTenureMonths,
        commuteDistanceKm,
        commuteScore,
        jobHopScore,
      },
    };
  }

  private calculateJobHopScore(
    experiences: ExperienceInfo[],
    totalWorkYears: number
  ): { jobHopScore: number; averageTenureMonths: number; jobChangeFrequency: number } {
    if (!experiences || experiences.length <= 1) {
      return { jobHopScore: 0, averageTenureMonths: totalWorkYears * 12, jobChangeFrequency: 0 };
    }

    const validExperiences = experiences.filter(exp => exp.startDate || exp.endDate);

    if (validExperiences.length <= 1) {
      return { jobHopScore: 0, averageTenureMonths: totalWorkYears * 12, jobChangeFrequency: 0 };
    }

    const tenures: number[] = [];
    let totalDuration = 0;

    for (const exp of validExperiences) {
      const start = exp.startDate ? new Date(exp.startDate) : null;
      const end = exp.endDate ? new Date(exp.endDate) : new Date();

      if (start && end && end >= start) {
        const tenureMonths = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 30);
        tenures.push(tenureMonths);
        totalDuration += tenureMonths;
      }
    }

    if (tenures.length === 0) {
      return { jobHopScore: 0, averageTenureMonths: totalWorkYears * 12, jobChangeFrequency: 0 };
    }

    const averageTenureMonths = totalDuration / tenures.length;
    const jobChangeFrequency = tenures.length / Math.max(totalWorkYears, 0.5);

    let jobHopScore = 0;

    if (averageTenureMonths < 6) {
      jobHopScore += 35;
    } else if (averageTenureMonths < 12) {
      jobHopScore += 25;
    } else if (averageTenureMonths < 24) {
      jobHopScore += 15;
    } else if (averageTenureMonths < 36) {
      jobHopScore += 5;
    }

    if (jobChangeFrequency > 2) {
      jobHopScore += 20;
    } else if (jobChangeFrequency > 1.5) {
      jobHopScore += 15;
    } else if (jobChangeFrequency > 1) {
      jobHopScore += 10;
    }

    if (tenures.filter(t => t < 6).length >= 2) {
      jobHopScore += 15;
    }

    const shortTenureRatio = tenures.filter(t => t < 12).length / tenures.length;
    if (shortTenureRatio > 0.5) {
      jobHopScore += 10;
    }

    return {
      jobHopScore: Math.min(jobHopScore, 60),
      averageTenureMonths,
      jobChangeFrequency,
    };
  }

  private calculateCommuteScore(distanceKm: number): { commuteScore: number } {
    let commuteScore = 0;

    if (distanceKm <= 0) {
      return { commuteScore: 0 };
    }

    if (distanceKm > 50) {
      commuteScore += 40;
    } else if (distanceKm > 35) {
      commuteScore += 30;
    } else if (distanceKm > 25) {
      commuteScore += 22;
    } else if (distanceKm > 15) {
      commuteScore += 15;
    } else if (distanceKm > 8) {
      commuteScore += 8;
    } else if (distanceKm > 3) {
      commuteScore += 3;
    }

    return { commuteScore: Math.min(commuteScore, 40) };
  }

  private calculateTotalScore(jobHopScore: number, commuteScore: number): number {
    const jobHopWeight = 0.6;
    const commuteWeight = 0.4;

    const total = jobHopScore * jobHopWeight + commuteScore * commuteWeight;

    return Math.min(Math.max(total, 0), 100);
  }

  private getLevel(score: number): NoShowPrediction['level'] {
    if (score >= 70) return 'VERY_HIGH';
    if (score >= 50) return 'HIGH';
    if (score >= 30) return 'MEDIUM';
    return 'LOW';
  }

  private getLevelLabel(level: NoShowPrediction['level']): string {
    const labels = {
      LOW: '低风险',
      MEDIUM: '中风险',
      HIGH: '高风险',
      VERY_HIGH: '极高风险',
    };
    return labels[level];
  }

  private getLevelColor(level: NoShowPrediction['level']): string {
    const colors = {
      LOW: '#52c41a',
      MEDIUM: '#faad14',
      HIGH: '#fa8c16',
      VERY_HIGH: '#f5222d',
    };
    return colors[level];
  }

  private generateFactors(
    jobHopScore: number,
    commuteScore: number,
    averageTenureMonths: number,
    commuteDistanceKm: number,
    experienceCount: number
  ): NoShowFactor[] {
    const factors: NoShowFactor[] = [];

    if (jobHopScore > 0) {
      if (averageTenureMonths < 12) {
        factors.push({
          key: 'short_tenure',
          name: '频繁跳槽',
          impact: 'negative',
          description: `平均在职时长仅 ${averageTenureMonths.toFixed(1)} 个月，低于行业常规的 12 个月`,
          weight: jobHopScore,
        });
      }

      if (experienceCount >= 4) {
        factors.push({
          key: 'many_jobs',
          name: '工作经历过多',
          impact: 'negative',
          description: `过去有 ${experienceCount} 段工作经历，稳定性存疑`,
          weight: Math.min(jobHopScore * 0.4, 15),
        });
      }
    } else {
      if (averageTenureMonths >= 24) {
        factors.push({
          key: 'stable',
          name: '职业稳定',
          impact: 'positive',
          description: `平均在职时长 ${averageTenureMonths.toFixed(1)} 个月，职业稳定性良好`,
          weight: 20,
        });
      }
    }

    if (commuteDistanceKm > 15) {
      factors.push({
        key: 'long_commute',
        name: '通勤距离较远',
        impact: 'negative',
        description: `预计通勤距离 ${commuteDistanceKm} 公里，可能受天气/交通影响`,
        weight: commuteScore,
      });
    } else if (commuteDistanceKm > 0 && commuteDistanceKm <= 5) {
      factors.push({
        key: 'short_commute',
        name: '通勤便利',
        impact: 'positive',
        description: `通勤距离仅 ${commuteDistanceKm} 公里，地理稳定性高`,
        weight: 15,
      });
    }

    return factors;
  }
}

export const noShowPredictor = new NoShowPredictor();
