import { Router } from 'express';
import { prisma } from '../index';
import { authenticate, AuthRequest, authorize } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { jobMatcher } from '../modules/matcher/jobMatcher';
import { serializeCandidate, serializeJob } from '../utils/serialize';

type MatchStatus = 'PENDING' | 'REVIEWING' | 'INTERVIEW' | 'OFFER' | 'HIRED' | 'REJECTED';

const router = Router();

router.post('/run', authenticate, authorize('ADMIN', 'HR', 'RECRUITER'), async (req: AuthRequest, res, next) => {
  try {
    const { candidateIds, jobIds } = req.body;

    const candidatesRaw = candidateIds
      ? await prisma.candidate.findMany({ where: { id: { in: candidateIds } } })
      : await prisma.candidate.findMany();

    const jobsRaw = jobIds
      ? await prisma.job.findMany({ where: { id: { in: jobIds } } })
      : await prisma.job.findMany({ where: { status: 'OPEN' } });

    if (candidatesRaw.length === 0) return next(new AppError('没有候选人', 400));
    if (jobsRaw.length === 0) return next(new AppError('没有开放的岗位', 400));

    const candidates = candidatesRaw.map(serializeCandidate);
    const jobs = jobsRaw.map(serializeJob);

    const matches = jobMatcher.matchAll(candidates as any, jobs as any);

    const results = [];
    for (const match of matches) {
      if (match.score > 30) {
        const record = await prisma.match.upsert({
          where: {
            candidateId_jobId: {
              candidateId: match.candidateId,
              jobId: match.jobId,
            },
          },
          update: { score: match.score },
          create: {
            candidate: { connect: { id: match.candidateId } },
            job: { connect: { id: match.jobId } },
            score: match.score,
          },
          include: { candidate: true, job: true },
        });
        results.push({
          ...record,
          candidate: serializeCandidate(record.candidate),
          job: serializeJob(record.job),
          breakdown: match.breakdown,
        });
      }
    }

    results.sort((a, b) => b.score - a.score);

    res.json({ success: true, matches: results, totalGenerated: results.length });
  } catch (err) {
    next(err);
  }
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { jobId, candidateId, status, minScore } = req.query;
    const where: any = {};
    if (jobId) where.jobId = jobId as string;
    if (candidateId) where.candidateId = candidateId as string;
    if (status) where.status = status as string;
    if (minScore) where.score = { gte: parseFloat(minScore as string) };

    const matches = await prisma.match.findMany({
      where,
      orderBy: { score: 'desc' },
      include: {
        candidate: { include: { experiences: true } },
        job: true,
      },
      take: 200,
    });

    const serialized = matches.map(m => ({
      ...m,
      candidate: serializeCandidate(m.candidate),
      job: serializeJob(m.job),
    }));

    res.json({ success: true, matches: serialized });
  } catch (err) {
    next(err);
  }
});

router.get('/funnel', authenticate, async (_req, res, next) => {
  try {
    const statuses: MatchStatus[] = ['PENDING', 'REVIEWING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED'];

    const funnelData = await Promise.all(
      statuses.map(async status => {
        const count = await prisma.match.count({ where: { status } });
        return { status, count };
      })
    );

    res.json({ success: true, funnel: funnelData });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authenticate, authorize('ADMIN', 'HR', 'RECRUITER'), async (req: AuthRequest, res, next) => {
  try {
    const { status } = req.body;
    const match = await prisma.match.update({
      where: { id: req.params.id },
      data: {
        status,
        reviewedBy: { connect: { id: req.user!.id } },
      },
      include: { candidate: true, job: true },
    });
    res.json({
      success: true,
      match: {
        ...match,
        candidate: serializeCandidate(match.candidate),
        job: serializeJob(match.job),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, authorize('ADMIN', 'HR'), async (req, res, next) => {
  try {
    await prisma.match.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
