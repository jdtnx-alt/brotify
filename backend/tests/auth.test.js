/**
 * auth.test.js — Tests de integración para endpoints de autenticación
 *
 * Utiliza supertest para hacer peticiones HTTP reales al servidor
 * y verificar que los endpoints responden correctamente.
 *
 * NOTA: Requiere que la base de datos SQLite esté disponible.
 * Usa la misma DB del proyecto (dev.db) en modo test.
 */

const request = require('supertest');
const express = require('express');
const { PrismaClient } = require('@prisma/client');

// Configurar entorno de test
process.env.DATABASE_URL = 'file:./dev.db';
process.env.JWT_SECRET = 'test-secret-for-jest-only-do-not-use-in-production';
process.env.NODE_ENV = 'test';

// Crear app de test (sin el servidor completo para evitar conflicto de puertos)
const cors = require('cors');
const authRoutes = require('../routes/auth');
const { errorHandler } = require('../middleware/errorHandler');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use(errorHandler);

const prisma = new PrismaClient();

// Email único por ejecución de test para evitar conflictos
const uniqueEmail = `test_${Date.now()}@brotify-test.com`;

afterAll(async () => {
  // Limpiar datos de test creados
  try {
    const user = await prisma.user.findUnique({ where: { email: uniqueEmail } });
    if (user) {
      if (user.farmId) {
        await prisma.farm.deleteMany({ where: { ownerId: user.id } });
      }
      await prisma.user.delete({ where: { email: uniqueEmail } });
    }
  } catch (e) {
    // Ignorar errores de limpieza
  }
  await prisma.$disconnect();
});

describe('POST /api/auth/register/owner — Registro de dueño', () => {
  
  test('✅ Registro exitoso con datos válidos', async () => {
    const res = await request(app)
      .post('/api/auth/register/owner')
      .send({
        name: 'Juan Test',
        email: uniqueEmail,
        password: 'password123',
        farmName: 'Finca Test'
      });

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body).toHaveProperty('user');
    expect(res.body.user.role).toBe('OWNER');
    expect(res.body.user).not.toHaveProperty('password');
  });

  test('❌ Fallo al intentar registrar con el mismo email', async () => {
    const res = await request(app)
      .post('/api/auth/register/owner')
      .send({
        name: 'Otro Usuario',
        email: uniqueEmail, // Email ya registrado
        password: 'password123',
        farmName: 'Otra Finca'
      });

    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toContain('registrado');
  });

  test('❌ Validación: email inválido', async () => {
    const res = await request(app)
      .post('/api/auth/register/owner')
      .send({
        name: 'Test',
        email: 'no-es-un-email',
        password: 'password123',
        farmName: 'Test Farm'
      });

    expect(res.statusCode).toBe(422);
    expect(res.body).toHaveProperty('errores');
    expect(res.body.errores.some(e => e.campo === 'email')).toBe(true);
  });

  test('❌ Validación: contraseña muy corta', async () => {
    const res = await request(app)
      .post('/api/auth/register/owner')
      .send({
        name: 'Test',
        email: 'nuevo@test.com',
        password: '123', // Muy corta
        farmName: 'Test Farm'
      });

    expect(res.statusCode).toBe(422);
    expect(res.body).toHaveProperty('errores');
    expect(res.body.errores.some(e => e.campo === 'password')).toBe(true);
  });

  test('❌ Validación: nombre vacío', async () => {
    const res = await request(app)
      .post('/api/auth/register/owner')
      .send({
        name: '',
        email: 'nuevo2@test.com',
        password: 'password123',
        farmName: 'Test Farm'
      });

    expect(res.statusCode).toBe(422);
    expect(res.body).toHaveProperty('errores');
  });
});

describe('POST /api/auth/login — Inicio de sesión', () => {
  
  test('✅ Login exitoso con credenciales correctas', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: uniqueEmail,
        password: 'password123'
      });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user.role).toBe('OWNER');
  });

  test('❌ Login fallido con contraseña incorrecta', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: uniqueEmail,
        password: 'contraseña-incorrecta'
      });

    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  test('❌ Login fallido con email no registrado', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'noexiste@test.com',
        password: 'cualquier'
      });

    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  test('❌ Validación: login sin contraseña', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: uniqueEmail,
        password: ''
      });

    expect(res.statusCode).toBe(422);
    expect(res.body).toHaveProperty('errores');
  });
});

describe('POST /api/auth/forgot-password — Recuperación de contraseña', () => {
  
  test('✅ Solicitud de código para email registrado', async () => {
    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: uniqueEmail });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');
  });

  test('❌ Email no registrado', async () => {
    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'noexiste@test.com' });

    expect(res.statusCode).toBe(404);
    expect(res.body).toHaveProperty('error');
  });

  test('❌ Sin email en el body', async () => {
    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({});

    expect([400, 422]).toContain(res.statusCode);
  });
});
