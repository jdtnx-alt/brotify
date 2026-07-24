require('dotenv').config();
const express = require('express');
const cors = require('cors');

// ── Validación de variables de entorno críticas ──────────────────────────────
const REQUIRED_ENV_VARS = ['JWT_SECRET', 'DATABASE_URL'];
const missing = REQUIRED_ENV_VARS.filter(v => !process.env[v]);
if (missing.length > 0) {
  console.error('❌ ERROR: Faltan variables de entorno requeridas:');
  missing.forEach(v => console.error(`   - ${v}`));
  console.error('   Copia backend/.env.example a backend/.env y configura los valores.');
  process.exit(1);
}

// Advertir sobre claves opcionales pero importantes
if (!process.env.GEMINI_API_KEY) {
  console.warn('⚠️  ADVERTENCIA: GEMINI_API_KEY no está configurada. El módulo de IA no funcionará.');
}
if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
  console.warn('⚠️  ADVERTENCIA: Credenciales de correo no configuradas. Los emails se guardarán en mock-emails.log.');
}
// ─────────────────────────────────────────────────────────────────────────────

const authRoutes = require('./routes/auth');
const farmRoutes = require('./routes/farm');
const iotRoutes = require('./routes/iot');
const aiRoutes = require('./routes/ai');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

// Log incoming requests
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/farm', farmRoutes);
app.use('/api/activities', require('./routes/activities'));
app.use('/api/iot', iotRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/payment', require('./routes/payment'));
app.use('/api/admin', require('./routes/admin'));

// ── Middleware de errores (debe ir AL FINAL, después de las rutas) ────────────
app.use(notFoundHandler);
app.use(errorHandler);
// ─────────────────────────────────────────────────────────────────────────────

// Auto-seeding of global admin
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const bcrypt = require('bcrypt');

async function seedAdmin() {
  try {
    const adminEmail = 'admin@brotify.com';
    const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (!existing) {
      const hashedPassword = await bcrypt.hash('admin-brotify-2026!', 10);
      await prisma.user.create({
        data: {
          name: 'Administrador Global',
          email: adminEmail,
          password: hashedPassword,
          role: 'ADMIN'
        }
      });
      console.log('🤖 Admin seed: Administrador global creado con éxito (admin@brotify.com).');
    }
  } catch (error) {
    console.error('❌ Error al sembrar el usuario Administrador:', error);
  }
}
seedAdmin();

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
});
