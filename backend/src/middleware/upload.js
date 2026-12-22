import fs from 'fs';
import path from 'path';
import multer from 'multer';

const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || './uploads');

for (const sub of ['materials', 'papers', 'cms']) {
  fs.mkdirSync(path.join(UPLOAD_ROOT, sub), { recursive: true });
}

function createDiskStorage(subfolder) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, path.join(UPLOAD_ROOT, subfolder));
    },
    filename: (_req, file, cb) => {
      const safeBase = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
      cb(null, `${Date.now()}-${safeBase}`);
    },
  });
}

function pdfFilter(_req, file, cb) {
  if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
    cb(null, true);
  } else {
    cb(new Error('Only PDF files are allowed'));
  }
}

function imageFilter(_req, file, cb) {
  if (/^image\/(jpeg|jpg|png|webp|gif)$/i.test(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only image files (JPG, PNG, WEBP, GIF) are allowed'));
  }
}

export const uploadMaterialPdf = multer({
  storage: createDiskStorage('materials'),
  fileFilter: pdfFilter,
  limits: { fileSize: 25 * 1024 * 1024 },
});

export const uploadExamPaperPdf = multer({
  storage: createDiskStorage('papers'),
  fileFilter: pdfFilter,
  limits: { fileSize: 25 * 1024 * 1024 },
});

export const uploadCmsImage = multer({
  storage: createDiskStorage('cms'),
  fileFilter: imageFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
});

export { UPLOAD_ROOT };
