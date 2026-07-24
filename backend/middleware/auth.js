const jwt = require('jsonwebtoken');

const authenticate = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Acceso denegado. No se proporcionó un token.' });

  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET);
    req.user = verified;
    next();
  } catch (error) {
    res.status(400).json({ error: 'Token inválido.' });
  }
};

const isOwner = (req, res, next) => {
  if (req.user.role !== 'OWNER') {
    return res.status(403).json({ error: 'Acceso denegado. Se requiere rol de Dueño.' });
  }
  next();
};

const isWorker = (req, res, next) => {
  if (req.user.role !== 'WORKER') {
    return res.status(403).json({ error: 'Acceso denegado. Se requiere rol de Trabajador.' });
  }
  next();
};

const isAdmin = (req, res, next) => {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Acceso denegado. Se requiere rol de Administrador.' });
  }
  next();
};

module.exports = { authenticate, isOwner, isWorker, isAdmin };
