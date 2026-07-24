const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const { PrismaClient } = require('@prisma/client');
const { authenticate, isOwner, isWorker } = require('../middleware/auth');
const { sendResetCodeEmail } = require('../utils/email');
const { generateHistoricalData } = require('../utils/seedHelper');
const { validate } = require('../middleware/validate');
const prisma = new PrismaClient();
const router = express.Router();

// ── Reglas de validación reutilizables ──────────────────────────────────────
const emailRule = body('email')
  .trim()
  .isEmail().withMessage('Debes proporcionar un correo electrónico válido.')
  .normalizeEmail();

const passwordRule = (field = 'password') =>
  body(field)
    .isLength({ min: 6 }).withMessage('La contraseña debe tener al menos 6 caracteres.')
    .isLength({ max: 128 }).withMessage('La contraseña no puede superar los 128 caracteres.');

const nameRule = body('name')
  .trim()
  .notEmpty().withMessage('El nombre es requerido.')
  .isLength({ max: 100 }).withMessage('El nombre no puede superar los 100 caracteres.');

const farmNameRule = body('farmName')
  .trim()
  .notEmpty().withMessage('El nombre de la finca es requerido.')
  .isLength({ max: 100 }).withMessage('El nombre de la finca no puede superar los 100 caracteres.');
// ─────────────────────────────────────────────────────────────────────────────

// Register Owner
router.post('/register/owner', [
  nameRule,
  emailRule,
  passwordRule('password'),
  farmNameRule,
  validate
], async (req, res) => {
  const { name, email, password, farmName } = req.body;
  try {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) return res.status(400).json({ error: 'El correo ya está registrado.' });

    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Using interactive transaction to create User and Farm
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, email, password: hashedPassword, role: 'OWNER' }
      });

      const farm = await tx.farm.create({
        data: { name: farmName, ownerId: user.id }
      });

      // Update user with farmId
      await tx.user.update({
        where: { id: user.id },
        data: { farmId: farm.id }
      });

      // Seed initial historical data (24 hours)
      await tx.environmentalData.createMany({
        data: generateHistoricalData(farm.id, 24)
      });

      return { user, farm };
    });

    const token = jwt.sign(
      { id: result.user.id, role: result.user.role, farmId: result.farm.id },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({ 
      message: 'Dueño y finca registrados exitosamente.',
      token,
      user: { 
        id: result.user.id, 
        name: result.user.name, 
        role: result.user.role, 
        farmId: result.farm.id,
        farmsOwned: [result.farm]
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al registrar el dueño.' });
  }
});

// Register Worker via Invitation Code
router.post('/register/worker', [
  nameRule,
  emailRule,
  passwordRule('password'),
  body('code').trim().notEmpty().withMessage('El código de invitación es requerido.'),
  validate
], async (req, res) => {
  const { name, email, password, code } = req.body;
  try {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) return res.status(400).json({ error: 'El correo ya está registrado.' });

    const invitation = await prisma.invitationCode.findUnique({ 
      where: { code },
      include: { farm: { include: { workers: true } } }
    });
    if (!invitation || invitation.status !== 'Activo') {
      return res.status(400).json({ error: 'Código de invitación inválido o expirado.' });
    }

    // RF80: Impedir exceder límites de trabajadores
    const farm = invitation.farm;
    const workerCount = farm.workers.length;
    let limit = 0;
    if (farm.plan === 'Cultivo') limit = 2;
    else if (farm.plan === 'Cafetal') limit = 15;
    else if (farm.plan === 'Productor') limit = Infinity;

    if (workerCount >= limit) {
      return res.status(400).json({ error: `La finca ha alcanzado el límite de trabajadores para el plan ${farm.plan} (${limit}).` });
    }

    if (invitation.expiresAt && new Date() > invitation.expiresAt) {
       // Auto expire
       await prisma.invitationCode.update({ where: { id: invitation.id }, data: { status: 'Expirado' } });
       return res.status(400).json({ error: 'El código de invitación ha expirado.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, email, password: hashedPassword, role: 'WORKER', farmId: invitation.farmId }
      });

      await tx.invitationCode.update({
        where: { id: invitation.id },
        data: { status: 'Utilizado' }
      });
    });

    const user = await prisma.user.findUnique({ where: { email } });
    const token = jwt.sign(
      { id: user.id, role: user.role, farmId: user.farmId },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({ 
      message: 'Trabajador registrado exitosamente.',
      token,
      user: { id: user.id, name: user.name, role: user.role, farmId: user.farmId }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al registrar el trabajador.' });
  }
});

// Login
router.post('/login', [
  emailRule,
  body('password').notEmpty().withMessage('La contraseña es requerida.'),
  validate
], async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(400).json({ error: 'Credenciales inválidas.' });

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) return res.status(400).json({ error: 'Credenciales inválidas.' });

    const userWithFarms = await prisma.user.findUnique({
      where: { id: user.id },
      include: { farmsOwned: true }
    });

    const token = jwt.sign(
      { id: user.id, role: user.role, farmId: user.farmId },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({ 
      token, 
      user: { 
        id: user.id, 
        name: user.name, 
        role: user.role, 
        farmId: user.farmId,
        farmsOwned: userWithFarms.farmsOwned
      } 
    });
  } catch (error) {
    res.status(500).json({ error: 'Error al iniciar sesión.' });
  }
});

