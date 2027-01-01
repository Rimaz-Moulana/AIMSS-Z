import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import {
  signAccessToken,
  generateRefreshToken,
  hashToken,
  getRefreshExpiryDate,
} from '../lib/jwt.js';
import { requireAuth } from '../middleware/auth.js';
import { DEFAULT_MODULE_ACCESS, resolveEffectiveModules } from '../lib/modules.js';

const router = Router();

const loginSchema = z.object({
  identifier: z.string().trim().min(2, 'Identifier is required'),
  password: z.string().min(4, 'Password is required'),
  deviceId: z.string().trim().max(128).optional(),
  deviceName: z.string().trim().max(128).optional(),
});

router.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { identifier: { equals: body.identifier, mode: 'insensitive' } },
          { email: { equals: body.identifier, mode: 'insensitive' } },
        ],
      },
      include: { batch: true },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        type: 'https://httpstatuses.com/401',
        title: 'Invalid Credentials',
        status: 401,
        detail: 'Invalid username/student ID or password.',
      });
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({
        type: 'https://httpstatuses.com/401',
        title: 'Invalid Credentials',
        status: 401,
        detail: 'Invalid username/student ID or password.',
      });
    }

    // Enforce 2-device limit for students
    const deviceId = body.deviceId || 'default-web-device';
    const deviceName = body.deviceName || req.headers['user-agent']?.slice(0, 80) || 'Web Browser';

    if (user.role === 'STUDENT') {
      const existingDevices = await prisma.userDevice.findMany({
        where: { userId: user.id },
        orderBy: { lastSeenAt: 'asc' },
      });
      const alreadyRegistered = existingDevices.find((d) => d.deviceId === deviceId);

      if (!alreadyRegistered && existingDevices.length >= user.maxDevices) {
        return res.status(403).json({
          type: 'https://httpstatuses.com/403',
          title: 'Device Limit Reached',
          status: 403,
          detail: `Maximum ${user.maxDevices} devices allowed per student. Ask your teacher/admin to reset your devices.`,
        });
      }

      await prisma.userDevice.upsert({
        where: { userId_deviceId: { userId: user.id, deviceId } },
        update: { lastSeenAt: new Date(), deviceName },
        create: { userId: user.id, deviceId, deviceName },
      });
    }

    const accessToken = signAccessToken(user);
    const refreshToken = generateRefreshToken();

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        deviceId,
        expiresAt: getRefreshExpiryDate(),
      },
    });

    const moduleItem = await prisma.cmsItem.findFirst({ where: { section: 'module_access' } });
    const globalModules = moduleItem?.meta && typeof moduleItem.meta === 'object' ? moduleItem.meta : DEFAULT_MODULE_ACCESS;
    const effectiveModules = resolveEffectiveModules(globalModules, user);

    res.json({
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        identifier: user.identifier,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        batchId: user.batchId,
        batchName: user.batch?.name || null,
        packageTier: user.packageTier || 'GLOBAL',
        featureOverrides: user.featureOverrides || {},
        effectiveModules,
      },
    });
  } catch (err) {
    next(err);
  }
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = refreshSchema.parse(req.body);
    const tokenHash = hashToken(refreshToken);

    const record = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { include: { batch: true } } },
    });

    if (!record || record.revokedAt || record.expiresAt < new Date() || !record.user.isActive) {
      return res.status(401).json({
        type: 'https://httpstatuses.com/401',
        title: 'Unauthorized',
        status: 401,
        detail: 'Refresh token is invalid or expired',
      });
    }

    const newRefreshToken = generateRefreshToken();
    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: record.id },
        data: { revokedAt: new Date() },
      }),
      prisma.refreshToken.create({
        data: {
          userId: record.userId,
          tokenHash: hashToken(newRefreshToken),
          deviceId: record.deviceId,
          expiresAt: getRefreshExpiryDate(),
        },
      }),
    ]);

    const accessToken = signAccessToken(record.user);

    res.json({
      accessToken,
      refreshToken: newRefreshToken,
      user: {
        id: record.user.id,
        identifier: record.user.identifier,
        email: record.user.email,
        fullName: record.user.fullName,
        role: record.user.role,
        batchId: record.user.batchId,
        batchName: record.user.batch?.name || null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const refreshToken = req.body?.refreshToken;
    if (refreshToken) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: hashToken(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const [user, moduleItem] = await Promise.all([
      prisma.user.findUnique({
        where: { id: req.user.id },
        select: {
          id: true,
          identifier: true,
          email: true,
          fullName: true,
          phone: true,
          parentPhone: true,
          role: true,
          batchId: true,
          maxDevices: true,
          packageTier: true,
          featureOverrides: true,
          batch: { select: { id: true, name: true, stream: true, year: true } },
          devices: { select: { id: true, deviceName: true, lastSeenAt: true } },
        },
      }),
      prisma.cmsItem.findFirst({ where: { section: 'module_access' } }),
    ]);
    const globalModules = moduleItem?.meta && typeof moduleItem.meta === 'object' ? moduleItem.meta : DEFAULT_MODULE_ACCESS;
    const effectiveModules = user ? resolveEffectiveModules(globalModules, user) : DEFAULT_MODULE_ACCESS.modules;
    res.json({ user: user ? { ...user, effectiveModules } : null });
  } catch (err) {
    next(err);
  }
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(4),
  newPassword: z.string().min(6),
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const body = changePasswordSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const valid = await bcrypt.compare(body.currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({
        type: 'https://httpstatuses.com/400',
        title: 'Invalid Password',
        status: 400,
        detail: 'Current password is incorrect',
      });
    }
    const passwordHash = await bcrypt.hash(body.newPassword, 10);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
