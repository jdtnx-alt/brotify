const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, isOwner } = require('../middleware/auth');
const prisma = new PrismaClient();
const router = express.Router();

// Helper to calculate total registered coffee in current month for a given farm
async function getMonthlyCoffeeWeight(farmId) {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const endOfMonth = new Date(startOfMonth);
  endOfMonth.setMonth(endOfMonth.getMonth() + 1);
  endOfMonth.setDate(0);
  endOfMonth.setHours(23, 59, 59, 999);

  const activities = await prisma.activity.findMany({
    where: {
      farmId: farmId,
      type: 'Recolección de café',
      date: {
        gte: startOfMonth,
        lte: endOfMonth
      }
    }
  });

  return activities.reduce((sum, act) => sum + (act.amountCollectedKg || 0), 0);
}

// Mapa: tipo de actividad -> campo de precio en Farm
const PRICE_FIELD_MAP = {
  'Riego':                    'priceRiego',
  'Fertilización':            'priceFertilizacion',
  'Fumigación':               'priceFumigacion',
  'Poda':                     'pricePoda',
  'Mantenimiento':            'priceMantenimiento',
  'Chapeo / Control de malezas': 'priceChapeo',
  'Control de broca':         'priceControlBroca',
  'Control de roya':          'priceControlRoya',
  'Manejo de sombra':         'priceManejoSombra',
  'Siembra / Resiembra':      'priceSiembra',
  'Beneficio húmedo':         'priceBeneficioHumedo',
  'Secado del café':          'priceSecado',
  'Abonada / Compostaje':     'priceAbonada',
};

function calcValue(type, farm, durationHours, amountCollectedKg) {
  if (type === 'Recolección de café') {
    return (parseFloat(amountCollectedKg) || 0) * (farm.payRatePerKg || 0);
  }
  const priceField = PRICE_FIELD_MAP[type];
  const rate = priceField ? (farm[priceField] || 0) : (farm.payRatePerHour || 0);
  return (parseFloat(durationHours) || 0) * rate;
}

// --- RUTAS ESPECÍFICAS (Deben ir antes de las parametrizadas si comparten prefijo) ---

// Obtener resumen de pagos pendientes agrupado por trabajador (Owner)
router.get('/payments/pending', authenticate, isOwner, async (req, res) => {
  try {
    const activities = await prisma.activity.findMany({
      where: { farmId: req.user.farmId, isCompleted: true, paymentStatus: 'pendiente' },
      include: { worker: true },
      orderBy: { date: 'desc' }
    });
    res.json(activities);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener pagos pendientes' });
  }
});

// Obtener historial de pagos realizados (Owner)
router.get('/payments/history', authenticate, isOwner, async (req, res) => {
  try {
    const activities = await prisma.activity.findMany({
      where: { farmId: req.user.farmId, paymentStatus: 'pagado' },
      include: { worker: true },
      orderBy: { paidAt: 'desc' }
    });
    res.json(activities);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener historial de pagos' });
  }
});

