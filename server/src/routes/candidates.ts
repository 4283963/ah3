import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { prisma } from '../index';
import { authenticate, AuthRequest, authorize } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { resumeParser } from '../modules/parser/resumeParser';
import { dataExtractor } from '../modules/extractor/dataExtractor';
import { noShowPredictor, NoShowPrediction } from '../modules/predictor/noShowPredictor';
import { serializeArray, serializeCandidate } from '../utils/serialize';

const router = Router();

const uploadDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.bmp', '.tiff'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('不支持的文件格式'));
    }
  },
});

const addNoShowPrediction = (candidate: any): any => {
  const serialized = serializeCandidate(candidate);
  const prediction: NoShowPrediction = noShowPredictor.predict({
    experiences: serialized.experiences || [],
    commuteDistanceKm: serialized.commuteDistanceKm || 0,
    workYears: serialized.workYears,
  });
  return { ...serialized, noShowPrediction: prediction };
};

const updateCommuteSchema = z.object({
  commuteDistanceKm: z.number().min(0, '通勤距离不能为负数'),
});

router.post(
  '/upload',
  authenticate,
  authorize('ADMIN', 'HR', 'RECRUITER'),
  upload.single('resume'),
  async (req: AuthRequest, res, next) => {
    try {
      if (!req.file) {
        return next(new AppError('请上传简历文件', 400));
      }

      const fileBuffer = fs.readFileSync(req.file.path);
      const parsed = await resumeParser.parse(fileBuffer, req.file.originalname);
      const extracted = dataExtractor.extract(parsed.text);

      const candidate = await prisma.candidate.create({
        data: {
          name: extracted.name,
          email: extracted.email,
          phone: extracted.phone,
          education: extracted.education,
          workYears: extracted.workYears,
          skills: serializeArray(extracted.skills),
          tags: serializeArray(extracted.tags),
          rawText: parsed.text,
          sourceFile: req.file.filename,
          sourceType: parsed.sourceType,
          createdBy: { connect: { id: req.user!.id } },
          experiences: {
            create: extracted.experiences.map(exp => ({
              company: exp.company,
              position: exp.position,
              startDate: exp.startDate,
              endDate: exp.endDate,
              description: exp.description,
            })),
          },
        },
        include: { experiences: true },
      });

      res.status(201).json({ success: true, candidate: addNoShowPrediction(candidate) });
    } catch (err) {
      next(err);
    }
  }
);

interface BatchUploadResult {
  fileName: string;
  success: boolean;
  candidate?: any;
  error?: string;
}

