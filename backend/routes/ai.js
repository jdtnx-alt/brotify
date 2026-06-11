const express = require('express');
// Nodemon trigger comment to reload newest .env variables
const { PrismaClient } = require('@prisma/client');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { authenticate, isOwner } = require('../middleware/auth');
const prisma = new PrismaClient();
const router = express.Router();

// ── Caché en memoria para recomendaciones ───────────────────────────────────
// { farmId: { text, conditions, timestamp } }
const aiCache = new Map();
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutos

function getCachedRecommendation(farmId, newAvg) {
  const cached = aiCache.get(farmId);
  if (!cached) return null;

  const age = Date.now() - cached.timestamp;
  if (age > CACHE_TTL_MS) {
    aiCache.delete(farmId);
    return null;
  }

  // Si los valores climáticos no cambiaron más de 5%, usar caché
  const tempDiff = Math.abs(newAvg.temp - cached.conditions.temp) / Math.max(cached.conditions.temp, 1);
  const humDiff = Math.abs(newAvg.hum - cached.conditions.hum) / Math.max(cached.conditions.hum, 1);
  const precDiff = Math.abs(newAvg.prec - cached.conditions.prec) / Math.max(cached.conditions.prec, 0.1);

  if (tempDiff < 0.05 && humDiff < 0.05 && precDiff < 0.1) {
    return cached.text;
  }
  return null;
}

/**
 * Respuestas predefinidas para escenarios extremos que no consumen la API de Gemini.
 * Ahorra créditos de API para casos obvios.
 */
function getPresetResponse(avg) {
  const temp = parseFloat(avg.temp);
  const hum = parseFloat(avg.hum);
  const prec = parseFloat(avg.prec);

  if (temp > 34) {
    return '🌡️ Temperatura extremadamente alta detectada (>34°C). Es urgente aplicar riego inmediato para evitar estrés hídrico severo en el cultivo de café. Considera instalar sombrío temporal y regar en las horas más frescas (antes de las 8am o después de las 5pm).';
  }
  if (temp < 10) {
    return '❄️ Temperatura muy baja detectada (<10°C). El café es susceptible a heladas; protege las plantas jóvenes con cobertura vegetal o plástico. Evita aplicar agroquímicos en estas condiciones y espera a que la temperatura supere los 15°C.';
  }
  if (hum > 95) {
    return '💧 Humedad extremadamente alta (>95%). Condiciones ideales para el desarrollo de enfermedades fúngicas como la roya y el ojo de gallo. Aplica fungicidas preventivos de base cúprica y mejora la ventilación del cafetal podando ramas internas.';
  }
  if (prec > 50) {
    return '🌧️ Lluvia intensa acumulada (>50mm en 24h). Suspende cualquier aplicación de agroquímicos pues serán lavados. Verifica el drenaje de los surcos para evitar encharcamiento y posible pudrición de raíces.';
  }
  return null;
}
// ─────────────────────────────────────────────────────────────────────────────

