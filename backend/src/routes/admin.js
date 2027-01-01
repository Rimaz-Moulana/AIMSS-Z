import { Router } from 'express';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadMaterialPdf, uploadExamPaperPdf, uploadCmsImage } from '../middleware/upload.js';
import { ALLOWED_STREAMS, normalizeSubject } from '../lib/streams.js';
import { DEFAULT_MODULE_ACCESS, MODULE_KEYS, resolveEffectiveModules } from '../lib/modules.js';

const router = Router();
router.use(requireAuth, requireRole('SUPER_ADMIN', 'ADMIN', 'TEACHER'));

// ── Dashboard Overview ──────────────────────────────────────────────────────
router.get('/dashboard', async (_req, res, next) => {
  try {
    const [
      studentsCount,
      batchesCount,
      videosCount,
      materialsCount,
      examsCount,
      pendingEnrollments,
      newDonors,
      newContacts,
    ] = await Promise.all([
      prisma.user.count({ where: { role: 'STUDENT' } }),
      prisma.batch.count({ where: { isActive: true } }),
      prisma.videoLesson.count(),
      prisma.studyMaterial.count(),
      prisma.exam.count(),
      prisma.enrollmentSubmission.count({ where: { status: 'PENDING' } }),
      prisma.donorSubmission.count({ where: { status: 'NEW' } }),
      prisma.contactSubmission.count({ where: { status: 'NEW' } }),
    ]);

    res.json({
      stats: {
        studentsCount,
        batchesCount,
        videosCount,
        materialsCount,
        examsCount,
        pendingEnrollments,
        newDonors,
        newContacts,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ── Batches ─────────────────────────────────────────────────────────────────
router.get('/batches', async (_req, res, next) => {
  try {
    const batches = await prisma.batch.findMany({
      orderBy: [{ year: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { students: true, videos: true, exams: true } } },
    });
    res.json({ batches });
  } catch (err) {
    next(err);
  }
});

const batchSchema = z.object({
  name: z.string().trim().min(2),
  stream: z.enum([ALLOWED_STREAMS[0], ALLOWED_STREAMS[1]]),
  year: z.coerce.number().int().min(2020).max(2040),
  description: z.string().trim().optional().default(''),
  isActive: z.boolean().optional().default(true),
});

router.post('/batches', async (req, res, next) => {
  try {
    const data = batchSchema.parse(req.body);
    const batch = await prisma.batch.create({ data });
    res.status(201).json({ batch });
  } catch (err) {
    next(err);
  }
});

router.delete('/batches/:id', async (req, res, next) => {
  try {
    await prisma.batch.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ── Students & Devices ──────────────────────────────────────────────────────
router.get('/students', async (_req, res, next) => {
  try {
    const students = await prisma.user.findMany({
      where: { role: 'STUDENT' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        identifier: true,
        email: true,
        fullName: true,
        phone: true,
        parentPhone: true,
        stream: true,
        isActive: true,
        maxDevices: true,
        batchId: true,
        batch: { select: { id: true, name: true, stream: true } },
        devices: { select: { id: true, deviceName: true, lastSeenAt: true } },
        createdAt: true,
      },
    });
    res.json({ students });
  } catch (err) {
    next(err);
  }
});

const createStudentSchema = z.object({
  identifier: z.string().trim().min(3),
  fullName: z.string().trim().min(2),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().optional().default(''),
  parentPhone: z.string().trim().optional().default(''),
  stream: z.enum([ALLOWED_STREAMS[0], ALLOWED_STREAMS[1]]).optional(),
  batchId: z.string().uuid().optional().nullable(),
  password: z.string().min(6).default('Student@12345'),
  maxDevices: z.coerce.number().int().min(1).max(5).default(2),
});

router.post('/students', async (req, res, next) => {
  try {
    const data = createStudentSchema.parse(req.body);
    let effectiveStream = data.stream || null;
    if (!effectiveStream && data.batchId) {
      const batch = await prisma.batch.findUnique({ where: { id: data.batchId } });
      effectiveStream = batch?.stream || null;
    }
    const passwordHash = await bcrypt.hash(data.password, 10);
    const student = await prisma.user.create({
      data: {
        identifier: data.identifier,
        fullName: data.fullName,
        email: data.email || null,
        phone: data.phone || null,
        parentPhone: data.parentPhone || null,
        stream: effectiveStream,
        batchId: data.batchId || null,
        maxDevices: data.maxDevices,
        passwordHash,
        role: 'STUDENT',
      },
      select: {
        id: true,
        identifier: true,
        fullName: true,
        stream: true,
        batchId: true,
        isActive: true,
      },
    });
    res.status(201).json({ student });
  } catch (err) {
    next(err);
  }
});

router.patch('/students/:id/toggle', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) return res.status(404).json({ status: 404, title: 'Not Found', detail: 'Student not found' });
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { isActive: !user.isActive },
      select: { id: true, isActive: true },
    });
    res.json({ student: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/students/:id/devices', async (req, res, next) => {
  try {
    await prisma.userDevice.deleteMany({ where: { userId: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/students/:id', async (req, res, next) => {
  try {
    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ── Video Lessons ───────────────────────────────────────────────────────────
router.get('/videos', async (_req, res, next) => {
  try {
    const videos = await prisma.videoLesson.findMany({
      orderBy: [{ createdAt: 'desc' }],
      include: { batch: { select: { id: true, name: true } } },
    });
    res.json({ videos });
  } catch (err) {
    next(err);
  }
});

const videoSchema = z.object({
  batchId: z.string().uuid(),
  subject: z.string().trim().min(2),
  title: z.string().trim().min(2),
  description: z.string().trim().optional().default(''),
  youtubeUrl: z.string().trim().url(),
  orderIndex: z.coerce.number().int().default(0),
  isPublished: z.boolean().optional().default(true),
});

router.post('/videos', async (req, res, next) => {
  try {
    const data = videoSchema.parse(req.body);
    const video = await prisma.videoLesson.create({
      data: { ...data, subject: normalizeSubject(data.subject) },
    });
    res.status(201).json({ video });
  } catch (err) {
    next(err);
  }
});

router.delete('/videos/:id', async (req, res, next) => {
  try {
    await prisma.videoLesson.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ── Study Materials ─────────────────────────────────────────────────────────
router.get('/materials', async (_req, res, next) => {
  try {
    const materials = await prisma.studyMaterial.findMany({
      orderBy: { createdAt: 'desc' },
      include: { batch: { select: { id: true, name: true } } },
    });
    res.json({ materials });
  } catch (err) {
    next(err);
  }
});

router.post('/materials', uploadMaterialPdf.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ status: 400, title: 'Missing File', detail: 'PDF file is required' });
    }
    const schema = z.object({
      title: z.string().trim().min(2),
      subject: z.string().trim().min(2),
      category: z.enum(['NOTE', 'PAPER', 'OTHER']).optional().default('NOTE'),
      description: z.string().trim().optional().default(''),
      batchId: z.string().uuid().optional().or(z.literal('')),
      isPublic: z.enum(['true', 'false']).optional().default('false'),
    });
    const body = schema.parse(req.body);

    const material = await prisma.studyMaterial.create({
      data: {
        title: body.title,
        subject: normalizeSubject(body.subject),
        category: body.category,
        description: body.description,
        batchId: body.batchId || null,
        isPublic: body.isPublic === 'true',
        fileName: req.file.originalname,
        filePath: req.file.path,
        fileSize: req.file.size,
      },
    });
    res.status(201).json({ material });
  } catch (err) {
    next(err);
  }
});

router.delete('/materials/:id', async (req, res, next) => {
  try {
    const material = await prisma.studyMaterial.delete({ where: { id: req.params.id } });
    if (material.filePath && fs.existsSync(material.filePath)) {
      fs.unlinkSync(material.filePath);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ── Exams & Analytics ───────────────────────────────────────────────────────
router.get('/exams', async (_req, res, next) => {
  try {
    const exams = await prisma.exam.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        batch: { select: { id: true, name: true } },
        _count: { select: { attempts: true } },
      },
    });
    res.json({ exams });
  } catch (err) {
    next(err);
  }
});

router.post('/exams', uploadExamPaperPdf.single('paper'), async (req, res, next) => {
  try {
    const rawKey = typeof req.body.answerKey === 'string'
      ? JSON.parse(req.body.answerKey)
      : req.body.answerKey;

    const schema = z.object({
      batchId: z.string().uuid(),
      title: z.string().trim().min(2),
      subject: z.string().trim().min(2),
      description: z.string().trim().optional().default(''),
      durationMinutes: z.coerce.number().int().min(5).max(300),
      marksPerCorrect: z.coerce.number().min(0.25).default(1),
      negativeMarks: z.coerce.number().min(0).default(0),
      opensAt: z.string().datetime(),
      closesAt: z.string().datetime(),
      isPublished: z.enum(['true', 'false']).optional().default('true'),
    });

    const body = schema.parse(req.body);
    if (!Array.isArray(rawKey) || rawKey.length === 0) {
      return res.status(400).json({ status: 400, title: 'Invalid Key', detail: 'Answer key array is required' });
    }

    const exam = await prisma.exam.create({
      data: {
        batchId: body.batchId,
        title: body.title,
        subject: normalizeSubject(body.subject),
        description: body.description,
        durationMinutes: body.durationMinutes,
        totalQuestions: rawKey.length,
        marksPerCorrect: body.marksPerCorrect,
        negativeMarks: body.negativeMarks,
        paperPath: req.file?.path || null,
        answerKey: rawKey.map((k) => String(k).trim().toUpperCase()),
        opensAt: new Date(body.opensAt),
        closesAt: new Date(body.closesAt),
        isPublished: body.isPublished === 'true',
      },
    });
    res.status(201).json({ exam });
  } catch (err) {
    next(err);
  }
});

router.patch('/exams/:id/release-results', async (req, res, next) => {
  try {
    const exam = await prisma.exam.findUnique({ where: { id: req.params.id } });
    if (!exam) return res.status(404).json({ status: 404, title: 'Not Found', detail: 'Exam not found' });
    const updated = await prisma.exam.update({
      where: { id: exam.id },
      data: { resultsReleased: !exam.resultsReleased },
    });
    res.json({ exam: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/exams/:id/analytics', async (req, res, next) => {
  try {
    const exam = await prisma.exam.findUnique({
      where: { id: req.params.id },
      include: {
        batch: { select: { name: true } },
        attempts: {
          where: { status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] } },
          include: {
            user: { select: { id: true, identifier: true, fullName: true, parentPhone: true } },
          },
          orderBy: { score: 'desc' },
        },
      },
    });

    if (!exam) return res.status(404).json({ status: 404, title: 'Not Found', detail: 'Exam not found' });

    const attempts = exam.attempts;
    const scores = attempts.map((a) => a.score ?? 0);
    const avgScore = scores.length ? Math.round((scores.reduce((s, v) => s + v, 0) / scores.length) * 100) / 100 : 0;
    const highestScore = scores.length ? Math.max(...scores) : 0;

    // Question miss rates
    const key = Array.isArray(exam.answerKey) ? exam.answerKey : [];
    const questionStats = key.map((expected, idx) => {
      const qNum = String(idx + 1);
      let wrongOrBlank = 0;
      for (const a of attempts) {
        const chosen = String(a.answers?.[qNum] || '').toUpperCase();
        if (chosen !== String(expected).toUpperCase()) wrongOrBlank++;
      }
      return {
        questionNumber: idx + 1,
        expected,
        missRate: attempts.length ? Math.round((wrongOrBlank / attempts.length) * 100) : 0,
      };
    });

    res.json({
      exam: {
        id: exam.id,
        title: exam.title,
        subject: exam.subject,
        batchName: exam.batch?.name,
        totalQuestions: exam.totalQuestions,
        resultsReleased: exam.resultsReleased,
      },
      summary: {
        totalAttempts: attempts.length,
        avgScore,
        highestScore,
      },
      questionStats: questionStats.sort((a, b) => b.missRate - a.missRate).slice(0, 10),
      rankings: attempts.map((a, idx) => ({
        rank: idx + 1,
        studentId: a.user.id,
        identifier: a.user.identifier,
        fullName: a.user.fullName,
        parentPhone: a.user.parentPhone,
        score: a.score,
        maxScore: a.maxScore,
        correctCount: a.correctCount,
        wrongCount: a.wrongCount,
        submittedAt: a.submittedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/exams/:id', async (req, res, next) => {
  try {
    const exam = await prisma.exam.delete({ where: { id: req.params.id } });
    if (exam.paperPath && fs.existsSync(exam.paperPath)) {
      fs.unlinkSync(exam.paperPath);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ── Public Submissions (Enrollments, Donors, Contact) ───────────────────────
router.get('/submissions', async (_req, res, next) => {
  try {
    const [enrollments, donors, contacts] = await Promise.all([
      prisma.enrollmentSubmission.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.donorSubmission.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.contactSubmission.findMany({ orderBy: { createdAt: 'desc' } }),
    ]);
    res.json({ enrollments, donors, contacts });
  } catch (err) {
    next(err);
  }
});

router.post('/submissions/enrollments/:id/approve', async (req, res, next) => {
  try {
    const sub = await prisma.enrollmentSubmission.findUnique({ where: { id: req.params.id } });
    if (!sub) return res.status(404).json({ status: 404, title: 'Not Found', detail: 'Submission not found' });

    const { batchId } = req.body || {};
    const count = await prisma.user.count({ where: { role: 'STUDENT' } });
    const year = new Date().getFullYear();
    const identifier = `AIMSS-${year}-${String(count + 1).padStart(4, '0')}`;
    const defaultPassword = req.body?.password || 'Student@12345';
    const passwordHash = await bcrypt.hash(defaultPassword, 10);

    const student = await prisma.user.create({
      data: {
        identifier,
        fullName: sub.studentName,
        parentPhone: sub.parentPhone,
        stream: sub.stream,
        batchId: batchId || null,
        passwordHash,
        role: 'STUDENT',
      },
      select: { id: true, identifier: true, fullName: true, stream: true },
    });

    await prisma.enrollmentSubmission.update({
      where: { id: sub.id },
      data: { status: 'APPROVED', approvedUserId: student.id },
    });

    res.json({ student, defaultPassword });
  } catch (err) {
    next(err);
  }
});

router.patch('/submissions/:type/:id/status', async (req, res, next) => {
  try {
    const { type, id } = req.params;
    const { status } = z.object({ status: z.string().min(2) }).parse(req.body);
    if (type === 'enrollments') {
      await prisma.enrollmentSubmission.update({ where: { id }, data: { status } });
    } else if (type === 'donors') {
      await prisma.donorSubmission.update({ where: { id }, data: { status } });
    } else if (type === 'contacts') {
      await prisma.contactSubmission.update({ where: { id }, data: { status } });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ── CMS Items ───────────────────────────────────────────────────────────────
router.get('/cms', async (_req, res, next) => {
  try {
    const items = await prisma.cmsItem.findMany({
      orderBy: [{ section: 'asc' }, { orderIndex: 'asc' }, { createdAt: 'desc' }],
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

const cmsSchema = z.object({
  section: z.string().trim().min(2),
  title: z.string().trim().min(1),
  subtitle: z.string().trim().optional().default(''),
  description: z.string().trim().optional().default(''),
  imageUrl: z.string().trim().optional().default(''),
  orderIndex: z.coerce.number().int().default(0),
  isPublished: z.boolean().optional().default(true),
});

router.post('/cms/upload', uploadCmsImage.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ status: 400, title: 'Missing Image', detail: 'Image file is required' });
  }
  res.status(201).json({ imageUrl: `/uploads/cms/${req.file.filename}` });
});

router.put('/cms/site-config', async (req, res, next) => {
  try {
    const meta = req.body && typeof req.body === 'object' ? req.body : {};
    const existing = await prisma.cmsItem.findFirst({ where: { section: 'site_config' } });
    const item = existing
      ? await prisma.cmsItem.update({
          where: { id: existing.id },
          data: { title: 'Site Configuration', meta },
        })
      : await prisma.cmsItem.create({
          data: { section: 'site_config', title: 'Site Configuration', meta, isPublished: true },
        });
    res.json({ siteConfig: item.meta });
  } catch (err) {
    next(err);
  }
});

router.post('/cms', async (req, res, next) => {
  try {
    const data = cmsSchema.parse(req.body);
    const item = await prisma.cmsItem.create({ data });
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

router.put('/cms/:id', async (req, res, next) => {
  try {
    const data = cmsSchema.parse(req.body);
    const item = await prisma.cmsItem.update({
      where: { id: req.params.id },
      data,
    });
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

router.delete('/cms/:id', async (req, res, next) => {
  try {
    await prisma.cmsItem.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

const appearanceSchema = z.object({
  presetName: z.string().trim().min(1).default('Custom'),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#ffd700'),
  lightBgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#f8f9fa'),
  lightTextColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#333333'),
  darkBgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#1a1a1a'),
  darkTextColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#e0e0e0'),
  defaultTheme: z.enum(['light', 'dark']).default('light'),
  brandName: z.string().trim().min(1).default('AIMSS@Z'),
});

router.put('/appearance', async (req, res, next) => {
  try {
    const data = appearanceSchema.parse(req.body);
    const existing = await prisma.cmsItem.findFirst({ where: { section: 'appearance' } });
    const item = existing
      ? await prisma.cmsItem.update({
          where: { id: existing.id },
          data: { title: data.presetName, meta: data },
        })
      : await prisma.cmsItem.create({
          data: { section: 'appearance', title: data.presetName, meta: data, isPublished: true },
        });
    res.json({ appearance: item.meta });
  } catch (err) {
    next(err);
  }
});

// ── Global Package & Module Access Settings ─────────────────────────────────
const moduleAccessSchema = z.object({
  packageName: z.string().trim().min(1).default('Enterprise'),
  modules: z.record(z.boolean()),
});

router.get('/module-access', async (_req, res, next) => {
  try {
    const item = await prisma.cmsItem.findFirst({ where: { section: 'module_access' } });
    const config = item?.meta && typeof item.meta === 'object'
      ? {
          packageName: item.meta.packageName || 'Enterprise',
          modules: { ...DEFAULT_MODULE_ACCESS.modules, ...(item.meta.modules || {}) },
        }
      : DEFAULT_MODULE_ACCESS;
    res.json(config);
  } catch (err) {
    next(err);
  }
});

router.put('/module-access', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    const data = moduleAccessSchema.parse(req.body);
    const cleanModules = { ...DEFAULT_MODULE_ACCESS.modules };
    for (const key of MODULE_KEYS) {
      if (typeof data.modules[key] === 'boolean') {
        cleanModules[key] = data.modules[key];
      }
    }
    const payload = { packageName: data.packageName, modules: cleanModules };
    const existing = await prisma.cmsItem.findFirst({ where: { section: 'module_access' } });
    const item = existing
      ? await prisma.cmsItem.update({
          where: { id: existing.id },
          data: { title: data.packageName, meta: payload },
        })
      : await prisma.cmsItem.create({
          data: { section: 'module_access', title: data.packageName, meta: payload, isPublished: true },
        });
    res.json(item.meta);
  } catch (err) {
    next(err);
  }
});

// ── Per-Teacher & Per-Student Package / Feature Access Control ──────────────
router.get('/user-access', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    const roleFilter = req.query.role ? String(req.query.role).toUpperCase() : undefined;
    const [users, moduleItem] = await Promise.all([
      prisma.user.findMany({
        where: roleFilter && ['TEACHER', 'STUDENT', 'ADMIN'].includes(roleFilter)
          ? { role: roleFilter }
          : { role: { in: ['TEACHER', 'STUDENT', 'ADMIN'] } },
        orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
        select: {
          id: true,
          identifier: true,
          email: true,
          fullName: true,
          role: true,
          stream: true,
          isActive: true,
          packageTier: true,
          featureOverrides: true,
          batch: { select: { id: true, name: true } },
        },
      }),
      prisma.cmsItem.findFirst({ where: { section: 'module_access' } }),
    ]);

    const globalConfig = moduleItem?.meta && typeof moduleItem.meta === 'object' ? moduleItem.meta : DEFAULT_MODULE_ACCESS;
    const enriched = users.map((u) => ({
      ...u,
      packageTier: u.packageTier || 'GLOBAL',
      featureOverrides: u.featureOverrides && typeof u.featureOverrides === 'object' ? u.featureOverrides : {},
      effectiveModules: resolveEffectiveModules(globalConfig, u),
    }));
    res.json({ users: enriched, globalConfig });
  } catch (err) {
    next(err);
  }
});

const userAccessSchema = z.object({
  packageTier: z.enum(['GLOBAL', 'NORMAL', 'PREMIUM', 'ENTERPRISE', 'CUSTOM']).default('GLOBAL'),
  featureOverrides: z.record(z.boolean().nullable()).optional().default({}),
});

router.put('/user-access/:id', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    const data = userAccessSchema.parse(req.body);
    const cleanOverrides = {};
    for (const key of MODULE_KEYS) {
      if (typeof data.featureOverrides[key] === 'boolean') {
        cleanOverrides[key] = data.featureOverrides[key];
      }
    }

    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: {
        packageTier: data.packageTier,
        featureOverrides: cleanOverrides,
      },
      select: {
        id: true,
        identifier: true,
        email: true,
        fullName: true,
        role: true,
        stream: true,
        isActive: true,
        packageTier: true,
        featureOverrides: true,
        batch: { select: { id: true, name: true } },
      },
    });

    const moduleItem = await prisma.cmsItem.findFirst({ where: { section: 'module_access' } });
    const globalConfig = moduleItem?.meta && typeof moduleItem.meta === 'object' ? moduleItem.meta : DEFAULT_MODULE_ACCESS;
    res.json({
      user: {
        ...updated,
        effectiveModules: resolveEffectiveModules(globalConfig, updated),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
