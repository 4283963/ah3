import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../index';
import { authenticate, AuthRequest, authorize } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { serializeArray, serializeJob } from '../utils/serialize';

const router = Router();

type EducationLevel = 'HIGH_SCHOOL' | 'ASSOCIATE' | 'BACHELOR' | 'MASTER' | 'PHD';
type JobStatus = 'OPEN' | 'CLOSED' | 'DRAFT';

const createJobSchema = z.object({
  title: z.string().min(1, '职位名称不能为空'),
  department: z.string().optional(),
  description: z.string().optional(),
  requirements: z.array(z.string()).default([]),
  minEducation: z.enum(['HIGH_SCHOOL', 'ASSOCIATE', 'BACHELOR', 'MASTER', 'PHD']).optional(),
  minWorkYears: z.number().optional(),
  requiredSkills: z.array(z.string()).default([]),
  status: z.enum(['OPEN', 'CLOSED', 'DRAFT']).default('OPEN'),
});

router.post('/', authenticate, authorize('ADMIN', 'HR'), async (req: AuthRequest, res, next) => {
  try {
    const data = createJobSchema.parse(req.body);
    const job = await prisma.job.create({
      data: {
        title: data.title,
        department: data.department || '',
        description: data.description || '',
        requirements: serializeArray(data.requirements),
        minEducation: data.minEducation,
        minWorkYears: data.minWorkYears,
        requiredSkills: serializeArray(data.requiredSkills),
        status: data.status,
        createdBy: { connect: { id: req.user!.id } },
      },
    });
    res.status(201).json({ success: true, job: serializeJob(job) });
  } catch (err) {
    next(err);
  }
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status } = req.query;
    const where: any = {};
    if (status) where.status = status as string;

    const jobs = await prisma.job.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { matches: true } } },
    });
    res.json({ success: true, jobs: jobs.map(serializeJob) });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const job = await prisma.job.findUnique({
      where: { id: req.params.id },
      include: { matches: { include: { candidate: true } } },
    });
    if (!job) return next(new AppError('岗位不存在', 404));

    const serializedJob = serializeJob(job);
    if (serializedJob.matches) {
      serializedJob.matches = serializedJob.matches.map((m: any) => ({
        ...m,
        candidate: m.candidate ? JSON.parse(m.candidate.skills || '[]') && {
          ...m.candidate,
          skills: JSON.parse(m.candidate.skills || '[]'),
          tags: JSON.parse(m.candidate.tags || '[]'),
        } : m.candidate,
      }));
    }

    res.json({ success: true, job: serializedJob });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticate, authorize('ADMIN', 'HR'), async (req, res, next) => {
  try {
    const { title, department, description, requirements, minEducation, minWorkYears, requiredSkills, status } = req.body;

    const updateData: any = { title, department, description, minEducation, minWorkYears, status };
    if (Array.isArray(requirements)) updateData.requirements = serializeArray(requirements);
    if (Array.isArray(requiredSkills)) updateData.requiredSkills = serializeArray(requiredSkills);

    const job = await prisma.job.update({
      where: { id: req.params.id },
      data: updateData,
    });
    res.json({ success: true, job: serializeJob(job) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, authorize('ADMIN'), async (req, res, next) => {
  try {
    await prisma.job.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
