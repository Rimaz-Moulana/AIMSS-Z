import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  AI_PROVIDERS,
  getAiConfig,
  maskAiConfig,
  generateAiCompletion,
  parseJsonFromAi,
} from '../lib/aiClient.js';
import { isSubjectAllowedForStream, normalizeSubject } from '../lib/streams.js';

const router = Router();
router.use(requireAuth);

// ── Admin AI Configuration ──────────────────────────────────────────────────
router.get('/config', requireRole('SUPER_ADMIN', 'ADMIN'), async (_req, res, next) => {
  try {
    const cfg = await getAiConfig();
    res.json({ config: maskAiConfig(cfg), providers: AI_PROVIDERS });
  } catch (err) {
    next(err);
  }
});

const configSchema = z.object({
  provider: z.enum(['gemini', 'ollama', 'gpt', 'claude', 'notebook', 'custom']),
  geminiApiKey: z.string().optional(),
  geminiModel: z.string().trim().optional(),
  ollamaBaseUrl: z.string().trim().optional(),
  ollamaModel: z.string().trim().optional(),
  openaiApiKey: z.string().optional(),
  openaiModel: z.string().trim().optional(),
  claudeApiKey: z.string().optional(),
  claudeModel: z.string().trim().optional(),
  notebookEngine: z.enum(['gemini', 'ollama', 'gpt', 'claude', 'custom']).optional(),
  notebookSources: z.string().optional(),
  customBaseUrl: z.string().trim().optional(),
  customApiKey: z.string().optional(),
  customModel: z.string().trim().optional(),
  fallbackToOllama: z.boolean().optional(),
  enableStudentTutor: z.boolean().optional(),
});

router.put('/config', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    const incoming = configSchema.parse(req.body);
    const current = await getAiConfig();

    const pickSecret = (nextVal, oldVal) => {
      if (nextVal === undefined || nextVal.includes('••••')) return oldVal;
      return nextVal.trim();
    };

    const merged = {
      ...current,
      ...incoming,
      geminiApiKey: pickSecret(incoming.geminiApiKey, current.geminiApiKey),
      openaiApiKey: pickSecret(incoming.openaiApiKey, current.openaiApiKey),
      claudeApiKey: pickSecret(incoming.claudeApiKey, current.claudeApiKey),
      customApiKey: pickSecret(incoming.customApiKey, current.customApiKey),
    };

    const existing = await prisma.cmsItem.findFirst({ where: { section: 'ai_config' } });
    if (existing) {
      await prisma.cmsItem.update({
        where: { id: existing.id },
        data: { title: `AI Provider: ${merged.provider}`, meta: merged },
      });
    } else {
      await prisma.cmsItem.create({
        data: { section: 'ai_config', title: `AI Provider: ${merged.provider}`, meta: merged, isPublished: false },
      });
    }

    res.json({ config: maskAiConfig(merged) });
  } catch (err) {
    next(err);
  }
});

router.post('/test', requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res, next) => {
  try {
    const overrideProvider = req.body?.provider;
    const result = await generateAiCompletion({
      systemPrompt: 'You are a concise health-check assistant.',
      userPrompt: 'Reply with exactly: AIMSS-Z AI connection verified.',
      overrideProvider,
    });
    res.json({ ok: true, providerUsed: result.providerUsed, reply: result.text });
  } catch (err) {
    res.status(400).json({ status: 400, title: 'AI Connection Failed', detail: err.message });
  }
});

// ── AI Question Paper & OMR Generator (Teacher / Admin) ─────────────────────
const generateSchema = z.object({
  subject: z.string().trim().min(2),
  topic: z.string().trim().min(2),
  difficulty: z.string().trim().default('G.C.E. A/L Standard'),
  count: z.coerce.number().int().min(1).max(50).default(10),
  language: z.enum(['English', 'Tamil', 'Sinhala']).default('English'),
  overrideProvider: z.enum(['gemini', 'ollama', 'gpt', 'claude', 'notebook', 'custom']).optional(),
  notebookContext: z.string().optional(),
});