// RF79: Switch active farm (for Owners with multiple farms)
router.post('/switch-farm/:id', authenticate, isOwner, async (req, res) => {
  const { id } = req.params;
  try {
    const farm = await prisma.farm.findFirst({
      where: { id, ownerId: req.user.id }
    });
    if (!farm) return res.status(403).json({ error: 'No tienes permisos sobre esta finca.' });

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { farmId: id }
    });

    const token = jwt.sign(
      { id: user.id, role: user.role, farmId: id },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({ token, user });
  } catch (error) {
    res.status(500).json({ error: 'Error al cambiar de finca.' });
  }
});

// Vincular una cuenta de trabajador existente a una finca mediante código
router.post('/link-worker-farm', authenticate, isWorker, async (req, res) => {
  const { code } = req.body;

  if (!code || !code.trim()) {
    return res.status(400).json({ error: 'Debes ingresar un código de invitación.' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    if (user.farmId) {
      return res.status(400).json({ error: 'Ya estás vinculado a una finca.' });
    }

    const invitation = await prisma.invitationCode.findUnique({
      where: { code: code.trim().toUpperCase() },
      include: { farm: { include: { workers: true } } }
    });

    if (!invitation || invitation.status !== 'Activo') {
      return res.status(400).json({ error: 'Código de invitación inválido o expirado.' });
    }

    if (invitation.expiresAt && new Date() > invitation.expiresAt) {
      await prisma.invitationCode.update({
        where: { id: invitation.id },
        data: { status: 'Expirado' }
      });
      return res.status(400).json({ error: 'El código de invitación ha expirado.' });
    }

    const farm = invitation.farm;
    const workerCount = farm.workers.length;
    let limit = 0;
    if (farm.plan === 'Cultivo') limit = 2;
    else if (farm.plan === 'Cafetal') limit = 15;
    else if (farm.plan === 'Productor') limit = Infinity;

    if (workerCount >= limit) {
      return res.status(400).json({ error: `La finca ha alcanzado el límite de trabajadores para el plan ${farm.plan} (${limit}).` });
    }

    const updatedUser = await prisma.$transaction(async (tx) => {
      const linkedUser = await tx.user.update({
        where: { id: user.id },
        data: { farmId: invitation.farmId }
      });

      await tx.invitationCode.update({
        where: { id: invitation.id },
        data: { status: 'Utilizado' }
      });

      return linkedUser;
    });

    const token = jwt.sign(
      { id: updatedUser.id, role: updatedUser.role, farmId: updatedUser.farmId },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      message: 'Finca vinculada exitosamente.',
      token,
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        role: updatedUser.role,
        farmId: updatedUser.farmId
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al vincular la finca.' });
  }
});

// Cambiar contraseña (usuario autenticado)
router.post('/change-password', authenticate, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Debes proporcionar la contraseña actual y la nueva.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
  }
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) return res.status(400).json({ error: 'La contraseña actual es incorrecta.' });

    const hashed = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({ where: { id: req.user.id }, data: { password: hashed } });
    res.json({ message: 'Contraseña actualizada correctamente.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al cambiar la contraseña.' });
  }
});

// 1. Solicitar código de recuperación (Forgot Password)
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Debes proporcionar un correo electrónico.' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(404).json({ error: 'El correo no está registrado.' });
    }

    // Generar código de 6 dígitos
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutos de validez

    // Actualizar usuario
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetCode: code,
        resetCodeExpires: expires,
        resetCodeSentAt: new Date(),
        resetCodeCount: 1 // Primer envío (inicial)
      }
    });

    // Enviar código (mock)
    sendResetCodeEmail(email, code);

    res.json({ message: 'Código de recuperación enviado exitosamente.' });
  } catch (error) {
    console.error('Error in forgot-password:', error);
    res.status(500).json({ error: 'Error al procesar la solicitud de recuperación.' });
  }
});