router.post(
  '/batch-upload',
  authenticate,
  authorize('ADMIN', 'HR', 'RECRUITER'),
  upload.array('resumes', 50),
  async (req: AuthRequest, res, next) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return next(new AppError('请上传简历文件', 400));
      }

      const results: BatchUploadResult[] = [];

      for (const file of files) {
        try {
          const fileBuffer = fs.readFileSync(file.path);
          const parsed = await resumeParser.parse(fileBuffer, file.originalname);
          const extracted = dataExtractor.extract(parsed.text);

          const candidate = await prisma.candidate.create({
            data: {
              name: extracted.name,
              email: extracted.email,
              phone: extracted.phone,
              education: extracted.education,
              workYears: extracted.workYears,
              skills: serializeArray(extracted.skills),
              tags: serializeArray(extracted.tags),
              rawText: parsed.text,
              sourceFile: file.filename,
              sourceType: parsed.sourceType,
              createdBy: { connect: { id: req.user!.id } },
              experiences: {
                create: extracted.experiences.map(exp => ({
                  company: exp.company,
                  position: exp.position,
                  startDate: exp.startDate,
                  endDate: exp.endDate,
                  description: exp.description,
                })),
              },
            },
            include: { experiences: true },
          });

          results.push({
            fileName: file.originalname,
            success: true,
            candidate: addNoShowPrediction(candidate),
          });
        } catch (err: any) {
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
          results.push({
            fileName: file.originalname,
            success: false,
            error: err.message || err.error || '未知错误',
          });
        }
      }

      const successCount = results.filter(r => r.success).length;
      const failCount = results.filter(r => !r.success).length;

      res.json({
        success: true,
        message: `批量上传完成：成功 ${successCount} 个，失败 ${failCount} 个`,
        total: files.length,
        successCount,
        failCount,
        results,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/parse-only',
  authenticate,
  upload.single('resume'),
  async (req: AuthRequest, res, next) => {
    try {
      if (!req.file) {
        return next(new AppError('请上传简历文件', 400));
      }

      const fileBuffer = fs.readFileSync(req.file.path);
      const parsed = await resumeParser.parse(fileBuffer, req.file.originalname);
      const extracted = dataExtractor.extract(parsed.text);

      fs.unlinkSync(req.file.path);

      res.json({ success: true, data: extracted, rawText: parsed.text });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const {
      page = '1',
      pageSize = '20',
      search,
      education,
      minWorkYears,
      tag,
      skill,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      noShowRisk,
    } = req.query;

    const pageNum = parseInt(page as string);
    const pageSizeNum = parseInt(pageSize as string);

    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search as string } },
        { email: { contains: search as string } },
        { rawText: { contains: search as string } },
      ];
    }
    if (education) {
      where.education = education as string;
    }
    if (minWorkYears) {
      where.workYears = { gte: parseInt(minWorkYears as string) };
    }
    if (tag) {
      where.tags = { contains: `"${tag}"` };
    }
    if (skill) {
      where.skills = { contains: `"${skill}"` };
    }

    const [candidates, total] = await Promise.all([
      prisma.candidate.findMany({
        where,
        skip: (pageNum - 1) * pageSizeNum,
        take: pageSizeNum,
        orderBy: { [sortBy as string]: sortOrder },
        include: { experiences: true },
      }),
      prisma.candidate.count({ where }),
    ]);

    let enrichedCandidates = candidates.map(addNoShowPrediction);

    if (noShowRisk && noShowRisk !== 'ALL') {
      const riskFilter = noShowRisk as string;
      if (riskFilter === 'HIGH_PLUS') {
        enrichedCandidates = enrichedCandidates.filter(c =>
          c.noShowPrediction.level === 'HIGH' || c.noShowPrediction.level === 'VERY_HIGH'
        );
      } else {
        enrichedCandidates = enrichedCandidates.filter(c =>
          c.noShowPrediction.level === riskFilter
        );
      }
    }

    res.json({
      success: true,
      candidates: enrichedCandidates,
      pagination: { page: pageNum, pageSize: pageSizeNum, total, totalPages: Math.ceil(total / pageSizeNum) },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/stats', authenticate, async (_req: AuthRequest, res, next) => {
  try {
    const total = await prisma.candidate.count();

    const educationLevels = ['HIGH_SCHOOL', 'ASSOCIATE', 'BACHELOR', 'MASTER', 'PHD', null];
    const educationStats = await Promise.all(
      educationLevels.map(async level => {
        const count = level
          ? await prisma.candidate.count({ where: { education: level } })
          : await prisma.candidate.count({ where: { education: null } });
        return { level, count };
      })
    );

    const workYearBuckets = [
      { label: '应届生', min: 0, max: 1 },
      { label: '1-3年', min: 1, max: 3 },
      { label: '3-5年', min: 3, max: 5 },
      { label: '5-10年', min: 5, max: 10 },
      { label: '10年以上', min: 10, max: 999 },
    ];

    const workYearStats = await Promise.all(
      workYearBuckets.map(async bucket => {
        const count = await prisma.candidate.count({
          where: { workYears: { gte: bucket.min, lt: bucket.max } },
        });
        return { label: bucket.label, count };
      })
    );

    const tagStatsRaw = await prisma.candidate.findMany({
      select: { tags: true },
    });

    const tagCounts: Record<string, number> = {};
    for (const c of tagStatsRaw) {
      const tags = JSON.parse(c.tags || '[]');
      for (const tag of tags) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }
    }

    const topTags = Object.entries(tagCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([tag, count]) => ({ tag, count }));

    const allCandidates = await prisma.candidate.findMany({ include: { experiences: true } });
    const noShowStats = {
      LOW: 0,
      MEDIUM: 0,
      HIGH: 0,
      VERY_HIGH: 0,
    };
    for (const c of allCandidates) {
      const pred = noShowPredictor.predict({
        experiences: c.experiences,
        commuteDistanceKm: c.commuteDistanceKm || 0,
        workYears: c.workYears,
      });
      noShowStats[pred.level]++;
    }

    res.json({
      success: true,
      stats: {
        total,
        education: educationStats,
        workYears: workYearStats,
        topTags,
        noShowRisk: noShowStats,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const candidate = await prisma.candidate.findUnique({
      where: { id: req.params.id },
      include: { experiences: true, matches: { include: { job: true } } },
    });

    if (!candidate) {
      return next(new AppError('候选人不存在', 404));
    }

    res.json({ success: true, candidate: addNoShowPrediction(candidate) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/commute', authenticate, authorize('ADMIN', 'HR', 'RECRUITER'), async (req, res, next) => {
  try {
    const { commuteDistanceKm } = updateCommuteSchema.parse(req.body);

    const candidate = await prisma.candidate.update({
      where: { id: req.params.id },
      data: { commuteDistanceKm },
      include: { experiences: true },
    });

    res.json({ success: true, candidate: addNoShowPrediction(candidate) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/predict', authenticate, authorize('ADMIN', 'HR', 'RECRUITER'), async (req, res, next) => {
  try {
    const { commuteDistanceKm } = req.body;

    const candidate = await prisma.candidate.findUnique({
      where: { id: req.params.id },
      include: { experiences: true },
    });

    if (!candidate) {
      return next(new AppError('候选人不存在', 404));
    }

    const serialized = serializeCandidate(candidate);
    const prediction = noShowPredictor.predict({
      experiences: serialized.experiences || [],
      commuteDistanceKm: commuteDistanceKm ?? serialized.commuteDistanceKm ?? 0,
      workYears: serialized.workYears,
    });

    res.json({ success: true, prediction });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticate, authorize('ADMIN', 'HR', 'RECRUITER'), async (req, res, next) => {
  try {
    const { name, email, phone, education, workYears, skills, tags, commuteDistanceKm } = req.body;

    const updateData: any = { name, email, phone, education, workYears };
    if (Array.isArray(skills)) updateData.skills = serializeArray(skills);
    if (Array.isArray(tags)) updateData.tags = serializeArray(tags);
    if (typeof commuteDistanceKm === 'number') updateData.commuteDistanceKm = commuteDistanceKm;

    const candidate = await prisma.candidate.update({
      where: { id: req.params.id },
      data: updateData,
      include: { experiences: true },
    });

    res.json({ success: true, candidate: addNoShowPrediction(candidate) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, authorize('ADMIN', 'HR'), async (req, res, next) => {
  try {
    await prisma.candidate.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
