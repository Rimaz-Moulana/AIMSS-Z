import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  ALL_SUBJECTS,
  normalizeSubject,
  calculateDurationMinutes,
  calculateSessionPay,
} from '../lib/streams.js';

const router = Router();
router.use(requireAuth, requireRole('SUPER_ADMIN', 'ADMIN', 'TEACHER'));

const isAdmin = (req) => ['SUPER_ADMIN', 'ADMIN'].includes(req.user.role);

// ── List Teachers with Assigned Subjects & Hourly Rates ─────────────────────
router.get('/', async (req, res, next) => {
  try {
    const where = isAdmin(req) ? { role: 'TEACHER' } : { id: req.user.id };
    const teachers = await prisma.user.findMany({
      where,
      orderBy: { fullName: 'asc' },
      select: {
        id: true,
        identifier: true,
        email: true,
        fullName: true,
        phone: true,
        isActive: true,
        teacherSubjects: {
          orderBy: { subject: 'asc' },
          select: { id: true, subject: true, hourlyRate: true },
        },
        _count: { select: { teacherSessions: true } },
        createdAt: true,
      },
    });
    res.json({ teachers, allowedSubjects: ALL_SUBJECTS });
  } catch (err) {
    next(err);
  }
});

// ── Register Teacher with Multiple Subjects & Hourly Rates ──────────────────
const teacherSubjectSchema = z.object({
  subject: z.string().trim().min(2),
  hourlyRate: z.coerce.number().positive('Hourly rate must be positive'),
});

const createTeacherSchema = z.object({
  identifier: z.string().trim().min(3),
  fullName: z.string().trim().min(2),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().optional().default(''),
  password: z.string().min(6).default('Teacher@12345'),
  subjects: z.array(teacherSubjectSchema).min(1, 'Select at least one subject'),
});

router.post('/', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    const data = createTeacherSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(data.password, 10);

    const normalizedSubjects = data.subjects.map((s) => ({
      subject: normalizeSubject(s.subject),
      hourlyRate: Number(s.hourlyRate),
    }));

    const teacher = await prisma.user.create({
      data: {
        identifier: data.identifier,
        fullName: data.fullName,
        email: data.email || null,
        phone: data.phone || null,
        passwordHash,
        role: 'TEACHER',
        maxDevices: 5,
        teacherSubjects: {
          create: normalizedSubjects,
        },
      },
      select: {
        id: true,
        identifier: true,
        fullName: true,
        email: true,
        phone: true,
        teacherSubjects: true,
      },
    });

    res.status(201).json({ teacher });
  } catch (err) {
    next(err);
  }
});