router.post('/generate-paper', requireRole('SUPER_ADMIN', 'ADMIN', 'TEACHER'), async (req, res, next) => {
  try {
    const body = generateSchema.parse(req.body);
    const subject = normalizeSubject(body.subject);

    const systemPrompt =
      'You are an expert Sri Lankan G.C.E. Advanced Level (A/L) Science examiner. Return ONLY valid JSON with no extra prose.';
    const userPrompt = `Generate ${body.count} multiple-choice questions for ${subject} on the topic "${body.topic}" at difficulty "${body.difficulty}" in ${body.language}.
Each question must have 5 options (A, B, C, D, E) and 1 correct answer.
Return strict JSON in this exact shape:
{
  "title": "${subject} — ${body.topic} (${body.count} MCQs)",
  "questions": [
    {
      "number": 1,
      "question": "Question text...",
      "options": { "A": "...", "B": "...", "C": "...", "D": "...", "E": "..." },
      "correctAnswer": "A",
      "explanation": "Brief explanation..."
    }
  ]
}`;

    const { text, providerUsed } = await generateAiCompletion({
      systemPrompt,
      userPrompt,
      overrideProvider: body.overrideProvider,
      notebookContext: body.notebookContext,
    });

    const parsed = parseJsonFromAi(text);
    const questions = Array.isArray(parsed?.questions) ? parsed.questions : [];
    const answerKey = questions.map((q) => String(q.correctAnswer || 'A').trim().toUpperCase());

    res.json({
      providerUsed,
      paper: {
        title: parsed?.title || `${subject} — ${body.topic}`,
        subject,
        questions,
        answerKey,
      },
    });
  } catch (err) {
    res.status(400).json({ status: 400, title: 'AI Generation Failed', detail: err.message });
  }
});

// ── Publish AI Paper Directly as OMR Exam ───────────────────────────────────
router.post('/publish-exam', requireRole('SUPER_ADMIN', 'ADMIN', 'TEACHER'), async (req, res, next) => {
  try {
    const schema = z.object({
      batchId: z.string().uuid(),
      title: z.string().trim().min(2),
      subject: z.string().trim().min(2),
      durationMinutes: z.coerce.number().int().min(5).max(300).default(45),
      marksPerCorrect: z.coerce.number().min(0.25).default(1),
      negativeMarks: z.coerce.number().min(0).default(0),
      answerKey: z.array(z.string()).min(1),
      description: z.string().optional().default('AI-generated OMR practice exam'),
    });
    const body = schema.parse(req.body);
    const now = new Date();
    const closes = new Date(now.getTime() + 7 * 24 * 3600 * 1000);

    const exam = await prisma.exam.create({
      data: {
        batchId: body.batchId,
        title: body.title,
        subject: normalizeSubject(body.subject),
        description: body.description,
        durationMinutes: body.durationMinutes,
        totalQuestions: body.answerKey.length,
        marksPerCorrect: body.marksPerCorrect,
        negativeMarks: body.negativeMarks,
        answerKey: body.answerKey.map((k) => String(k).trim().toUpperCase()),
        opensAt: now,
        closesAt: closes,
        isPublished: true,
      },
    });
    res.status(201).json({ exam });
  } catch (err) {
    next(err);
  }
});

// ── Student AI Study Tutor (Stream-Scoped) ──────────────────────────────────
router.post('/tutor', async (req, res, next) => {
  try {
    const cfg = await getAiConfig();
    if (!cfg.enableStudentTutor && req.user.role === 'STUDENT') {
      return res.status(403).json({ status: 403, title: 'Disabled', detail: 'AI Study Tutor is disabled by Admin' });
    }

    const { subject, question } = z
      .object({
        subject: z.string().trim().min(2),
        question: z.string().trim().min(3).max(2000),
      })
      .parse(req.body);

    const normalized = normalizeSubject(subject);
    if (
      req.user.role === 'STUDENT' &&
      req.user.effectiveStream &&
      !isSubjectAllowedForStream(req.user.effectiveStream, normalized)
    ) {
      return res.status(403).json({
        status: 403,
        title: 'Forbidden',
        detail: `${normalized} is not in your stream (${req.user.effectiveStream}).`,
      });
    }

    const { text, providerUsed } = await generateAiCompletion({
      systemPrompt: `You are a helpful Sri Lankan G.C.E. A/L ${normalized} tutor for AIMSS@Z (Zahira National School Hambantota). Explain clearly step-by-step.`,
      userPrompt: question,
    });

    res.json({ reply: text, providerUsed });
  } catch (err) {
    res.status(400).json({ status: 400, title: 'AI Tutor Error', detail: err.message });
  }
});

export default router;
