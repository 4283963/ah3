export type EducationLevel = 'HIGH_SCHOOL' | 'ASSOCIATE' | 'BACHELOR' | 'MASTER' | 'PHD';

export const EDUCATION_LEVELS: Record<EducationLevel, EducationLevel> = {
  HIGH_SCHOOL: 'HIGH_SCHOOL',
  ASSOCIATE: 'ASSOCIATE',
  BACHELOR: 'BACHELOR',
  MASTER: 'MASTER',
  PHD: 'PHD',
};

export interface ExtractedData {
  name: string;
  email: string | null;
  phone: string | null;
  education: EducationLevel | null;
  workYears: number | null;
  skills: string[];
  tags: string[];
  experiences: ExtractedExperience[];
}

export interface ExtractedExperience {
  company: string;
  position: string;
  startDate: Date | null;
  endDate: Date | null;
  description: string | null;
}

const EDUCATION_KEYWORDS: Record<EducationLevel, string[]> = {
  HIGH_SCHOOL: ['高中', '中专', '职高', 'high school', 'secondary'],
  ASSOCIATE: ['大专', '专科', 'associate', 'college diploma'],
  BACHELOR: ['本科', '学士', 'bachelor', "bachelor's", '本科毕业'],
  MASTER: ['硕士', '研究生', 'master', "master's", 'mba', 'master of'],
  PHD: ['博士', 'phd', 'ph.d', 'doctor', 'doctorate'],
};

const SKILL_KEYWORDS = [
  'JavaScript', 'TypeScript', 'React', 'Vue', 'Angular', 'Node.js', 'Python',
  'Java', 'Go', 'Rust', 'C++', 'C#', 'PHP', 'Ruby', 'Swift', 'Kotlin',
  'MySQL', 'PostgreSQL', 'MongoDB', 'Redis', 'Oracle', 'SQL Server',
  'Docker', 'Kubernetes', 'AWS', 'Azure', 'GCP', 'Linux', 'Git',
  '机器学习', '深度学习', 'TensorFlow', 'PyTorch', 'NLP', '计算机视觉',
  '产品设计', 'UI', 'UX', 'Figma', 'Sketch', 'Photoshop',
  '项目管理', 'PMP', '敏捷开发', 'Scrum', 'OKR',
  '英语', '日语', '韩语', '法语', '德语', '西班牙语',
  '数据分析', 'Excel', 'Power BI', 'Tableau', 'SQL',
  '市场营销', 'SEO', 'SEM', '内容运营', '用户增长',
];

export class DataExtractor {
  extract(rawText: string): ExtractedData {
    const text = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    return {
      name: this.extractName(text) || '未知候选人',
      email: this.extractEmail(text),
      phone: this.extractPhone(text),
      education: this.extractEducation(text),
      workYears: this.extractWorkYears(text),
      skills: this.extractSkills(text),
      tags: this.extractTags(text),
      experiences: this.extractExperiences(text),
    };
  }

  private extractName(text: string): string | null {
    const patterns = [
      /(?:姓\s*名|名\s*字|Name)\s*[:：]\s*([^\n\r]+)/i,
      /^([\u4e00-\u9fa5]{2,4})\s*$/m,
      /^([A-Z][a-z]+(?:\s[A-Z][a-z]+){0,2})\s*$/m,
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }

    const firstLine = text.split('\n')[0]?.trim();
    if (firstLine && firstLine.length <= 20) {
      return firstLine;
    }

    return null;
  }

  private extractEmail(text: string): string | null {
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
    const match = text.match(emailRegex);
    return match ? match[0] : null;
  }