// Dueño ve reportes de sus trabajadores
router.get('/reports', authenticate, isOwner, async (req, res) => {
  try {
    const reports = await prisma.report.findMany({
      where: { farmId: req.user.farmId },
      include: { worker: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener reportes' });
  }
});

// Obtener historial de pagos del propio trabajador (Worker)
router.get('/my-payments', authenticate, async (req, res) => {
  try {
    const activities = await prisma.activity.findMany({
      where: { workerId: req.user.id, isCompleted: true },
      include: { farm: true },
      orderBy: { date: 'desc' }
    });
    res.json(activities);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener pagos del trabajador' });
  }
});

// --- RUTAS GENERALES ---

// Obtener actividades (Owner ve todas, Worker solo las suyas)
router.get('/', authenticate, async (req, res) => {
  try {
    if (!req.user.farmId) {
      return res.json([]);
    }

    const farm = await prisma.farm.findUnique({ where: { id: req.user.farmId } });
    if (!farm) {
      return res.status(404).json({ error: 'Finca no encontrada.' });
    }

    let where = req.user.role === 'OWNER'
      ? { farmId: req.user.farmId }
      : { farmId: req.user.farmId, workerId: req.user.id };

    if (farm.plan === 'Cultivo') {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      sevenDaysAgo.setHours(0, 0, 0, 0);
      where.date = {
        gte: sevenDaysAgo
      };
    }

    const activities = await prisma.activity.findMany({
      where,
      include: { worker: true, dailyCoffeeRecords: true },
      orderBy: { date: 'desc' }
    });
    res.json(activities);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener actividades' });
  }
});

// Crear actividad (solo Owner) — calcula automáticamente el valor
router.post('/', authenticate, isOwner, async (req, res) => {
  const { type, description, workerId, date, endDate, isUntilCompletion, startTime, durationHours, hoursPerDay, amountCollectedKg } = req.body;
  try {
    const farm = await prisma.farm.findUnique({ where: { id: req.user.farmId } });

    if (farm.plan === 'Cultivo' && type === 'Recolección de café') {
      const currentKg = await getMonthlyCoffeeWeight(req.user.farmId);
      const newKg = parseFloat(amountCollectedKg) || 0;
      if (currentKg + newKg > 150) {
        return res.status(403).json({
          error: `Has alcanzado el límite de recolección de café (150 kg al mes) para el plan demo ${farm.plan}. Actualmente tienes ${currentKg.toFixed(1)} kg registrados en este mes.`,
          code: 'LIMIT_EXCEEDED',
          limit: 150,
          current: currentKg,
          plan: farm.plan
        });
      }
    }
    
    // Validar que todos los precios estén asignados (mayores a cero)
    const priceFields = [
      'payRatePerKg',
      'priceRiego',
      'priceFertilizacion',
      'priceFumigacion',
      'pricePoda',
      'priceMantenimiento',
      'priceChapeo',
      'priceControlBroca',
      'priceControlRoya',
      'priceManejoSombra',
      'priceSiembra',
      'priceBeneficioHumedo',
      'priceSecado',
      'priceAbonada'
    ];
    const hasUnassigned = priceFields.some(field => !farm[field] || farm[field] <= 0);
    if (hasUnassigned) {
      return res.status(400).json({ error: 'No se puede crear la actividad. Debe asignar todos los precios de la finca en Configuración primero.' });
    }

    let finalDurationHours = durationHours ? parseFloat(durationHours) : null;
    let calculatedEndDate = endDate ? new Date(endDate) : null;
    const finalHoursPerDay = hoursPerDay ? parseFloat(hoursPerDay) : null;
    const isUntilComp = !!isUntilCompletion;

    if (!isUntilComp && date && endDate && finalHoursPerDay) {
      const start = new Date(date);
      const end = new Date(endDate);
      start.setHours(0,0,0,0);
      end.setHours(0,0,0,0);
      const diffTime = Math.abs(end - start);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      finalDurationHours = diffDays * finalHoursPerDay;
    }

    const calculatedValue = calcValue(type, farm, finalDurationHours, amountCollectedKg);

    const activity = await prisma.activity.create({
      data: {
        type,
        description: description || '',
        workerId,
        farmId: req.user.farmId,
        date: new Date(date),
        endDate: isUntilComp ? null : calculatedEndDate,
        isUntilCompletion: isUntilComp,
        hoursPerDay: finalHoursPerDay,
        startTime: startTime || '',
        durationHours: finalDurationHours,
        amountCollectedKg: amountCollectedKg ? parseFloat(amountCollectedKg) : null,
        calculatedValue,
      },
      include: { worker: true, dailyCoffeeRecords: true }
    });
    res.json(activity);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear actividad' });
  }
});

// Trabajador reporta un problema
router.post('/report', authenticate, async (req, res) => {
  const { message } = req.body;
  try {
    const report = await prisma.report.create({
      data: { farmId: req.user.farmId, workerId: req.user.id, message },
      include: { worker: true }
    });
    res.json(report);
  } catch (error) {
    res.status(500).json({ error: 'Error al enviar reporte' });
  }
});

// --- RUTAS PARAMETRIZADAS ---

// Marcar actividad como completada (Worker)
router.put('/:id/complete', authenticate, async (req, res) => {
  try {
    const existing = await prisma.activity.findUnique({
      where: { id: req.params.id },
      include: { farm: true }
    });
    if (!existing) {
      return res.status(404).json({ error: 'Actividad no encontrada' });
    }

    let updateData = { isCompleted: true };

    if (existing.isUntilCompletion) {
      const completionDate = new Date();
      updateData.endDate = completionDate;
      if (existing.hoursPerDay) {
        const start = new Date(existing.date);
        const end = new Date(completionDate);
        start.setHours(0,0,0,0);
        end.setHours(0,0,0,0);
        const diffTime = Math.abs(end - start);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
        const finalHours = diffDays * existing.hoursPerDay;
        updateData.durationHours = finalHours;
        updateData.calculatedValue = calcValue(existing.type, existing.farm, finalHours, existing.amountCollectedKg);
      }
    }

    const activity = await prisma.activity.update({
      where: { id: req.params.id },
      data: updateData,
      include: { worker: true, dailyCoffeeRecords: true }
    });
    res.json(activity);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar actividad' });
  }
});

// Marcar actividad individual como pagada (Owner)
router.put('/:id/pay', authenticate, isOwner, async (req, res) => {
  try {
    const activity = await prisma.activity.update({
      where: { id: req.params.id },
      data: { paymentStatus: 'pagado', paidAt: new Date() },
      include: { worker: true }
    });
    res.json(activity);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al marcar como pagado' });
  }
});

// Eliminar actividad (Owner)
router.delete('/:id', authenticate, isOwner, async (req, res) => {
  try {
    const activity = await prisma.activity.findUnique({
      where: { id: req.params.id }
    });
    if (!activity || activity.farmId !== req.user.farmId) {
      return res.status(404).json({ error: 'Actividad no encontrada' });
    }
    await prisma.activity.delete({
      where: { id: req.params.id }
    });
    res.json({ message: 'Actividad eliminada con éxito' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar actividad' });
  }
});

// Actualizar peso recolectado para una actividad (Owner)
router.put('/:id/weight', authenticate, isOwner, async (req, res) => {
  const { amountCollectedKg } = req.body;
  try {
    const activity = await prisma.activity.findUnique({
      where: { id: req.params.id }
    });
    if (!activity || activity.farmId !== req.user.farmId) {
      return res.status(404).json({ error: 'Actividad no encontrada' });
    }
    if (activity.type !== 'Recolección de café') {
      return res.status(400).json({ error: 'Solo se puede registrar peso para recolección de café' });
    }

    const farm = await prisma.farm.findUnique({ where: { id: req.user.farmId } });
    if (farm.plan === 'Cultivo') {
      const currentKg = await getMonthlyCoffeeWeight(req.user.farmId);
      const oldKg = activity.amountCollectedKg || 0;
      const newKg = parseFloat(amountCollectedKg) || 0;
      if (currentKg - oldKg + newKg > 150) {
        return res.status(403).json({
          error: `Has alcanzado el límite de recolección de café (150 kg al mes) para el plan demo ${farm.plan}. Actualmente tienes ${currentKg.toFixed(1)} kg registrados en este mes.`,
          code: 'LIMIT_EXCEEDED',
          limit: 150,
          current: currentKg,
          plan: farm.plan
        });
      }
    }

    const kg = parseFloat(amountCollectedKg) || 0;
    const calculatedValue = kg * (farm.payRatePerKg || 0);

    const updatedActivity = await prisma.activity.update({
      where: { id: req.params.id },
      data: {
        amountCollectedKg: kg,
        calculatedValue
      },
      include: { worker: true, dailyCoffeeRecords: true }
    });
    res.json(updatedActivity);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar el peso' });
  }
});

// Registrar peso diario de recolección de café (Owner)
router.post('/:id/daily-coffee', authenticate, isOwner, async (req, res) => {
  const { amountCollectedKg, date } = req.body;
  const parsedKg = parseFloat(amountCollectedKg);
  if (isNaN(parsedKg) || parsedKg < 0) {
    return res.status(400).json({ error: 'Por favor ingrese un peso válido mayor o igual a 0' });
  }

  try {
    const activity = await prisma.activity.findUnique({
      where: { id: req.params.id },
      include: { farm: true }
    });

    if (!activity || activity.farmId !== req.user.farmId) {
      return res.status(404).json({ error: 'Actividad no encontrada' });
    }
    if (activity.type !== 'Recolección de café') {
      return res.status(400).json({ error: 'Solo se puede registrar recolección diaria para recolección de café' });
    }

    if (activity.farm.plan === 'Cultivo') {
      const currentKg = await getMonthlyCoffeeWeight(req.user.farmId);
      const addedKg = parsedKg || 0;
      if (currentKg + addedKg > 150) {
        return res.status(403).json({
          error: `Has alcanzado el límite de recolección de café (150 kg al mes) para el plan demo ${activity.farm.plan}. Actualmente tienes ${currentKg.toFixed(1)} kg registrados en este mes.`,
          code: 'LIMIT_EXCEEDED',
          limit: 150,
          current: currentKg,
          plan: activity.farm.plan
        });
      }
    }

    // Crear el registro diario
    await prisma.dailyCoffeeRecord.create({
      data: {
        activityId: req.params.id,
        amountCollectedKg: parsedKg,
        date: date ? new Date(date) : new Date()
      }
    });

    // Sumar todos los registros diarios
    const allDaily = await prisma.dailyCoffeeRecord.findMany({
      where: { activityId: req.params.id }
    });
    const totalKg = allDaily.reduce((sum, item) => sum + item.amountCollectedKg, 0);

    // Calcular el valor
    const calculatedValue = totalKg * (activity.farm.payRatePerKg || 0);

    const updatedActivity = await prisma.activity.update({
      where: { id: req.params.id },
      data: {
        amountCollectedKg: totalKg,
        calculatedValue
      },
      include: { worker: true, dailyCoffeeRecords: true }
    });

    res.json(updatedActivity);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al registrar la cantidad diaria' });
  }
});

module.exports = router;
