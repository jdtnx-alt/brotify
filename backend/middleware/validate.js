/**
 * validate.js — Middleware genérico para express-validator
 *
 * Uso:
 *   const { body } = require('express-validator');
 *   const { validate } = require('../middleware/validate');
 *
 *   router.post('/ruta', [
 *     body('email').isEmail().withMessage('Email inválido'),
 *     body('password').isLength({ min: 6 }).withMessage('Mínimo 6 caracteres'),
 *     validate
 *   ], handler);
 */

const { validationResult } = require('express-validator');

/**
 * Procesa los errores de validación de express-validator.
 * Si hay errores, responde con 422 y lista de errores descriptivos.
 * Si no hay errores, pasa al siguiente middleware.
 */
function validate(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    // Formatear errores para respuesta clara
    const formatted = errors.array().map(err => ({
      campo: err.path || err.param,
      mensaje: err.msg,
      valorRecibido: err.value
    }));

    return res.status(422).json({
      error: 'Datos de entrada inválidos.',
      errores: formatted
    });
  }

  next();
}

module.exports = { validate };
