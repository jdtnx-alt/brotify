const express = require('express');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const router = express.Router();

// Endpoint para recibir datos del ESP32/Arduino (RNF01)
// Típicamente los dispositivos IoT usan peticiones simples sin tokens complejos
router.post('/data', async (req, res) => {
  const { farmId, temperature, humidity, precipitation } = req.body;

  try {
    if (!farmId || temperature === undefined || humidity === undefined) {
      return res.status(400).json({ error: 'Datos incompletos.' });
    }

    const farm = await prisma.farm.findUnique({ where: { id: farmId } });
    if (!farm) {
      return res.status(404).json({ error: 'Finca no encontrada.' });
    }

    // 1. Guardar el dato ambiental
    const environmentalData = await prisma.environmentalData.create({
      data: {
        farmId,
        sensorId: req.body.sensorId || null,
        temperature,
        humidity,
        precipitation: precipitation || 0
      }
    });

    // 2. Verificar umbrales y generar alertas si es necesario
    const alertsToCreate = [];

    if (farm.minTemp !== null && temperature < farm.minTemp) {
      alertsToCreate.push({ farmId, type: 'Temperatura Baja', value: temperature, message: `Temperatura (${temperature}°C) por debajo del mínimo (${farm.minTemp}°C)` });
    }
    if (farm.maxTemp !== null && temperature > farm.maxTemp) {
      alertsToCreate.push({ farmId, type: 'Temperatura Alta', value: temperature, message: `Temperatura (${temperature}°C) por encima del máximo (${farm.maxTemp}°C)` });
    }
    if (farm.minHum !== null && humidity < farm.minHum) {
      alertsToCreate.push({ farmId, type: 'Humedad Baja', value: humidity, message: `Humedad (${humidity}%) por debajo del mínimo (${farm.minHum}%)` });
    }
    if (farm.maxHum !== null && humidity > farm.maxHum) {
      alertsToCreate.push({ farmId, type: 'Humedad Alta', value: humidity, message: `Humedad (${humidity}%) por encima del máximo (${farm.maxHum}%)` });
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
        alertsToCreate.length = 0;
        filteredAlerts.forEach(a => alertsToCreate.push(a));
      } else {
        alertsToCreate.length = 0; // reset para el response
      }
    }

    res.status(201).json({ message: 'Datos recibidos y procesados correctamente', alertsGenerated: alertsToCreate.length });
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