// ── Update Teacher Subjects & Hourly Rates ──────────────────────────────────
router.put('/:id/subjects', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    const { subjects } = z
      .object({ subjects: z.array(teacherSubjectSchema).min(1) })
      .parse(req.body);

    const normalized = subjects.map((s) => ({
      teacherId: req.params.id,
      subject: normalizeSubject(s.subject),
      hourlyRate: Number(s.hourlyRate),
    }));

    await prisma.$transaction([
      prisma.teacherSubject.deleteMany({ where: { teacherId: req.params.id } }),
      prisma.teacherSubject.createMany({ data: normalized }),
    ]);

    const updated = await prisma.teacherSubject.findMany({
      where: { teacherId: req.params.id },
      orderBy: { subject: 'asc' },
    });

    res.json({ subjects: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ── Teacher Class Schedule & Sessions (Monthly Filterable) ──────────────────
router.get('/sessions', async (req, res, next) => {
  try {
    const now = new Date();
    const year = req.query.year ? Number(req.query.year) : now.getUTCFullYear();
    const month = req.query.month ? Number(req.query.month) : now.getUTCMonth() + 1;
    const teacherId = isAdmin(req) ? req.query.teacherId || undefined : req.user.id;
    const batchId = req.query.batchId || undefined;

    const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month, 1, 0, 0, 0));

    const sessions = await prisma.teacherSession.findMany({
      where: {
        ...(teacherId ? { teacherId } : {}),
        ...(batchId ? { batchId } : {}),
        sessionDate: { gte: startDate, lt: endDate },
      },
      orderBy: [{ sessionDate: 'desc' }, { startTime: 'desc' }],
      include: {
        teacher: { select: { id: true, identifier: true, fullName: true } },
        batch: { select: { id: true, name: true, stream: true } },
      },
    });

    const completedSessions = sessions.filter((s) => s.status === 'COMPLETED');
    const totalMinutes = completedSessions.reduce((sum, s) => sum + s.durationMinutes, 0);
    const totalHours = Math.round((totalMinutes / 60) * 100) / 100;
    const totalAmount = Math.round(completedSessions.reduce((sum, s) => sum + s.totalAmount, 0) * 100) / 100;

    res.json({
      year,
      month,
      sessions,
      summary: {
        sessionCount: sessions.length,
        completedCount: completedSessions.length,
        totalMinutes,
        totalHours,
        totalAmount,
      },
    });
  } catch (err) {
    next(err);
  }
});

const createSessionSchema = z.object({
  teacherId: z.string().uuid().optional(),
  batchId: z.string().uuid().optional().nullable(),
  subject: z.string().trim().min(2),
  topic: z.string().trim().optional().default(''),
  sessionDate: z.string().min(8),
  startTime: z.string().regex(/^([01]?\d|2[0-3]):([0-5]\d)$/, 'Use HH:MM 24h format'),
  endTime: z.string().regex(/^([01]?\d|2[0-3]):([0-5]\d)$/, 'Use HH:MM 24h format'),
  hourlyRate: z.coerce.number().positive().optional(),
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']).default('COMPLETED'),
  notes: z.string().trim().optional().default(''),
});

router.post('/sessions', async (req, res, next) => {
  try {
    const data = createSessionSchema.parse(req.body);
    const targetTeacherId = isAdmin(req) && data.teacherId ? data.teacherId : req.user.id;
    const subject = normalizeSubject(data.subject);

    const durationMinutes = calculateDurationMinutes(data.startTime, data.endTime);

    const assignedSubject = await prisma.teacherSubject.findUnique({
      where: { teacherId_subject: { teacherId: targetTeacherId, subject } },
    });

    if (!assignedSubject && !data.hourlyRate) {
      return res.status(400).json({
        status: 400,
        title: 'Subject Not Assigned',
        detail: `Teacher does not have an hourly rate configured for ${subject}. Assign the subject or provide an hourly rate.`,
      });
    }

    const hourlyRate =
      isAdmin(req) && data.hourlyRate ? Number(data.hourlyRate) : assignedSubject.hourlyRate;
    const totalAmount = calculateSessionPay(durationMinutes, hourlyRate);

    const session = await prisma.teacherSession.create({
      data: {
        teacherId: targetTeacherId,
        batchId: data.batchId || null,
        subject,
        topic: data.topic,
        sessionDate: new Date(data.sessionDate),
        startTime: data.startTime,
        endTime: data.endTime,
        durationMinutes,
        hourlyRate,
        totalAmount,
        status: data.status,
        notes: data.notes,
      },
      include: {
        teacher: { select: { id: true, identifier: true, fullName: true } },
        batch: { select: { id: true, name: true } },
      },
    });

    res.status(201).json({ session });
  } catch (err) {
    next(err);
  }
});

router.patch('/sessions/:id/status', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']) }).parse(req.body);
    const session = await prisma.teacherSession.update({
      where: { id: req.params.id },
      data: { status },
    });
    res.json({ session });
  } catch (err) {
    next(err);
  }
});

