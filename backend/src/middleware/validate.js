const { validationResult, param } = require('express-validator');
const { HttpError } = require('../utils/errors');

function check(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = result.array({ onlyFirstError: true }).map((e) => ({ field: e.path, message: e.msg }));
  // Remove any file multer already wrote for a request that is being rejected.
  if (req.file) require('fs').rm(req.file.path, { force: true }, () => {});
  throw new HttpError(422, errors[0].message, errors);
}

const validate = (rules) => [...rules, check];
const idParam = (name = 'id') => validate([param(name).isInt({ min: 1 }).withMessage('Invalid id.')]);

module.exports = { validate, idParam };