// 2. Reenviar código (Resend Code)
router.post('/resend-code', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Debes proporcionar un correo electrónico.' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(404).json({ error: 'El correo no está registrado.' });
    }

    if (!user.resetCodeCount || user.resetCodeCount === 0) {
      return res.status(400).json({ error: 'No hay un flujo de recuperación activo para este usuario.' });
    }

    const now = new Date();

    if (user.resetCodeCount === 1) {
      // Primer reenvío (segundo código en total)
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const expires = new Date(now.getTime() + 15 * 60 * 1000);

      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetCode: code,
          resetCodeExpires: expires,
          resetCodeSentAt: now,
          resetCodeCount: 2
        }
      });

      sendResetCodeEmail(email, code);
      return res.json({ message: 'Código reenviado exitosamente.' });
    }

    if (user.resetCodeCount === 2) {
      // Segundo reenvío (tercer código en total). Requiere cooldown de 5 minutos.
      const sentAt = new Date(user.resetCodeSentAt);
      const diffMs = now.getTime() - sentAt.getTime();
      const diffMins = diffMs / (1000 * 60);

      if (diffMins < 5) {
        const remainingSeconds = Math.ceil(300 - (diffMs / 1000));
        return res.status(400).json({ 
          error: `Debes esperar 5 minutos para reenviar el código.`,
          cooldownRemaining: remainingSeconds
        });
      }

      // Proceder con el segundo reenvío (3er código)
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const expires = new Date(now.getTime() + 15 * 60 * 1000);

      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetCode: code,
          resetCodeExpires: expires,
          resetCodeSentAt: now,
          resetCodeCount: 3
        }
      });

      sendResetCodeEmail(email, code);
      return res.json({ message: 'Código reenviado exitosamente. Este es el último reenvío disponible.' });
    }

    // Si ya tiene 3 o más envíos
    return res.status(400).json({ error: 'Has alcanzado el límite máximo de envíos de código.' });
  } catch (error) {
    console.error('Error in resend-code:', error);
    res.status(500).json({ error: 'Error al reenviar el código.' });
  }
});

// 3. Verificar código (Verify Reset Code)
router.post('/verify-reset-code', async (req, res) => {
  const { email, code } = req.body;
  if (!email || !code) {
    return res.status(400).json({ error: 'Debes proporcionar el correo y el código.' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(404).json({ error: 'El correo no está registrado.' });
    }

    if (!user.resetCode || user.resetCode !== code) {
      return res.status(400).json({ error: 'El código introducido es incorrecto.' });
    }

    const now = new Date();
    if (user.resetCodeExpires && now > new Date(user.resetCodeExpires)) {
      return res.status(400).json({ error: 'El código ha expirado. Por favor, solicita uno nuevo.' });
    }

    res.json({ message: 'Código verificado correctamente.' });
  } catch (error) {
    console.error('Error in verify-reset-code:', error);
    res.status(500).json({ error: 'Error al verificar el código.' });
  }
});

// 4. Restablecer contraseña (Reset Password)
router.post('/reset-password', async (req, res) => {
  const { email, code, newPassword } = req.body;
  if (!email || !code || !newPassword) {
    return res.status(400).json({ error: 'Debes proporcionar correo, código y nueva contraseña.' });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(404).json({ error: 'El correo no está registrado.' });
    }

    if (!user.resetCode || user.resetCode !== code) {
      return res.status(400).json({ error: 'El código introducido es incorrecto.' });
    }

    const now = new Date();
    if (user.resetCodeExpires && now > new Date(user.resetCodeExpires)) {
      return res.status(400).json({ error: 'El código ha expirado. Por favor, solicita uno nuevo.' });
    }

    // Todo correcto, actualizar contraseña y limpiar campos de reset
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetCode: null,
        resetCodeExpires: null,
        resetCodeSentAt: null,
        resetCodeCount: 0
      }
    });

    res.json({ message: 'Contraseña restablecida exitosamente.' });
  } catch (error) {
    console.error('Error in reset-password:', error);
    res.status(500).json({ error: 'Error al restablecer la contraseña.' });
  }
});

module.exports = router;