router.delete('/sessions/:id', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    await prisma.teacherSession.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ── Monthly Teacher Salary Summary & Payroll ────────────────────────────────
router.get('/salary-summary', async (req, res, next) => {
  try {
    const now = new Date();
    const year = req.query.year ? Number(req.query.year) : now.getUTCFullYear();
    const month = req.query.month ? Number(req.query.month) : now.getUTCMonth() + 1;

    const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month, 1, 0, 0, 0));

    const teacherWhere = isAdmin(req) ? { role: 'TEACHER' } : { id: req.user.id };
    const teachers = await prisma.user.findMany({
      where: teacherWhere,
      orderBy: { fullName: 'asc' },
      select: {
        id: true,
        identifier: true,
        fullName: true,
        phone: true,
        teacherSubjects: true,
        teacherSessions: {
          where: {
            status: 'COMPLETED',
            sessionDate: { gte: startDate, lt: endDate },
          },
        },
        salaryPayments: {
          where: { year, month },
        },
      },
    });

    const summary = teachers.map((t) => {
      const totalMinutes = t.teacherSessions.reduce((s, x) => s + x.durationMinutes, 0);
      const totalHours = Math.round((totalMinutes / 60) * 100) / 100;
      const totalSalary = Math.round(t.teacherSessions.reduce((s, x) => s + x.totalAmount, 0) * 100) / 100;
      const payment = t.salaryPayments[0] || null;

      return {
        teacherId: t.id,
        identifier: t.identifier,
        fullName: t.fullName,
        phone: t.phone,
        subjects: t.teacherSubjects.map((s) => ({ subject: s.subject, hourlyRate: s.hourlyRate })),
        sessionCount: t.teacherSessions.length,
        totalMinutes,
        totalHours,
        totalSalary,
        paymentStatus: payment?.status || 'PENDING',
        paidAt: payment?.paidAt || null,
        referenceNo: payment?.referenceNo || null,
      };
    });

    const grandTotalSalary = Math.round(summary.reduce((s, r) => s + r.totalSalary, 0) * 100) / 100;
    const grandTotalHours = Math.round(summary.reduce((s, r) => s + r.totalHours, 0) * 100) / 100;

    res.json({ year, month, summary, grandTotalSalary, grandTotalHours });
  } catch (err) {
    next(err);
  }
});

const paySchema = z.object({
  teacherId: z.string().uuid(),
  year: z.coerce.number().int().min(2020).max(2040),
  month: z.coerce.number().int().min(1).max(12),
  referenceNo: z.string().trim().optional().default(''),
  notes: z.string().trim().optional().default(''),
});

router.post('/salary-summary/pay', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    const data = paySchema.parse(req.body);
    const startDate = new Date(Date.UTC(data.year, data.month - 1, 1, 0, 0, 0));
    const endDate = new Date(Date.UTC(data.year, data.month, 1, 0, 0, 0));

    const sessions = await prisma.teacherSession.findMany({
      where: {
        teacherId: data.teacherId,
        status: 'COMPLETED',
        sessionDate: { gte: startDate, lt: endDate },
      },
    });

    const totalMinutes = sessions.reduce((s, x) => s + x.durationMinutes, 0);
    const totalAmount = Math.round(sessions.reduce((s, x) => s + x.totalAmount, 0) * 100) / 100;

    const payment = await prisma.monthlySalaryPayment.upsert({
      where: { teacherId_year_month: { teacherId: data.teacherId, year: data.year, month: data.month } },
      update: {
        totalMinutes,
        totalAmount,
        status: 'PAID',
        paidAt: new Date(),
        referenceNo: data.referenceNo || null,
        notes: data.notes || null,
      },
      create: {
        teacherId: data.teacherId,
        year: data.year,
        month: data.month,
        totalMinutes,
        totalAmount,
        status: 'PAID',
        paidAt: new Date(),
        referenceNo: data.referenceNo || null,
        notes: data.notes || null,
      },
    });

    res.json({ payment });
  } catch (err) {
    next(err);
  }
});

export default router;
