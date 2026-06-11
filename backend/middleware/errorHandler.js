/**
 * errorHandler.js — Middleware global de manejo de errores
 *
 * Debe registrarse ÚLTIMO en index.js después de todas las rutas.
 * Estandariza todas las respuestas de error en formato JSON consistente.
 */

const isDev = process.env.NODE_ENV !== 'production';

/**
 * Middleware de 4 argumentos que Express reconoce como handler de errores.
 */
function errorHandler(err, req, res, next) {
  // Timestamp para logging interno
  const timestamp = new Date().toISOString();

  // Determinar el código de estado HTTP
  const statusCode = err.statusCode || err.status || 500;

  // Construir mensaje amigable
  const message = err.message || 'Error interno del servidor.';

  // Log en consola con contexto (siempre, incluso en producción)
  console.error(`[${timestamp}] ERROR ${statusCode} — ${req.method} ${req.url}`);
  console.error(`  Mensaje: ${message}`);
  if (isDev && err.stack) {
    console.error(`  Stack: ${err.stack}`);
  }

  // Respuesta JSON estandarizada
  const response = {
    error: message,
    status: statusCode,
    timestamp,
    path: req.url,
  };

  // En desarrollo, incluir el stack para debugging más fácil
  if (isDev && err.stack) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
}

/**
 * Middleware para rutas no encontradas (404).
 * Registrar antes del errorHandler.
 */
function notFoundHandler(req, res, next) {
  const err = new Error(`Ruta no encontrada: ${req.method} ${req.url}`);
  err.statusCode = 404;
  next(err);
}

module.exports = { errorHandler, notFoundHandler };
