import { validationResult } from 'express-validator'

export function validateRequest(req, res, next) {
  const result = validationResult(req)
  if (result.isEmpty()) return next()
  res.status(422).json({
    error: 'Please check the highlighted information.',
    fields: result.array().reduce((fields, item) => ({ ...fields, [item.path]: item.msg }), {}),
  })
}
