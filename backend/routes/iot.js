const express = require('express');
const { body, param } = require('express-validator');
const { PrismaClient } = require('@prisma/client');
const { validate } = require('../middleware/validate');
const prisma = new PrismaClient();
const router = express.Router();

/**
 * Calcula la severidad de una alerta basándose en qué tan lejos está del umbral.
 * - critical: más de 5 unidades fuera del rango
 * - warning: dentro de las primeras 5 unidades fuera del rango
 */
function calcSeverity(value, threshold, isMin) {
  const diff = isMin ? threshold - value : value - threshold;
  return diff > 5 ? 'critical' : 'warning';
}

// Endpoint para recibir datos del ESP32/Arduino (RNF01)
// Autenticación mediante deviceToken del sensor registrado
router.post('/data', [
  body('farmId').notEmpty().withMessage('farmId es requerido.'),
  body('temperature')
    .isFloat({ min: -50, max: 80 })
    .withMessage('Temperatura debe estar entre -50°C y 80°C.'),
  body('humidity')
    .isFloat({ min: 0, max: 100 })
    .withMessage('Humedad debe estar entre 0% y 100%.'),
  body('precipitation')
    .optional()
    .isFloat({ min: 0, max: 500 })
    .withMessage('Precipitación debe estar entre 0 y 500 mm.'),
  validate
], async (req, res) => {
  const { farmId, temperature, humidity, precipitation, sensorId, deviceToken } = req.body;

  try {
    const farm = await prisma.farm.findUnique({ where: { id: farmId } });
    if (!farm) {
      return res.status(404).json({ error: 'Finca no encontrada.' });
    }

    // ── Autenticación del dispositivo IoT ────────────────────────────────────
    // Si se proporciona sensorId, verificar que el deviceToken corresponde
    if (sensorId) {
      const sensor = await prisma.sensor.findUnique({ where: { id: sensorId } });
      if (!sensor || sensor.farmId !== farmId) {
        return res.status(404).json({ error: 'Sensor no encontrado para esta finca.' });
      }
      // Verificar token solo si el sensor tiene uno asignado y se proporcionó uno
      if (sensor.deviceToken && deviceToken && sensor.deviceToken !== deviceToken) {
        return res.status(401).json({ error: 'Token de dispositivo inválido.' });
      }
    }
    // ─────────────────────────────────────────────────────────────────────────

    // 1. Guardar el dato ambiental
    const environmentalData = await prisma.environmentalData.create({
      data: {
        farmId,
        sensorId: sensorId || null,
        temperature,
        humidity,
        precipitation: precipitation || 0
      }
    });

    // 2. Verificar umbrales y generar alertas con severidad
    const alertsToCreate = [];

    if (farm.minTemp !== null && temperature < farm.minTemp) {
      alertsToCreate.push({
        farmId, type: 'Temperatura Baja', value: temperature,
        message: `Temperatura (${temperature}°C) por debajo del mínimo (${farm.minTemp}°C)`,
        severity: calcSeverity(temperature, farm.minTemp, true)
      });
    }
    if (farm.maxTemp !== null && temperature > farm.maxTemp) {
      alertsToCreate.push({
        farmId, type: 'Temperatura Alta', value: temperature,
        message: `Temperatura (${temperature}°C) por encima del máximo (${farm.maxTemp}°C)`,
        severity: calcSeverity(temperature, farm.maxTemp, false)
      });
    }
    if (farm.minHum !== null && humidity < farm.minHum) {
      alertsToCreate.push({
        farmId, type: 'Humedad Baja', value: humidity,
        message: `Humedad (${humidity}%) por debajo del mínimo (${farm.minHum}%)`,
        severity: calcSeverity(humidity, farm.minHum, true)
      });
    }
    if (farm.maxHum !== null && humidity > farm.maxHum) {
      alertsToCreate.push({
        farmId, type: 'Humedad Alta', value: humidity,
        message: `Humedad (${humidity}%) por encima del máximo (${farm.maxHum}%)`,
        severity: calcSeverity(humidity, farm.maxHum, false)
      });
    }

    if (alertsToCreate.length > 0) {
      // Evitar duplicados: solo crear si no hay una alerta del mismo tipo sin leer en los últimos 30 minutos
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
      const filteredAlerts = [];
      for (const alert of alertsToCreate) {
        const existing = await prisma.alert.findFirst({
          where: {
            farmId: alert.farmId,
            type: alert.type,
            isRead: false,
            createdAt: { gte: thirtyMinutesAgo }
          }
        });
        if (!existing) filteredAlerts.push(alert);
      }
      if (filteredAlerts.length > 0) {
        await prisma.alert.createMany({ data: filteredAlerts });
      }
    }

    // 3. Si los valores están dentro del rango, marcar alertas previas sin resolver como resueltas
    const alertTypesInRange = [];
    if (farm.minTemp !== null && farm.maxTemp !== null &&
        temperature >= farm.minTemp && temperature <= farm.maxTemp) {
      alertTypesInRange.push('Temperatura Baja', 'Temperatura Alta');
    }
    if (farm.minHum !== null && farm.maxHum !== null &&
        humidity >= farm.minHum && humidity <= farm.maxHum) {
      alertTypesInRange.push('Humedad Baja', 'Humedad Alta');
    }
    if (alertTypesInRange.length > 0) {
      await prisma.alert.updateMany({
        where: {
          farmId,
          type: { in: alertTypesInRange },
          resolvedAt: null,
          isRead: false
        },
        data: { resolvedAt: new Date() }
      });
    }

    res.status(201).json({
      message: 'Datos recibidos y procesados correctamente',
      alertsGenerated: alertsToCreate.length
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
});

// Endpoint para Exportar Historial a CSV (RF26)
router.get('/export/:farmId', async (req, res) => {
  const { farmId } = req.params;
  const { startDate, endDate } = req.query;

  try {
    const farm = await prisma.farm.findUnique({ where: { id: farmId } });
    if (!farm) return res.status(404).json({ error: 'Finca no encontrada.' });

    // RF77: Restringir exportación CSV a Cafetal y Productor
    if (farm.plan === 'Cultivo') {
      return res.status(403).json({ error: 'La exportación de datos en formato CSV solo está disponible para los planes Cafetal y Productor.' });
    }

    const filters = { farmId };
    if (startDate && endDate) {
      filters.timestamp = {
        gte: new Date(startDate),
        lte: new Date(endDate)
      };
    }

    const data = await prisma.environmentalData.findMany({
      where: filters,
      orderBy: { timestamp: 'desc' }
    });

    // Crear CSV
    const header = 'fecha_hora,temperatura,humedad,precipitacion,origen\n';
    const rows = data.map(d => `${d.timestamp.toISOString()},${d.temperature},${d.humidity},${d.precipitation},ESP32`);
    const csv = header + rows.join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=historial_${farmId}.csv`);
    res.status(200).send(csv);

  } catch (error) {
    res.status(500).json({ error: 'Error al generar la exportación.' });
  }
});

// Endpoint para obtener historial para graficas
router.get('/history/:farmId', async (req, res) => {
  try {
    const data = await prisma.environmentalData.findMany({
      where: { farmId: req.params.farmId },
      orderBy: { timestamp: 'desc' },
      take: 100
    });
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener historial' });
  }
});


// RF13: Obtener alertas de la finca
router.get('/alerts/:farmId', async (req, res) => {
  try {
    const alerts = await prisma.alert.findMany({
      where: { farmId: req.params.farmId },
      orderBy: { createdAt: 'desc' }
    });
    res.json(alerts);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener alertas' });
  }
});

// RF16: Marcar alerta individual como leída
router.put('/alerts/:id/read', async (req, res) => {
  try {
    const alert = await prisma.alert.update({
      where: { id: req.params.id },
      data: { isRead: true }
    });
    res.json(alert);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar alerta' });
  }
});

// RF16: Marcar TODAS las alertas como leídas
router.put('/alerts/read-all', async (req, res) => {
  const { farmId } = req.body;
  try {
    await prisma.alert.updateMany({
      where: { farmId, isRead: false },
      data: { isRead: true }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar alertas' });
  }
});

module.exports = router;
