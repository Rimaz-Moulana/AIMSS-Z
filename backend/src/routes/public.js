import { Router } from 'express';
import fs from 'fs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ALLOWED_STREAMS } from '../lib/streams.js';

const router = Router();

router.get('/cms', async (_req, res, next) => {
  try {
    const items = await prisma.cmsItem.findMany({
      where: { isPublished: true },
      orderBy: [{ orderIndex: 'asc' }, { createdAt: 'desc' }],
    });

    const grouped = {};
    for (const item of items) {
      if (!grouped[item.section]) grouped[item.section] = [];
      grouped[item.section].push(item);
    }

    const freeMaterials = await prisma.studyMaterial.findMany({
      where: { isPublic: true },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        subject: true,
        description: true,
        fileName: true,
        fileSize: true,
        createdAt: true,
      },
    });

    res.json({ cms: grouped, freeMaterials });
  } catch (err) {
    next(err);
  }
});

router.get('/materials/:id/download', async (req, res, next) => {
  try {
    const material = await prisma.studyMaterial.findUnique({
      where: { id: req.params.id },
    });
    if (!material || !material.isPublic) {
      return res.status(404).json({
        type: 'https://httpstatuses.com/404',
        title: 'Not Found',
        status: 404,
        detail: 'Public study material not found',
      });
    }
    if (!fs.existsSync(material.filePath)) {
      return res.status(404).json({
        type: 'https://httpstatuses.com/404',
        title: 'File Missing',
        status: 404,
        detail: 'PDF file is not available on disk',
      });
    }
    res.download(material.filePath, material.fileName);
  } catch (err) {
    next(err);
  }
});

const enrollSchema = z.object({
  studentName: z.string().trim().min(2),
  age: z.coerce.number().int().min(14).max(25),
  gender: z.string().trim().min(1),
  parentPhone: z.string().trim().min(9).max(20),
  mathsResult: z.string().trim().min(1),
  scienceResult: z.string().trim().min(1),
  englishResult: z.string().trim().min(1),
  fatherOccupation: z.string().trim().min(2),
  stream: z.enum([ALLOWED_STREAMS[0], ALLOWED_STREAMS[1]]),
  previousSchool: z.string().trim().min(2),
  address: z.string().trim().optional().default(''),
});

router.post('/enroll', async (req, res, next) => {
  try {
    const data = enrollSchema.parse(req.body);
    const submission = await prisma.enrollmentSubmission.create({ data });
    res.status(201).json({ submission });
  } catch (err) {
    next(err);
  }
});

const donorSchema = z.object({
  name: z.string().trim().min(2),
  phone: z.string().trim().min(9).max(20),
  email: z.string().trim().email().optional().or(z.literal('')),
  organization: z.string().trim().optional().default(''),
  donationType: z.string().trim().min(2),
  amount: z.string().trim().optional().default(''),
  message: z.string().trim().optional().default(''),
});

router.post('/donate', async (req, res, next) => {
  try {
    const data = donorSchema.parse(req.body);
    const submission = await prisma.donorSubmission.create({
      data: { ...data, email: data.email || null },
    });
    res.status(201).json({ submission });
  } catch (err) {
    next(err);
  }
});

const contactSchema = z.object({
  name: z.string().trim().min(2),
  phone: z.string().trim().optional().default(''),
  email: z.string().trim().email().optional().or(z.literal('')),
  subject: z.string().trim().min(2),
  message: z.string().trim().min(5),
});

router.post('/contact', async (req, res, next) => {
  try {
    const data = contactSchema.parse(req.body);
    const submission = await prisma.contactSubmission.create({
      data: { ...data, email: data.email || null },
    });
    res.status(201).json({ submission });
  } catch (err) {
    next(err);
  }
});

const DEFAULT_APPEARANCE = {
  presetName: 'AIMSS@Z Classic',
  primaryColor: '#004d4d',
  secondaryColor: '#800000',
  accentColor: '#ffd700',
  defaultTheme: 'light',
  brandName: 'AIMSS@Z',
};

router.get('/appearance', async (_req, res, next) => {
  try {
    const item = await prisma.cmsItem.findFirst({
      where: { section: 'appearance' },
      orderBy: { updatedAt: 'desc' },
    });
    const appearance = item?.meta && typeof item.meta === 'object'
      ? { ...DEFAULT_APPEARANCE, ...item.meta }
      : DEFAULT_APPEARANCE;
    res.json({ appearance });
  } catch (err) {
    next(err);
  }
});

export default router;
