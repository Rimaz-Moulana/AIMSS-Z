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
    const sanitized = isAdmin(req)
      ? teachers
      : teachers.map((t) => ({
          ...t,
          teacherSubjects: t.teacherSubjects.map((s) => ({ id: s.id, subject: s.subject })),
        }));
    res.json({ teachers: sanitized, allowedSubjects: ALL_SUBJECTS });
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

    const adminView = isAdmin(req);
    const completedSessions = sessions.filter((s) => s.status === 'COMPLETED');
    const totalMinutes = completedSessions.reduce((sum, s) => sum + s.durationMinutes, 0);
    const totalHours = Math.round((totalMinutes / 60) * 100) / 100;
    const totalAmount = Math.round(completedSessions.reduce((sum, s) => sum + s.totalAmount, 0) * 100) / 100;

    const visibleSessions = adminView
      ? sessions
      : sessions.map(({ hourlyRate: _hr, totalAmount: _ta, ...rest }) => rest);

    res.json({
      year,
      month,
      sessions: visibleSessions,
      summary: {
        sessionCount: sessions.length,
        completedCount: completedSessions.length,
        totalMinutes,
        totalHours,
        ...(adminView ? { totalAmount } : {}),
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
  intervalMinutes: z.coerce.number().int().min(0).max(180).default(0),
  hourlyRate: z.coerce.number().positive().optional(),
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']).default('COMPLETED'),
  notes: z.string().trim().optional().default(''),
});

router.post('/sessions', async (req, res, next) => {
  try {
    const data = createSessionSchema.parse(req.body);
    const targetTeacherId = isAdmin(req) && data.teacherId ? data.teacherId : req.user.id;
    const subject = normalizeSubject(data.subject);

    const durationMinutes = calculateDurationMinutes(data.startTime, data.endTime, data.intervalMinutes);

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
        intervalMinutes: data.intervalMinutes,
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

    if (!isAdmin(req)) {
      const { hourlyRate: _hr, totalAmount: _ta, ...safeSession } = session;
      return res.status(201).json({ session: safeSession });
    }
    res.status(201).json({ session });
  } catch (err) {
    next(err);
  }
});

const updateSessionSchema = z.object({
  batchId: z.string().uuid().optional().nullable(),
  subject: z.string().trim().min(2).optional(),
  topic: z.string().trim().optional(),
  sessionDate: z.string().min(8).optional(),
  startTime: z.string().regex(/^([01]?\d|2[0-3]):([0-5]\d)$/).optional(),
  endTime: z.string().regex(/^([01]?\d|2[0-3]):([0-5]\d)$/).optional(),
  intervalMinutes: z.coerce.number().int().min(0).max(180).optional(),
  hourlyRate: z.coerce.number().positive().optional(),
  totalAmount: z.coerce.number().min(0).optional(),
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']).optional(),
  notes: z.string().trim().optional(),
});

router.put('/sessions/:id', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    const existing = await prisma.teacherSession.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ status: 404, title: 'Not Found', detail: 'Session not found' });
    }
    const data = updateSessionSchema.parse(req.body);
    const startTime = data.startTime ?? existing.startTime;
    const endTime = data.endTime ?? existing.endTime;
    const intervalMinutes = data.intervalMinutes ?? existing.intervalMinutes ?? 0;
    const durationMinutes = calculateDurationMinutes(startTime, endTime, intervalMinutes);
    const hourlyRate = data.hourlyRate !== undefined ? Number(data.hourlyRate) : existing.hourlyRate;
    const totalAmount =
      data.totalAmount !== undefined
        ? Math.round(Number(data.totalAmount) * 100) / 100
        : calculateSessionPay(durationMinutes, hourlyRate);

    const session = await prisma.teacherSession.update({
      where: { id: existing.id },
      data: {
        batchId: data.batchId !== undefined ? data.batchId : existing.batchId,
        subject: data.subject ? normalizeSubject(data.subject) : existing.subject,
        topic: data.topic !== undefined ? data.topic : existing.topic,
        sessionDate: data.sessionDate ? new Date(data.sessionDate) : existing.sessionDate,
        startTime,
        endTime,
        intervalMinutes,
        durationMinutes,
        hourlyRate,
        totalAmount,
        status: data.status ?? existing.status,
        notes: data.notes !== undefined ? data.notes : existing.notes,
      },
      include: {
        teacher: { select: { id: true, identifier: true, fullName: true } },
        batch: { select: { id: true, name: true } },
      },
    });
    res.json({ session });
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