  private extractPhone(text: string): string | null {
    const patterns = [
      /(?:\+?86[-\s]?)?1[3-9]\d{9}/,
      /\d{3}[-\s]?\d{4}[-\s]?\d{4}/,
      /\(\d{3}\)\s?\d{3}[-\s]?\d{4}/,
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        return match[0].replace(/[-\s]/g, '');
      }
    }
    return null;
  }

  private extractEducation(text: string): EducationLevel | null {
    const lowerText = text.toLowerCase();
    let highestLevel: EducationLevel | null = null;
    const levelOrder: EducationLevel[] = ['HIGH_SCHOOL', 'ASSOCIATE', 'BACHELOR', 'MASTER', 'PHD'];

    for (const level of levelOrder) {
      const keywords = EDUCATION_KEYWORDS[level];
      for (const keyword of keywords) {
        if (lowerText.includes(keyword.toLowerCase())) {
          highestLevel = level;
          break;
        }
      }
    }

    return highestLevel;
  }

  private extractWorkYears(text: string): number | null {
    const patterns = [
      /(?:工作|从业|任职)\s*(?:经验|年限|时间)\s*[:：]?\s*(\d+)\s*年/,
      /(\d+)\s*\+?\s*年\s*(?:工作|行业|经验)/,
      /(\d{4})\s*[-~至到]\s*(\d{4}|至今|现在|present|now)/i,
    ];

    let totalYears = 0;
    let found = false;

    for (const pattern of patterns) {
      const matches = [...text.matchAll(new RegExp(pattern.source, pattern.flags))];
      for (const match of matches) {
        if (match[1] && match[2] && /^\d{4}$/.test(match[1])) {
          const startYear = parseInt(match[1]);
          const endMatch = match[2].toLowerCase();
          const endYear = endMatch === '至今' || endMatch === '现在' || endMatch === 'present' || endMatch === 'now'
            ? new Date().getFullYear()
            : parseInt(endMatch);
          totalYears += Math.max(0, endYear - startYear);
          found = true;
        } else if (match[1] && !/^\d{4}$/.test(match[1])) {
          totalYears += parseInt(match[1]);
          found = true;
        }
      }
    }

    return found ? totalYears : null;
  }

  private extractSkills(text: string): string[] {
    const foundSkills: Set<string> = new Set();
    const lowerText = text.toLowerCase();

    for (const skill of SKILL_KEYWORDS) {
      if (lowerText.includes(skill.toLowerCase())) {
        foundSkills.add(skill);
      }
    }

    const skillSectionPattern = /(?:专业技能|技能|Skill|技术栈|擅长|掌握)\s*[:：]?\s*([^\n]+(?:\n[^\n]{0,100}){0,3})/i;
    const skillMatch = text.match(skillSectionPattern);
    if (skillMatch) {
      const section = skillMatch[1];
      const items = section.split(/[,，、;；\s\/|]+/).filter(s => s.trim().length > 1);
      for (const item of items) {
        if (item.trim().length <= 30) {
          foundSkills.add(item.trim());
        }
      }
    }

    return Array.from(foundSkills);
  }

  private extractTags(text: string): string[] {
    const tags: Set<string> = new Set();
    const lowerText = text.toLowerCase();

    const titlePatterns = [
      { pattern: /前端|front.?end/i, tag: '前端开发' },
      { pattern: /后端|back.?end|服务端/i, tag: '后端开发' },
      { pattern: /全栈|full.?stack/i, tag: '全栈开发' },
      { pattern: /算法|algorithm|机器学习|machine.?learning/i, tag: '算法/AI' },
      { pattern: /数据|data.?analyst|data.?scientist/i, tag: '数据分析' },
      { pattern: /产品经理|product.?manager|pm/i, tag: '产品经理' },
      { pattern: /ui|ux|设计师|designer/i, tag: 'UI/UX设计' },
      { pattern: /测试|qa|quality.?assurance/i, tag: '测试工程师' },
      { pattern: /运维|devops|sre/i, tag: '运维/DevOps' },
      { pattern: /销售|sales/i, tag: '销售' },
      { pattern: /市场|marketing/i, tag: '市场营销' },
      { pattern: /人力|hr|human.?resource/i, tag: '人力资源' },
      { pattern: /财务|finance|会计/i, tag: '财务会计' },
      { pattern: /运营|operation/i, tag: '运营' },
    ];

    for (const { pattern, tag } of titlePatterns) {
      if (pattern.test(text)) {
        tags.add(tag);
      }
    }

    const cityPatterns = [
      /北京|beijing/i, /上海|shanghai/i, /广州|guangzhou/i, /深圳|shenzhen/i,
      /杭州|hangzhou/i, /成都|chengdu/i, /南京|nanjing/i, /武汉|wuhan/i,
      /西安|xian/i, /苏州|suzhou/i, /天津|tianjin/i, /重庆|chongqing/i,
    ];
    for (const pattern of cityPatterns) {
      const match = text.match(pattern);
      if (match) {
        tags.add(`城市:${match[0]}`);
        break;
      }
    }

    if (/海归|留学|overseas|abroad/i.test(text)) {
      tags.add('海归');
    }
    if (/985|211|双一流|top\s*university/i.test(text)) {
      tags.add('名校背景');
    }

    return Array.from(tags);
  }

  private extractExperiences(text: string): ExtractedExperience[] {
    const experiences: ExtractedExperience[] = [];

    const expSectionPattern = /(?:工作经历|工作经验|职业经历|Experience|Work Experience)\s*[:：]?\s*([\s\S]+?)(?=(?:教育|教育背景|项目经历|技能|自我评价|\Z))/i;
    const expMatch = text.match(expSectionPattern);

    if (!expMatch) return experiences;

    const expSection = expMatch[1];

    const blockPattern = /(\d{4}\s*[-~至到]\s*(?:\d{4}|至今|现在|present|now))[^\n]*\n([^\n]+)\n?([^\n]+)?/gi;
    let match;
    while ((match = blockPattern.exec(expSection)) !== null) {
      const [_, dateRange, line1, line2] = match;
      const dates = this.parseDateRange(dateRange);

      const companyPos = [line1, line2].filter(Boolean).join(' ');
      const company = this.extractCompany(companyPos);
      const position = this.extractPosition(companyPos);

      if (company || position) {
        experiences.push({
          company: company || '未知公司',
          position: position || '未知职位',
          startDate: dates.start,
          endDate: dates.end,
          description: null,
        });
      }
    }

    return experiences;
  }

  private parseDateRange(range: string): { start: Date | null; end: Date | null } {
    const pattern = /(\d{4})\s*[-~至到]\s*(\d{4}|至今|现在|present|now)/i;
    const match = range.match(pattern);
    if (!match) return { start: null, end: null };

    const start = new Date(parseInt(match[1]), 0, 1);
    const endMatch = match[2].toLowerCase();
    const end = endMatch === '至今' || endMatch === '现在' || endMatch === 'present' || endMatch === 'now'
      ? new Date()
      : new Date(parseInt(endMatch), 11, 31);

    return { start, end };
  }

  private extractCompany(text: string): string | null {
    const patterns = [
      /([\u4e00-\u9fa5A-Za-z\s&]+(?:有限公司|股份有限公司|公司|Corp|Corporation|Inc|Ltd|LLC|Group|科技|集团|实验室))/i,
      /在\s*([\u4e00-\u9fa5A-Za-z\s&]+?)\s*(?:担任|任职|任|工作|做)/,
      /(?:^|\n)\s*([\u4e00-\u9fa5A-Za-z\s&]{2,30}?)\s*[,，|｜\s]+/,
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }
    return null;
  }

  private extractPosition(text: string): string | null {
    const patterns = [
      /(?:担任|任职|任|职位)\s*[:：]?\s*([^\n，,|｜]+)/,
      /[,，|｜]\s*([\u4e00-\u9fa5A-Za-z\s]{2,30}(?:工程师|经理|主管|总监|分析师|设计师|专员|助理|顾问))/,
      /\b(Software Engineer|Engineer|Manager|Director|Analyst|Designer|Consultant|Developer|Architect)\b/i,
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }
    return null;
  }
}

export const dataExtractor = new DataExtractor();
