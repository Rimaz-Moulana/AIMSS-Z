import { Router } from 'express';
import fs from 'fs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { gradeExamAttempt, sanitizeExamForStudent } from '../lib/grading.js';
import { ALL_SUBJECTS, getSubjectsForStream, isSubjectAllowedForStream, normalizeSubject } from '../lib/streams.js';

const router = Router();
router.use(requireAuth);

router.get('/dashboard', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { batch: true },
    });

    const batchId = user?.batchId;
    const stream = user?.stream || user?.batch?.stream || null;
    const allowedSubjects = getSubjectsForStream(stream);
    const filterByStream = (items) =>
      user?.role === 'STUDENT' && stream
        ? items.filter((item) => isSubjectAllowedForStream(stream, item.subject))
        : items;

    const [allVideos, allMaterials, allExams, attempts, completedVideos] = await Promise.all([
      batchId ? prisma.videoLesson.findMany({ where: { batchId, isPublished: true }, select: { id: true, subject: true } }) : [],
      prisma.studyMaterial.findMany({
        where: { OR: [{ isPublic: true }, ...(batchId ? [{ batchId }] : [])] },
        select: { id: true, subject: true },
      }),
      batchId
        ? prisma.exam.findMany({
            where: { batchId, isPublished: true },
            orderBy: { opensAt: 'asc' },
          })
        : [],
      prisma.examAttempt.findMany({
        where: { userId: req.user.id },
        include: { exam: true },
        orderBy: { startedAt: 'desc' },
      }),
      prisma.videoProgress.count({ where: { userId: req.user.id, completed: true } }),
    ]);

    const videosList = filterByStream(allVideos);
    const materialsList = filterByStream(allMaterials);
    const exams = filterByStream(allExams);

    const releasedAttempts = attempts
      .filter((a) => a.exam.resultsReleased && a.status !== 'IN_PROGRESS')
      .map((a) => ({
        id: a.id,
        examId: a.examId,
        examTitle: a.exam.title,
        subject: a.exam.subject,
        score: a.score,
        maxScore: a.maxScore,
        correctCount: a.correctCount,
        wrongCount: a.wrongCount,
        submittedAt: a.submittedAt,
      }));

    res.json({
      student: {
        id: user.id,
        identifier: user.identifier,
        fullName: user.fullName,
        stream,
        allowedSubjects,
        batch: user.batch,
      },
      stats: {
        videosCount: videosList.length,
        completedVideos,
        materialsCount: materialsList.length,
        examsCount: exams.length,
        releasedResultsCount: releasedAttempts.length,
      },
      upcomingExams: exams.map(sanitizeExamForStudent),
      recentResults: releasedAttempts.slice(0, 5),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/videos', async (req, res, next) => {
  try {
    if (!req.user.batchId && req.user.role === 'STUDENT') {
      return res.json({ videos: [] });
    }
    const where =
      req.user.role === 'STUDENT'
        ? { batchId: req.user.batchId, isPublished: true }
        : { isPublished: true };

    const rawVideos = await prisma.videoLesson.findMany({
      where,
      orderBy: [{ subject: 'asc' }, { orderIndex: 'asc' }, { createdAt: 'desc' }],
      include: {
        progress: { where: { userId: req.user.id } },
        batch: { select: { name: true } },
      },
    });

    const videos =
      req.user.role === 'STUDENT' && req.user.effectiveStream
        ? rawVideos.filter((v) => isSubjectAllowedForStream(req.user.effectiveStream, v.subject))
        : rawVideos;

    res.json({
      videos: videos.map((v) => ({
        id: v.id,
        subject: v.subject,
        title: v.title,
        description: v.description,
        youtubeUrl: v.youtubeUrl,
        orderIndex: v.orderIndex,
        batchName: v.batch?.name,
        watchedSeconds: v.progress[0]?.watchedSeconds || 0,
        completed: v.progress[0]?.completed || false,
      })),
    });
  } catch (err) {
    next(err);
  }
});

const progressSchema = z.object({
  watchedSeconds: z.coerce.number().int().min(0).default(0),
  completed: z.boolean().default(false),
});

router.post('/videos/:id/progress', async (req, res, next) => {
  try {
    const body = progressSchema.parse(req.body);
    const progress = await prisma.videoProgress.upsert({
      where: { userId_videoId: { userId: req.user.id, videoId: req.params.id } },
      update: { watchedSeconds: body.watchedSeconds, completed: body.completed },
      create: {
        userId: req.user.id,
        videoId: req.params.id,
        watchedSeconds: body.watchedSeconds,
        completed: body.completed,
      },
    });
    res.json({ progress });
  } catch (err) {
    next(err);
  }
});

