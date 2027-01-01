export const MODULE_KEYS = [
  'students',
  'batches',
  'teachers_salary',
  'videos',
  'materials',
  'exams',
  'analytics',
  'submissions',
  'website',
  'ai_converter',
  'ai_tutor',
];

export const PACKAGE_PRESETS = [
  {
    id: 'NORMAL',
    name: 'Normal',
    summary: 'Core LMS: Students, Batches, Video Lessons & Study Materials',
    modules: {
      students: true,
      batches: true,
      teachers_salary: false,
      videos: true,
      materials: true,
      exams: false,
      analytics: false,
      submissions: true,
      website: false,
      ai_converter: false,
      ai_tutor: false,
    },
  },
  {
    id: 'PREMIUM',
    name: 'Premium',
    summary: 'Everything in Normal + Exams, Analytics, Teachers & Salary, Website CMS',
    modules: {
      students: true,
      batches: true,
      teachers_salary: true,
      videos: true,
      materials: true,
      exams: true,
      analytics: true,
      submissions: true,
      website: true,
      ai_converter: false,
      ai_tutor: false,
    },
  },
  {
    id: 'ENTERPRISE',
    name: 'Enterprise',
    summary: 'Full PhysicsPro-grade suite including AI Paper Generator & Student AI Tutor',
    modules: {
      students: true,
      batches: true,
      teachers_salary: true,
      videos: true,
      materials: true,
      exams: true,
      analytics: true,
      submissions: true,
      website: true,
      ai_converter: true,
      ai_tutor: true,
    },
  },
];

export const DEFAULT_MODULE_ACCESS = {
  packageName: 'Enterprise',
  modules: { ...PACKAGE_PRESETS[2].modules },
};

export function resolveEffectiveModules(globalConfig, user) {
  const baseModules = {
    ...DEFAULT_MODULE_ACCESS.modules,
    ...(globalConfig?.modules || {}),
  };

  if (!user) return baseModules;

  const tier = String(user.packageTier || 'GLOBAL').toUpperCase();
  const preset = PACKAGE_PRESETS.find((p) => p.id === tier);
  const resolved = preset ? { ...preset.modules } : { ...baseModules };

  const overrides = user.featureOverrides && typeof user.featureOverrides === 'object'
    ? user.featureOverrides
    : {};

  for (const key of MODULE_KEYS) {
    if (typeof overrides[key] === 'boolean') {
      resolved[key] = overrides[key];
    }
  }

  return resolved;
}
