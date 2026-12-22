import { Router } from 'express';
import fs from 'fs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ALLOWED_STREAMS } from '../lib/streams.js';

const router = Router();

const DEFAULT_SITE_CONFIG = {
  brandName: 'AIMSS@Z',
  logo1Url: '/images/zahira.jpg',
  logo2Url: '/images/aims.jpg',
  navLinks: [
    { name: 'Home', href: '/' },
    { name: 'About Us', href: '/about' },
    { name: 'Activities', href: '/activities' },
    { name: 'Future Plans', href: '/future-plans' },
    { name: 'Gallery', href: '/gallery' },
    { name: 'Contact', href: '/contact' },
  ],
  welcomeTitle: 'Welcome to AIMSS@Z',
  welcomeLead: 'The Association for Improvement of Mathematics and Science Streams at Zahira National School Hambantota.',
  welcomeBody: 'Formed by a dedicated group of alumni, we strive to transform our school into a center of excellence for Advanced Level Physical and Biological Science streams.',
  missionText: 'Transforming our school into a center for learning Advanced Level Physical Sciences and Biological sciences streams for Tamil medium students in Hambantota district.',
  visionText: 'Development of the knowledge, skills and attitudes of the Tamil medium students who are studying in the A/L section and providing guidance to plan their future and creating a better society through educating them.',
  footerDescription: 'Transforming Zahira National School into a center for excellence in Science education.',
  footerAddress: 'Zahira National School, Hambantota, Sri Lanka',
  footerEmail: 'zahirascienceunio@gmail.com',
  footerPhone: '+94 772254522',
  facebookUrl: 'https://www.facebook.com/share/187iZDm2rB/',
  copyrightText: 'AIMSS@Z. All rights reserved.',
};

router.get('/cms', async (_req, res, next) => {
  try {
    const items = await prisma.cmsItem.findMany({
      where: { isPublished: true },
      orderBy: [{ orderIndex: 'asc' }, { createdAt: 'desc' }],
    });

    const grouped = {};
    let siteConfig = { ...DEFAULT_SITE_CONFIG };
    for (const item of items) {
      if (item.section === 'site_config' && item.meta && typeof item.meta === 'object') {
        siteConfig = { ...siteConfig, ...item.meta };
        continue;
      }
      if (item.section === 'appearance') continue;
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

    res.json({ cms: grouped, siteConfig, freeMaterials });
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
  lightBgColor: '#f8f9fa',
  lightTextColor: '#333333',
  darkBgColor: '#1a1a1a',
  darkTextColor: '#e0e0e0',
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