router.get('/subjects', async (req, res, next) => {
  try {
    const stream = req.user.effectiveStream;
    const subjectNames =
      req.user.role === 'STUDENT' && stream ? getSubjectsForStream(stream) : ALL_SUBJECTS;

    const materialWhere =
      req.user.role === 'STUDENT'
        ? { OR: [{ isPublic: true }, { batchId: null }, ...(req.user.batchId ? [{ batchId: req.user.batchId }] : [])] }
        : {};
    const videoWhere =
      req.user.role === 'STUDENT'
        ? { batchId: req.user.batchId || '__none__', isPublished: true }
        : { isPublished: true };
    const examWhere =
      req.user.role === 'STUDENT'
        ? { batchId: req.user.batchId || '__none__', isPublished: true }
        : { isPublished: true };

    const [materials, videos, exams] = await Promise.all([
      prisma.studyMaterial.findMany({
        where: materialWhere,
        orderBy: { createdAt: 'desc' },
        include: { batch: { select: { name: true } } },
      }),
      prisma.videoLesson.findMany({
        where: videoWhere,
        orderBy: [{ orderIndex: 'asc' }, { createdAt: 'desc' }],
        include: { progress: { where: { userId: req.user.id } }, batch: { select: { name: true } } },
      }),
      prisma.exam.findMany({
        where: examWhere,
        orderBy: { opensAt: 'desc' },
        include: { attempts: { where: { userId: req.user.id } }, batch: { select: { name: true } } },
      }),
    ]);

    const subjects = subjectNames.map((subName) => {
      const subMaterials = materials.filter((m) => normalizeSubject(m.subject) === subName);
      const notes = subMaterials
        .filter((m) => m.category !== 'PAPER')
        .map((m) => ({
          id: m.id,
          title: m.title,
          description: m.description,
          category: m.category,
          fileName: m.fileName,
          fileSize: m.fileSize,
          batchName: m.batch?.name || 'All Batches',
          createdAt: m.createdAt,
        }));

      const paperMaterials = subMaterials
        .filter((m) => m.category === 'PAPER')
        .map((m) => ({
          id: m.id,
          kind: 'MATERIAL_PDF',
          title: m.title,
          description: m.description,
          fileName: m.fileName,
          fileSize: m.fileSize,
          createdAt: m.createdAt,
        }));

      const examPapers = exams
        .filter((e) => normalizeSubject(e.subject) === subName)
        .map((e) => ({
          id: e.id,
          kind: 'EXAM_PAPER',
          title: e.title,
          description: e.description,
          hasPaperPdf: Boolean(e.paperPath),
          durationMinutes: e.durationMinutes,
          totalQuestions: e.totalQuestions,
          opensAt: e.opensAt,
          closesAt: e.closesAt,
          attemptStatus: e.attempts[0]?.status || null,
        }));

      const subVideos = videos
        .filter((v) => normalizeSubject(v.subject) === subName)
        .map((v) => ({
          id: v.id,
          title: v.title,
          description: v.description,
          youtubeUrl: v.youtubeUrl,
          watchedSeconds: v.progress[0]?.watchedSeconds || 0,
          completed: v.progress[0]?.completed || false,
        }));

      return {
        subject: subName,
        counts: {
          notes: notes.length,
          videos: subVideos.length,
          papers: paperMaterials.length + examPapers.length,
        },
        notes,
        videos: subVideos,
        papers: [...paperMaterials, ...examPapers],
      };
    });

    res.json({ stream, subjects });
  } catch (err) {
    next(err);
  }
});

