const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { HttpError } = require('../utils/errors');

const ROOT = path.resolve(__dirname, '../../uploads');
const DIRS = { resumes: path.join(ROOT, 'resumes'), logos: path.join(ROOT, 'logos') };
Object.values(DIRS).forEach((d) => fs.mkdirSync(d, { recursive: true }));

// The first bytes of a file must match its extension, so a renamed file is refused.
const SIGNATURES = {
  '.pdf': [[0x25, 0x50, 0x44, 0x46]],
  '.doc': [[0xd0, 0xcf, 0x11, 0xe0]],
  '.docx': [[0x50, 0x4b, 0x03, 0x04]],
  '.png': [[0x89, 0x50, 0x4e, 0x47]],
  '.jpg': [[0xff, 0xd8, 0xff]],
  '.jpeg': [[0xff, 0xd8, 0xff]],
  '.webp': [[0x52, 0x49, 0x46, 0x46]],
};

function uploader(field, dir, extensions, maxMb) {
  const handle = multer({
    storage: multer.diskStorage({
      destination: DIRS[dir],
      filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
    }),
    limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
      const ok = extensions.includes(path.extname(file.originalname).toLowerCase());
      cb(ok ? null : new HttpError(422, `Allowed file types: ${extensions.join(', ')}`), ok);
    },
  }).single(field);

  return [handle, (req, res, next) => {
    if (!req.file) return next();
    const head = Buffer.alloc(4);
    const fd = fs.openSync(req.file.path, 'r');
    fs.readSync(fd, head, 0, 4, 0);
    fs.closeSync(fd);
    const sigs = SIGNATURES[path.extname(req.file.filename)];
    if (!sigs.some((s) => s.every((byte, i) => head[i] === byte))) {
      fs.rmSync(req.file.path, { force: true });
      throw new HttpError(422, 'The file content does not match its extension.');
    }
    // Browsers send UTF-8 names which multer reads as latin1.
    req.file.originalname = Buffer.from(req.file.originalname, 'latin1').toString('utf8').slice(-200);
    next();
  }];
}

const removeFile = (dir, name) => name && fs.rmSync(path.join(DIRS[dir], path.basename(name)), { force: true });

module.exports = {
  DIRS,
  removeFile,
  resumeUpload: uploader('resume', 'resumes', ['.pdf', '.doc', '.docx'], 5),
  logoUpload: uploader('logo', 'logos', ['.png', '.jpg', '.jpeg', '.webp'], 2),
};
