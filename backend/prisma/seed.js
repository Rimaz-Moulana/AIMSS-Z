import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const adminIdentifier = process.env.ADMIN_IDENTIFIER || 'superadmin@zahirascienceunion.org';
  const adminPassword = process.env.ADMIN_PASSWORD || 'SuperAdmin@2026';

  const adminHash = await bcrypt.hash(adminPassword, 10);
  await prisma.user.upsert({
    where: { identifier: adminIdentifier },
    update: { role: 'SUPER_ADMIN' },
    create: {
      identifier: adminIdentifier,
      email: adminIdentifier,
      fullName: 'AIMSS@Z Super Admin',
      passwordHash: adminHash,
      role: 'SUPER_ADMIN',
      maxDevices: 10,
    },
  });

  const physBatch = await prisma.batch.upsert({
    where: { name: '2026 A/L Physical Science' },
    update: {},
    create: {
      name: '2026 A/L Physical Science',
      stream: 'Physical Science',
      year: 2026,
      description: 'Combined Mathematics, Physics, and Chemistry Tamil medium batch.',
    },
  });

  const bioBatch = await prisma.batch.upsert({
    where: { name: '2026 A/L Biological Science' },
    update: {},
    create: {
      name: '2026 A/L Biological Science',
      stream: 'Biological Science',
      year: 2026,
      description: 'Biology, Physics, and Chemistry Tamil medium batch.',
    },
  });

  const studentHash = await bcrypt.hash('Student@12345', 10);
  await prisma.user.upsert({
    where: { identifier: 'AIMSS-2026-0001' },
    update: { stream: 'Physical Science' },
    create: {
      identifier: 'AIMSS-2026-0001',
      fullName: 'Mohamed Aadhil',
      phone: '0771234567',
      parentPhone: '0712345678',
      passwordHash: studentHash,
      role: 'STUDENT',
      stream: 'Physical Science',
      batchId: physBatch.id,
    },
  });

  await prisma.user.upsert({
    where: { identifier: 'AIMSS-2026-0002' },
    update: { stream: 'Biological Science' },
    create: {
      identifier: 'AIMSS-2026-0002',
      fullName: 'Fathima Nusra',
      phone: '0779876543',
      parentPhone: '0718765432',
      passwordHash: studentHash,
      role: 'STUDENT',
      stream: 'Biological Science',
      batchId: bioBatch.id,
    },
  });

  const teacherHash = await bcrypt.hash('Teacher@12345', 10);
  const demoTeacher = await prisma.user.upsert({
    where: { identifier: 'TEACHER-01' },
    update: {},
    create: {
      identifier: 'TEACHER-01',
      email: 'teacher01@zahirascienceunion.org',
      fullName: 'Mr. M.I.M. Inshaf',
      phone: '0775551234',
      passwordHash: teacherHash,
      role: 'TEACHER',
      maxDevices: 5,
      teacherSubjects: {
        create: [
          { subject: 'Physics', hourlyRate: 2500 },
          { subject: 'Combined Maths', hourlyRate: 2800 },
        ],
      },
    },
  });

  const existingSessions = await prisma.teacherSession.count();
  if (existingSessions === 0) {
    const today = new Date();
    await prisma.teacherSession.createMany({
      data: [
        {
          teacherId: demoTeacher.id,
          batchId: physBatch.id,
          subject: 'Physics',
          topic: 'Mechanics & Vectors',
          sessionDate: today,
          startTime: '08:30',
          endTime: '11:00',
          durationMinutes: 150,
          hourlyRate: 2500,
          totalAmount: 6250,
          status: 'COMPLETED',
        },
        {
          teacherId: demoTeacher.id,
          batchId: physBatch.id,
          subject: 'Combined Maths',
          topic: 'Quadratic Functions',
          sessionDate: today,
          startTime: '14:00',
          endTime: '16:00',
          durationMinutes: 120,
          hourlyRate: 2800,
          totalAmount: 5600,
          status: 'COMPLETED',
        },
      ],
    });
  }

  const existingVideos = await prisma.videoLesson.count();
  if (existingVideos === 0) {
    await prisma.videoLesson.createMany({
      data: [
        {
          batchId: physBatch.id,
          subject: 'Physics',
          title: 'Mechanics — Unit 01: Measurements & Vectors',
          description: 'Foundational lecture on dimensional analysis, vernier calipers, and vector resolution.',
          youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          orderIndex: 1,
        },
        {
          batchId: physBatch.id,
          subject: 'Combined Mathematics',
          title: 'Pure Maths — Quadratic Functions & Inequalities',
          description: 'Complete walkthrough of past paper problems on quadratic equations.',
          youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          orderIndex: 2,
        },
        {
          batchId: bioBatch.id,
          subject: 'Biology',
          title: 'Cell Biology — Structure & Organelles',
          description: 'Detailed Tamil medium revision on prokaryotic and eukaryotic cell structures.',
          youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          orderIndex: 1,
        },
      ],
    });
  }

  const existingCms = await prisma.cmsItem.count();
  if (existingCms === 0) {
    await prisma.cmsItem.createMany({
      data: [
        {
          section: 'announcement',
          title: '2026 A/L Science Stream Intake Open',
          description: 'Free admission and classes for Tamil medium Physical & Biological Science students at Zahira National School Hambantota.',
          orderIndex: 1,
        },
      ],
    });
  }

  const existingTestimonials = await prisma.cmsItem.count({ where: { section: 'testimonial' } });
  if (existingTestimonials === 0) {
    await prisma.cmsItem.createMany({
      data: [
        {
          section: 'testimonial',
          title: 'Mohamed Aadhil',
          subtitle: '2025 A/L Physical Science • Engineering Entrant',
          description: 'AIMSS@Z provided free seminars, past paper discussions, and online OMR exams that boosted my confidence for A/L Physics and Combined Maths.',
          imageUrl: '/images/testimonials/student-1.jpg',
          orderIndex: 1,
          isPublished: true,
        },
        {
          section: 'testimonial',
          title: 'Fathima Nusra',
          subtitle: '2025 A/L Biological Science • Medical Entrant',
          description: 'The dedicated teachers and structured study materials in Tamil medium helped me stay on track throughout the academic year.',
          imageUrl: '/images/testimonials/student-2.jpg',
          orderIndex: 2,
          isPublished: true,
        },
        {
          section: 'testimonial',
          title: 'Ahamed Rifkan',
          subtitle: '2026 A/L Physical Science Batch',
          description: 'Having Physics, Chemistry, and Combined Maths notes plus recorded video lessons in one portal made daily revision effortless.',
          imageUrl: '/images/testimonials/student-3.jpg',
          orderIndex: 3,
          isPublished: true,
        },
        {
          section: 'testimonial',
          title: 'Zainab Farhan',
          subtitle: '2026 A/L Biological Science Batch',
          description: 'Timed practice exams and instant analytics showed me exactly which Biology and Chemistry topics needed extra focus.',
          imageUrl: '/images/testimonials/student-4.jpg',
          orderIndex: 4,
          isPublished: true,
        },
      ],
    });
  }

  console.log('Seed completed: Admin, 2 Batches, 2 Demo Students, Video Lessons, CMS announcement & 4 Testimonials.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