router.get('/materials', async (req, res, next) => {
  try {
    const where =
      req.user.role === 'STUDENT'
        ? { OR: [{ isPublic: true }, { batchId: null }, ...(req.user.batchId ? [{ batchId: req.user.batchId }] : [])] }
        : {};

    const rawMaterials = await prisma.studyMaterial.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { batch: { select: { name: true } } },
    });

    const materials =
      req.user.role === 'STUDENT' && req.user.effectiveStream
        ? rawMaterials.filter((m) => isSubjectAllowedForStream(req.user.effectiveStream, m.subject))
        : rawMaterials;

    res.json({
      materials: materials.map((m) => ({
        id: m.id,
        subject: m.subject,
        category: m.category,
        title: m.title,
        description: m.description,
        fileName: m.fileName,
        fileSize: m.fileSize,
        isPublic: m.isPublic,
        batchName: m.batch?.name || 'All Batches',
        createdAt: m.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/materials/:id/download', async (req, res, next) => {
  try {
    const material = await prisma.studyMaterial.findUnique({ where: { id: req.params.id } });
    if (!material) {
      return res.status(404).json({ status: 404, title: 'Not Found', detail: 'Material not found' });
    }
    if (
      req.user.role === 'STUDENT' &&
      !material.isPublic &&
      material.batchId !== null &&
      material.batchId !== req.user.batchId
    ) {
      return res.status(403).json({ status: 403, title: 'Forbidden', detail: 'Access denied' });
    }
    if (
      req.user.role === 'STUDENT' &&
      req.user.effectiveStream &&
      !isSubjectAllowedForStream(req.user.effectiveStream, material.subject)
    ) {
      return res.status(403).json({ status: 403, title: 'Forbidden', detail: 'Subject not in your stream' });
    }
    if (!fs.existsSync(material.filePath)) {
      return res.status(404).json({ status: 404, title: 'File Missing', detail: 'File not found on server' });
    }
    res.download(material.filePath, material.fileName);
  } catch (err) {
    next(err);
  }
});

router.get('/exams', async (req, res, next) => {
  try {
    const where =
      req.user.role === 'STUDENT'
        ? { batchId: req.user.batchId || '__none__', isPublished: true }
        : { isPublished: true };

    const rawExams = await prisma.exam.findMany({
      where,
      orderBy: { opensAt: 'desc' },
      include: {
        attempts: { where: { userId: req.user.id } },
        batch: { select: { name: true } },
      },
    });

    const exams =
      req.user.role === 'STUDENT' && req.user.effectiveStream
        ? rawExams.filter((e) => isSubjectAllowedForStream(req.user.effectiveStream, e.subject))
        : rawExams;

    const now = new Date();
    res.json({
      serverTime: now.toISOString(),
      exams: exams.map((e) => {
        const sanitized = sanitizeExamForStudent(e);
        const attempt = e.attempts[0] || null;
        return {
          ...sanitized,
          batchName: e.batch?.name,
          attempt: attempt
            ? {
                id: attempt.id,
                status: attempt.status,
                startedAt: attempt.startedAt,
                submittedAt: attempt.submittedAt,
                score: e.resultsReleased ? attempt.score : null,
                maxScore: e.resultsReleased ? attempt.maxScore : null,
              }
            : null,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/exams/:id/start', async (req, res, next) => {
  try {
    const exam = await prisma.exam.findUnique({ where: { id: req.params.id } });
    if (!exam || !exam.isPublished) {
      return res.status(404).json({ status: 404, title: 'Not Found', detail: 'Exam not found' });
    }
    if (req.user.role === 'STUDENT' && exam.batchId !== req.user.batchId) {
      return res.status(403).json({ status: 403, title: 'Forbidden', detail: 'Exam is not for your batch' });
    }
    if (
      req.user.role === 'STUDENT' &&
      req.user.effectiveStream &&
      !isSubjectAllowedForStream(req.user.effectiveStream, exam.subject)
    ) {
      return res.status(403).json({ status: 403, title: 'Forbidden', detail: 'Exam subject is not in your stream' });
    }

    const now = new Date();
    if (now < exam.opensAt) {
      return res.status(400).json({ status: 400, title: 'Not Open', detail: 'Exam has not opened yet' });
    }

    let attempt = await prisma.examAttempt.findUnique({
      where: { examId_userId: { examId: exam.id, userId: req.user.id } },
    });

    if (!attempt) {
      if (now > exam.closesAt) {
        return res.status(400).json({ status: 400, title: 'Closed', detail: 'Exam window has closed' });
      }
      attempt = await prisma.examAttempt.create({
        data: { examId: exam.id, userId: req.user.id, answers: {} },
      });
    }

    const deadlineByDuration = new Date(attempt.startedAt.getTime() + exam.durationMinutes * 60 * 1000);
    const effectiveDeadline = deadlineByDuration < exam.closesAt ? deadlineByDuration : exam.closesAt;
    const remainingSeconds = Math.max(0, Math.floor((effectiveDeadline.getTime() - now.getTime()) / 1000));

    res.json({
      exam: sanitizeExamForStudent(exam),
      attempt: {
        id: attempt.id,
        status: attempt.status,
        answers: attempt.answers,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt,
      },
      remainingSeconds,
      serverTime: now.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

const answersSchema = z.object({
  answers: z.record(z.string(), z.string()),
});

router.put('/exams/:id/answers', async (req, res, next) => {
  try {
    const { answers } = answersSchema.parse(req.body);
    const attempt = await prisma.examAttempt.findUnique({
      where: { examId_userId: { examId: req.params.id, userId: req.user.id } },
    });
    if (!attempt || attempt.status !== 'IN_PROGRESS') {
      return res.status(400).json({ status: 400, title: 'Invalid State', detail: 'Attempt is not in progress' });
    }
    const updated = await prisma.examAttempt.update({
      where: { id: attempt.id },
      data: { answers },
    });
    res.json({ ok: true, answers: updated.answers });
  } catch (err) {
    next(err);
  }
});

router.post('/exams/:id/submit', async (req, res, next) => {
  try {
    const exam = await prisma.exam.findUnique({ where: { id: req.params.id } });
    if (!exam) {
      return res.status(404).json({ status: 404, title: 'Not Found', detail: 'Exam not found' });
    }

    const attempt = await prisma.examAttempt.findUnique({
      where: { examId_userId: { examId: exam.id, userId: req.user.id } },
    });
    if (!attempt) {
      return res.status(404).json({ status: 404, title: 'Not Found', detail: 'Attempt not started' });
    }
    if (attempt.status !== 'IN_PROGRESS') {
      return res.json({
        attempt: {
          id: attempt.id,
          status: attempt.status,
          submittedAt: attempt.submittedAt,
          score: exam.resultsReleased ? attempt.score : null,
        },
      });
    }

    const finalAnswers = req.body?.answers || attempt.answers || {};
    const graded = gradeExamAttempt(exam.answerKey, finalAnswers, {
      marksPerCorrect: exam.marksPerCorrect,
      negativeMarks: exam.negativeMarks,
    });

    const isAuto = Boolean(req.body?.autoSubmit);
    const updated = await prisma.examAttempt.update({
      where: { id: attempt.id },
      data: {
        answers: finalAnswers,
        score: graded.score,
        maxScore: graded.maxScore,
        correctCount: graded.correctCount,
        wrongCount: graded.wrongCount,
        unansweredCount: graded.unansweredCount,
        submittedAt: new Date(),
        status: isAuto ? 'AUTO_SUBMITTED' : 'SUBMITTED',
      },
    });

    res.json({
      attempt: {
        id: updated.id,
        status: updated.status,
        submittedAt: updated.submittedAt,
        score: exam.resultsReleased ? updated.score : null,
        maxScore: exam.resultsReleased ? updated.maxScore : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/exams/:id/paper', async (req, res, next) => {
  try {
    const exam = await prisma.exam.findUnique({ where: { id: req.params.id } });
    if (!exam || !exam.paperPath || !fs.existsSync(exam.paperPath)) {
      return res.status(404).json({ status: 404, title: 'Not Found', detail: 'Question paper PDF not found' });
    }
    if (req.user.role === 'STUDENT' && exam.batchId !== req.user.batchId) {
      return res.status(403).json({ status: 403, title: 'Forbidden', detail: 'Access denied' });
    }
    res.setHeader('Content-Type', 'application/pdf');
    fs.createReadStream(exam.paperPath).pipe(res);
  } catch (err) {
    next(err);
  }
});

router.get('/results', async (req, res, next) => {
  try {
    const attempts = await prisma.examAttempt.findMany({
      where: {
        userId: req.user.id,
        status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
        exam: { resultsReleased: true },
      },
      include: {
        exam: { include: { batch: { select: { name: true } } } },
      },
      orderBy: { submittedAt: 'desc' },
    });

    const results = await Promise.all(
      attempts.map(async (a) => {
        const allAttempts = await prisma.examAttempt.findMany({
          where: { examId: a.examId, status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] } },
          select: { userId: true, score: true },
          orderBy: { score: 'desc' },
        });
        const rank = allAttempts.findIndex((x) => x.userId === req.user.id) + 1;
        const totalParticipants = allAttempts.length;
        const percentile =
          totalParticipants > 1
            ? Math.round(((totalParticipants - rank) / (totalParticipants - 1)) * 100)
            : 100;

        return {
          attemptId: a.id,
          examId: a.examId,
          examTitle: a.exam.title,
          subject: a.exam.subject,
          batchName: a.exam.batch?.name,
          score: a.score,
          maxScore: a.maxScore,
          correctCount: a.correctCount,
          wrongCount: a.wrongCount,
          unansweredCount: a.unansweredCount,
          totalQuestions: a.exam.totalQuestions,
          rank,
          totalParticipants,
          percentile,
          submittedAt: a.submittedAt,
          answerKey: a.exam.answerKey,
          studentAnswers: a.answers,
        };
      })
    );

    res.json({ results });
  } catch (err) {
    next(err);
  }
});

export default router;
