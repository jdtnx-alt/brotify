const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, isAdmin } = require('../middleware/auth');

const prisma = new PrismaClient();
const router = express.Router();

router.use(authenticate, isAdmin);

// GET /farms - List all farms
router.get('/farms', async (req, res) => {
  try {
    const farms = await prisma.farm.findMany({
      include: {
        owner: {
          select: { id: true, name: true, email: true }
        },
        _count: {
          select: { workers: true, sensors: true, environmentalData: true }
        }
      }
    });
    res.json(farms);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener fincas.' });
  }
});

// GET /users - List all users (owners & workers)
router.get('/users', async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        farmWorker: {
          select: { id: true, name: true }
        },
        farmsOwned: {
          select: { id: true, name: true }
        }
      }
    });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener usuarios.' });
  }
});

// PUT /farms/:id/plan - Change plan for a farm
router.put('/farms/:id/plan', async (req, res) => {
  const { id } = req.params;
  const { plan } = req.body; // 'Cultivo', 'Cafetal', 'Productor'
  if (!['Cultivo', 'Cafetal', 'Productor'].includes(plan)) {
    return res.status(400).json({ error: 'Plan inválido.' });
  }
  try {
    const farm = await prisma.farm.update({
      where: { id },
      data: { plan }
    });
    res.json(farm);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar el plan.' });
  }
});

// DELETE /farms/:id - Delete a farm and all its cascade dependencies
router.delete('/farms/:id', async (req, res) => {
  const { id } = req.params;
  try {
    // 1. Delete associated alerts
    await prisma.alert.deleteMany({ where: { farmId: id } });
    
    // 2. Delete associated environmental data
    await prisma.environmentalData.deleteMany({ where: { farmId: id } });

    // 3. Delete associated sensors
    await prisma.sensor.deleteMany({ where: { farmId: id } });

    // 4. Delete associated invitation codes
    await prisma.invitationCode.deleteMany({ where: { farmId: id } });

    // 5. Delete associated activities
    await prisma.activity.deleteMany({ where: { farmId: id } });

    // 6. Delete associated recommendations
    await prisma.recommendation.deleteMany({ where: { farmId: id } });

    // 7. Delete associated reports
    await prisma.report.deleteMany({ where: { farmId: id } });

    // 8. Desvincular trabajadores
    await prisma.user.updateMany({
      where: { farmId: id },
      data: { farmId: null }
    });

    // 9. Delete the farm itself
    await prisma.farm.delete({ where: { id } });

    res.json({ success: true, message: 'Finca eliminada correctamente.' });
  } catch (error) {
    console.error('Error al eliminar finca:', error);
    res.status(500).json({ error: 'Error al eliminar la finca.' });
  }
});

// DELETE /users/:id - Delete a user
router.delete('/users/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    if (user.role === 'ADMIN') {
      return res.status(400).json({ error: 'No se puede eliminar al Administrador Global.' });
    }

    // Si es OWNER, debemos cambiar el ownerId de sus fincas o eliminar sus fincas.
    if (user.role === 'OWNER') {
      const farms = await prisma.farm.findMany({ where: { ownerId: id } });
      for (const farm of farms) {
        // Cascade delete farm data
        await prisma.alert.deleteMany({ where: { farmId: farm.id } });
        await prisma.environmentalData.deleteMany({ where: { farmId: farm.id } });
        await prisma.sensor.deleteMany({ where: { farmId: farm.id } });
        await prisma.invitationCode.deleteMany({ where: { farmId: farm.id } });
        await prisma.activity.deleteMany({ where: { farmId: farm.id } });
        await prisma.recommendation.deleteMany({ where: { farmId: farm.id } });
        await prisma.report.deleteMany({ where: { farmId: farm.id } });
        await prisma.user.updateMany({
          where: { farmId: farm.id },
          data: { farmId: null }
        });
        await prisma.farm.delete({ where: { id: farm.id } });
      }
    }

    // Delete user
    await prisma.user.delete({ where: { id } });

    res.json({ success: true, message: 'Usuario eliminado correctamente.' });
  } catch (error) {
    console.error('Error al eliminar usuario:', error);
    res.status(500).json({ error: 'Error al eliminar el usuario.' });
  }
});

module.exports = router;