// RF04/RF11: Recomendación IA con datos reales del farm
router.post('/recommendation', authenticate, isOwner, async (req, res) => {
  const { farmId } = req.body;
  try {
    const farm = await prisma.farm.findUnique({ where: { id: farmId || req.user.farmId } });
    if (farm.plan === 'Cultivo') {
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const endOfMonth = new Date(startOfMonth);
      endOfMonth.setMonth(endOfMonth.getMonth() + 1);
      endOfMonth.setDate(0);
      endOfMonth.setHours(23, 59, 59, 999);

      const recCount = await prisma.recommendation.count({
        where: {
          farmId: farm.id,
          createdAt: {
            gte: startOfMonth,
            lte: endOfMonth
          }
        }
      });

      if (recCount >= 3) {
        return res.status(403).json({
          error: `Has alcanzado el límite de recomendaciones de Agro IA (3 al mes) para el plan demo ${farm.plan}.`,
          code: 'LIMIT_EXCEEDED',
          limit: 3,
          current: recCount,
          plan: farm.plan
        });
      }
    }

    // 1. Obtener datos climáticos de las últimas 24 horas
    const oneDayAgo = new Date();
    oneDayAgo.setDate(oneDayAgo.getDate() - 1);
    const recentData = await prisma.environmentalData.findMany({
      where: { farmId, timestamp: { gte: oneDayAgo } },
      orderBy: { timestamp: 'desc' }
    });

    if (recentData.length === 0) {
      return res.status(400).json({ error: 'No hay datos IoT recientes (últimas 24h) para analizar.' });
    }

    // Promedio de temperatura y humedad, SUMA de precipitación (lluvia acumulada en 24h)
    const avg = {
      temp: (recentData.reduce((s, d) => s + d.temperature, 0) / recentData.length).toFixed(2),
      hum: (recentData.reduce((s, d) => s + d.humidity, 0) / recentData.length).toFixed(2),
      prec: (recentData.reduce((s, d) => s + (d.precipitation || 0), 0)).toFixed(2),
    };

    // ── Verificar respuesta predefinida (sin costo de API) ──────────────────
    const presetText = getPresetResponse(avg);
    if (presetText) {
      const recommendation = await prisma.recommendation.create({
        data: { farmId, conditions: JSON.stringify(avg), text: presetText }
      });
      aiCache.set(farmId, { text: presetText, conditions: avg, timestamp: Date.now() });
      return res.json({ recommendation, fromCache: false, fromPreset: true });
    }

    // ── Verificar caché (sin costo de API) ──────────────────────────────────
    const cached = getCachedRecommendation(farmId, avg);
    if (cached) {
      console.log(`[AI Cache HIT] farmId=${farmId}`);
      // Devolver la última recomendación de la DB para mantener la estructura completa
      const lastRec = await prisma.recommendation.findFirst({
        where: { farmId },
        orderBy: { createdAt: 'desc' }
      });
      return res.json({
        recommendation: lastRec || { text: cached, farmId, conditions: JSON.stringify(avg) },
        fromCache: true
      });
    }
    // ────────────────────────────────────────────────────────────────────────

    // Obtener actividades de los últimos 3 días
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    const recentActivities = await prisma.activity.findMany({
      where: { farmId, date: { gte: threeDaysAgo } },
      orderBy: { date: 'desc' }
    });

    let activitiesContext = '';
    if (recentActivities.length > 0) {
      const actList = recentActivities.map(a => `- ${a.type} (${a.isCompleted ? 'Completada' : 'Pendiente'})`).join('\n');
      activitiesContext = `\nAdemás, ten en cuenta las actividades recientes realizadas en la finca:\n${actList}\nSi una actividad ya se hizo recientemente (ej. riego, fumigación), NO la vuelvas a recomendar a menos que sea estrictamente necesario.`;
    } else {
      activitiesContext = '\nNo se han registrado actividades en los últimos 3 días.';
    }

    // Obtener la última recomendación generada por la IA
    const lastRec = await prisma.recommendation.findFirst({
      where: { farmId },
      orderBy: { createdAt: 'desc' }
    });

    let historyContext = '';
    if (lastRec) {
      historyContext = `\nTu última recomendación fue: "${lastRec.text}". Evalúa si las nuevas condiciones (especialmente la lluvia o las tareas) requieren cambiar el consejo. No repitas la misma recomendación si el contexto cambió.`;
    }

    const prompt = `Eres un experto agrónomo en café colombiano. Basado en estos datos reales de las últimas 24h en una finca en Huila:\nTemperatura promedio: ${avg.temp}°C, Humedad promedio: ${avg.hum}%, Lluvia acumulada 24h: ${avg.prec}mm.${activitiesContext}${historyContext}\nDa una recomendación agronómica concreta y práctica en 2-3 oraciones. Habla directamente al agricultor.`;

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const result = await model.generateContent(prompt);
    const text = result.response.text();

    // Guardar en DB y en caché
    const recommendation = await prisma.recommendation.create({
      data: { farmId, conditions: JSON.stringify(avg), text }
    });
    aiCache.set(farmId, { text, conditions: avg, timestamp: Date.now() });
    console.log(`[AI Cache SET] farmId=${farmId}`);

    res.json({ recommendation, fromCache: false });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al generar recomendación. Verifica tu GEMINI_API_KEY.' });
  }
});

// RF11/RF78: Simulación IA con datos manuales (Cafetal y Productor)
router.post('/simulate', authenticate, isOwner, async (req, res) => {
  const { temperature, humidity, precipitation } = req.body;
  try {
    const farm = await prisma.farm.findUnique({ where: { id: req.user.farmId } });
    if (farm.plan === 'Cultivo') {
      return res.status(403).json({
        error: 'El módulo de simulaciones inteligentes solo está disponible para los planes Cafetal y Productor.',
        code: 'LIMIT_EXCEEDED'
      });
    }

    const prompt = `Eres un experto agrónomo en café colombiano. Simula un escenario climático con estos datos hipotéticos:\nTemperatura: ${temperature}°C, Humedad: ${humidity}%, Precipitación: ${precipitation}mm.\n¿Qué pasaría con el cultivo de café? Da una predicción detallada en 3-4 oraciones sobre el impacto en la planta, posibles enfermedades, y qué acciones debería tomar el agricultor.`;

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const result = await model.generateContent(prompt);
    const text = result.response.text();

    res.json({ simulation: text });
  } catch (error) {
    console.error('Gemini Error:', error);
    if (error.status === 403) {
      return res.status(403).json({ error: 'La API Key de Gemini no tiene permisos (403 Forbidden). Verifica que el servicio Generative Language API esté habilitado.' });
    }
    res.status(500).json({ error: 'Error en simulación. Verifica tu GEMINI_API_KEY.' });
  }
});

// RF28: Historial de recomendaciones (últimos 7 días)
router.get('/history/:farmId', authenticate, isOwner, async (req, res) => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recommendations = await prisma.recommendation.findMany({
      where: {
        farmId: req.params.farmId,
        createdAt: { gte: sevenDaysAgo }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(recommendations);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener historial' });
  }
});

module.exports = router;
