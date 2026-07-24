const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, isOwner } = require('../middleware/auth');
const { generateHistoricalData } = require('../utils/seedHelper');
const prisma = new PrismaClient();
const router = express.Router();

// RF53: Ver trabajadores vinculados a la finca
router.get('/workers', authenticate, isOwner, async (req, res) => {
  try {
    const workers = await prisma.user.findMany({
      where: { farmId: req.user.farmId, role: 'WORKER' }
    });
    res.json(workers);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener trabajadores' });
  }
});

// RF54: Eliminar/desvincular trabajador
router.delete('/workers/:id', authenticate, isOwner, async (req, res) => {
  try {
    await prisma.user.update({
      where: { id: req.params.id },
      data: { farmId: null }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Error al desvincular trabajador' });
  }
});

// RF79: Obtener todas las fincas del dueño
router.get('/all', authenticate, isOwner, async (req, res) => {
  try {
    const farms = await prisma.farm.findMany({
      where: { ownerId: req.user.id }
    });
    res.json(farms);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener fincas' });
  }
});

// RF79: Crear nueva finca (solo plan Productor)
router.post('/', authenticate, isOwner, async (req, res) => {
  const { name } = req.body;
  try {
    // Verificar si el dueño ya tiene fincas y su plan
    const farms = await prisma.farm.findMany({ where: { ownerId: req.user.id } });
    const firstFarm = farms[0]; // El plan se rige por la primera finca o por una suscripción global (aquí por finca)

    if (firstFarm.plan !== 'Productor') {
      return res.status(403).json({ error: 'Solo el plan Productor permite administrar múltiples fincas.' });
    }

    const newFarm = await prisma.farm.create({
      data: { name, ownerId: req.user.id, plan: 'Productor' }
    });

    // Seed initial historical data (24 hours)
    await prisma.environmentalData.createMany({
      data: generateHistoricalData(newFarm.id, 24)
    });

    // Update user's active farmId in the database
    await prisma.user.update({
      where: { id: req.user.id },
      data: { farmId: newFarm.id }
    });

    res.json(newFarm);
  } catch (error) {
    res.status(500).json({ error: 'Error al crear la finca' });
  }
});

// Obtener datos de la finca del dueño logueado
router.get('/', authenticate, isOwner, async (req, res) => {
  try {
    const farm = await prisma.farm.findUnique({
      where: { id: req.user.farmId },
      include: {
        workers: true,
        invitationCodes: true,
        sensors: true,
        activities: { include: { worker: true } }
      }
    });
    res.json(farm);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener la finca' });
  }
});

// Actualizar configuración
router.put('/config', authenticate, isOwner, async (req, res) => {
  const {
    name, payRatePerHour, payRatePerKg, paymentFrequency,
    minTemp, maxTemp, minHum, maxHum,
    priceRiego, priceFertilizacion, priceFumigacion, pricePoda, priceMantenimiento,
    priceChapeo, priceControlBroca, priceControlRoya, priceManejoSombra,
    priceSiembra, priceBeneficioHumedo, priceSecado, priceAbonada
  } = req.body;
  try {
    const farm = await prisma.farm.update({
      where: { id: req.user.farmId },
      data: {
        name, payRatePerHour, payRatePerKg, paymentFrequency: 'diario',
        minTemp, maxTemp, minHum, maxHum,
        priceRiego, priceFertilizacion, priceFumigacion, pricePoda, priceMantenimiento,
        priceChapeo, priceControlBroca, priceControlRoya, priceManejoSombra,
        priceSiembra, priceBeneficioHumedo, priceSecado, priceAbonada
      }
    });
    res.json(farm);
  } catch (error) {
    console.error('Error in PUT /config:', error);
    res.status(500).json({ error: 'Error al actualizar la configuración de la finca.' });
  }
});

// RF85: Cambiar de plan de suscripción
router.put('/plan', authenticate, isOwner, async (req, res) => {
  const { plan } = req.body; // Cultivo, Cafetal, Productor
  try {
    const farm = await prisma.farm.update({
      where: { id: req.user.farmId },
      data: { plan }
    });
    res.json(farm);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar el plan' });
  }
});

// RF72-74: Gestión de Sensores
router.get('/sensors', authenticate, isOwner, async (req, res) => {
  try {
    const sensors = await prisma.sensor.findMany({
      where: { farmId: req.user.farmId }
    });
    res.json(sensors);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener sensores' });
  }
});

router.post('/sensors', authenticate, isOwner, async (req, res) => {
  const { name } = req.body;
  try {
    const farm = await prisma.farm.findUnique({
      where: { id: req.user.farmId },
      include: { sensors: true }
    });

    let limit = 0;
    if (farm.plan === 'Cultivo') limit = 3;
    else if (farm.plan === 'Cafetal') limit = 10;
    else if (farm.plan === 'Productor') limit = Infinity;

    if (farm.sensors.length >= limit) {
      return res.status(403).json({
        error: `Has alcanzado el límite de sensores para el plan ${farm.plan} (${limit}).`,
        code: 'LIMIT_EXCEEDED',
        limit,
        current: farm.sensors.length,
        plan: farm.plan
      });
    }

    const sensor = await prisma.sensor.create({
      data: { name, farmId: req.user.farmId }
    });
    // Devolver el sensor con su deviceToken para que pueda configurarse en el dispositivo
    res.json(sensor);
  } catch (error) {
    res.status(500).json({ error: 'Error al registrar sensor' });
  }
});

router.delete('/sensors/:id', authenticate, isOwner, async (req, res) => {
  try {
    await prisma.sensor.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar sensor' });
  }
});

// Generar código de invitación (RF09/55) - Ahora con validación de límite RF80
router.post('/codes', authenticate, isOwner, async (req, res) => {
  try {
    const farm = await prisma.farm.findUnique({
      where: { id: req.user.farmId },
      include: { workers: true }
    });

    let limit = 0;
    if (farm.plan === 'Cultivo') limit = 2;
    else if (farm.plan === 'Cafetal') limit = 15;
    else if (farm.plan === 'Productor') limit = Infinity;

    if (farm.workers.length >= limit) {
      return res.status(403).json({
        error: `Has alcanzado el límite de trabajadores para el plan demo ${farm.plan} (${limit}).`,
        code: 'LIMIT_EXCEEDED',
        limit,
        current: farm.workers.length,
        plan: farm.plan
      });
    }

    const code = `AT-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const invitation = await prisma.invitationCode.create({
      data: { code, farmId: req.user.farmId }
    });
    res.json(invitation);
  } catch (error) {
    res.status(500).json({ error: 'Error al generar código' });
  }
});

// Eliminar código
router.delete('/codes/:id', authenticate, isOwner, async (req, res) => {
  try {
    await prisma.invitationCode.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar código' });
  }
});

// Obtener datos del farm para el trabajador (RF20/21: su propio farmId)
router.get('/info', authenticate, async (req, res) => {
  try {
    if (!req.user.farmId) {
      return res.json(null);
    }

    const farm = await prisma.farm.findUnique({
      where: { id: req.user.farmId }
    });
    res.json(farm);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener info de finca' });
  }
});

module.exports = router;