// ── Monthly Teacher Salary Summary & Payroll (Admin Only) ───────────────────
router.get('/salary-summary', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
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
      const baseAmount = Math.round(t.teacherSessions.reduce((s, x) => s + x.totalAmount, 0) * 100) / 100;
      const payment = t.salaryPayments[0] || null;
      const bonusAmount = payment?.bonusAmount ?? 0;
      const deductionAmount = payment?.deductionAmount ?? 0;
      const totalSalary =
        payment && payment.totalAmount !== undefined
          ? payment.totalAmount
          : Math.max(0, Math.round((baseAmount + bonusAmount - deductionAmount) * 100) / 100);

      return {
        teacherId: t.id,
        identifier: t.identifier,
        fullName: t.fullName,
        phone: t.phone,
        subjects: t.teacherSubjects.map((s) => ({ subject: s.subject, hourlyRate: s.hourlyRate })),
        sessionCount: t.teacherSessions.length,
        totalMinutes,
        totalHours,
        baseAmount,
        bonusAmount,
        deductionAmount,
        totalSalary,
        paymentMethod: payment?.paymentMethod || 'Bank Transfer',
        paymentStatus: payment?.status || 'PENDING',
        paidAt: payment?.paidAt || null,
        referenceNo: payment?.referenceNo || null,
        notes: payment?.notes || '',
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
  bonusAmount: z.coerce.number().min(0).default(0),
  deductionAmount: z.coerce.number().min(0).default(0),
  totalAmountOverride: z.coerce.number().min(0).optional(),
  paymentMethod: z.string().trim().optional().default('Bank Transfer'),
  status: z.enum(['PENDING', 'PAID']).default('PAID'),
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
    const baseAmount = Math.round(sessions.reduce((s, x) => s + x.totalAmount, 0) * 100) / 100;
    const computedNet = Math.max(0, Math.round((baseAmount + data.bonusAmount - data.deductionAmount) * 100) / 100);
    const totalAmount =
      data.totalAmountOverride !== undefined
        ? Math.round(Number(data.totalAmountOverride) * 100) / 100
        : computedNet;

    const paidAt = data.status === 'PAID' ? new Date() : null;

    const payment = await prisma.monthlySalaryPayment.upsert({
      where: { teacherId_year_month: { teacherId: data.teacherId, year: data.year, month: data.month } },
      update: {
        totalMinutes,
        baseAmount,
        bonusAmount: data.bonusAmount,
        deductionAmount: data.deductionAmount,
        totalAmount,
        paymentMethod: data.paymentMethod || 'Bank Transfer',
        status: data.status,
        paidAt,
        referenceNo: data.referenceNo || null,
        notes: data.notes || null,
      },
      create: {
        teacherId: data.teacherId,
        year: data.year,
        month: data.month,
        totalMinutes,
        baseAmount,
        bonusAmount: data.bonusAmount,
        deductionAmount: data.deductionAmount,
        totalAmount,
        paymentMethod: data.paymentMethod || 'Bank Transfer',
        status: data.status,
        paidAt,
        referenceNo: data.referenceNo || null,
        notes: data.notes || null,
      },
    });

    res.json({ payment });
  } catch (err) {
    next(err);
  }
});

// ── Two-Table Official Monthly Payment Sheet (Admin Only, Excel-Editable) ───
router.get('/payment-sheet', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    const now = new Date();
    const year = req.query.year ? Number(req.query.year) : now.getUTCFullYear();
    const month = req.query.month ? Number(req.query.month) : now.getUTCMonth() + 1;
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

    const existing = await prisma.cmsItem.findFirst({
      where: { section: 'payment_sheet', title: key },
    });

    if (!forceRefresh && existing?.meta && typeof existing.meta === 'object') {
      return res.json({ year, month, sheet: existing.meta });
    }

    // Build initial sheet from TeacherSessions grouped by Teacher + Subject + Batch Year
    const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month, 1, 0, 0, 0));
    const batchYears = [year - 1, year, year + 1, year + 2].map(String);

    const teachers = await prisma.user.findMany({
      where: { role: 'TEACHER' },
      orderBy: { fullName: 'asc' },
      include: {
        teacherSubjects: true,
        teacherSessions: {
          where: { status: 'COMPLETED', sessionDate: { gte: startDate, lt: endDate } },
          include: { batch: { select: { year: true } } },
        },
      },
    });

    const rows = [];
    for (const t of teachers) {
      const subjects = t.teacherSubjects.length
        ? t.teacherSubjects
        : [{ subject: 'Physics', hourlyRate: 0 }];
      for (const ts of subjects) {
        const matching = t.teacherSessions.filter((s) => s.subject === ts.subject);
        const batches = {};
        let totalHours = 0;
        let amount = 0;
        for (const yr of batchYears) batches[yr] = 0;
        for (const s of matching) {
          const hrs = Math.round((s.durationMinutes / 60) * 100) / 100;
          const yrKey = String(s.batch?.year || year);
          if (batches[yrKey] === undefined) batches[yrKey] = 0;
          batches[yrKey] = Math.round((batches[yrKey] + hrs) * 100) / 100;
          totalHours = Math.round((totalHours + hrs) * 100) / 100;
          amount = Math.round((amount + s.totalAmount) * 100) / 100;
        }
        rows.push({
          id: `${t.id}-${ts.subject}`,
          teacherName: t.fullName,
          subject: ts.subject,
          batches,
          totalHours,
          hourlyRate: ts.hourlyRate,
          amount,
          certifiedBy: '',
          approvedBy: '',
          receivedBy: '',
        });
      }
    }

    const sheet = {
      title: `Hambantota Zahira College A/L Science Stream — Private Teacher's Monthly Payment Details`,
      batchYears,
      unionContribution: 0,
      note: '',
      table1Rows: rows,
      table2Rows: JSON.parse(JSON.stringify(rows)),
    };

    res.json({ year, month, sheet });
  } catch (err) {
    next(err);
  }
});

router.put('/payment-sheet', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    const year = Number(req.body?.year);
    const month = Number(req.body?.month);
    const sheet = req.body?.sheet;
    if (!year || !month || !sheet) {
      return res.status(400).json({ status: 400, title: 'Invalid Sheet', detail: 'year, month, and sheet are required' });
    }
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const existing = await prisma.cmsItem.findFirst({
      where: { section: 'payment_sheet', title: key },
    });

    if (existing) {
      await prisma.cmsItem.update({
        where: { id: existing.id },
        data: { meta: sheet },
      });
    } else {
      await prisma.cmsItem.create({
        data: { section: 'payment_sheet', title: key, meta: sheet, isPublished: false },
      });
    }
    res.json({ ok: true, sheet });
  } catch (err) {
    next(err);
  }
});

export default router;
