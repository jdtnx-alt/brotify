/**
 * Simulador IoT - Brotify
 * Finca Cafetera — Pitalito / La Plata, Huila, Colombia (~1.300 msnm)
 *
 * MODELO REALISTA:
 * - Mantiene estado persistente entre lecturas (no saltos aleatorios)
 * - Temperatura cambia máx ±0.2°C por minuto
 * - Humedad cambia máx ±0.5% por minuto
 * - Tendencia controlada por la hora del día y el mes
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const API_URL = 'http://localhost:3001/api/iot/data';

// ── Estado actual del sensor (persiste entre lecturas) ──────────────────────
const farmStates = new Map(); // { farmId: stateObject }

/**
 * Calcula la temperatura "objetivo" para una hora dada.
 * Curva diaria típica Huila: mínima ~17°C a las 5am, máxima ~27°C a la 1pm.
 */
function targetTemp(hour) {
  // Coseno invertido: mínimo a las 5h, máximo a las 13h
  const angle = ((hour - 5) / 24) * 2 * Math.PI;
  const base = 22 + 5 * Math.sin(angle - Math.PI / 2);
  return parseFloat(base.toFixed(2));
}

/**
 * Calcula la humedad "objetivo" para una hora dada.
 * Alta de madrugada (rocío ~88%), baja al mediodía (~62%).
 */
function targetHum(hour) {
  const angle = ((hour - 5) / 24) * 2 * Math.PI;
  const base = 75 - 13 * Math.sin(angle - Math.PI / 2); // inversa a la temperatura
  return parseFloat(base.toFixed(2));
}

/**
 * Pequeño ruido gaussiano (Box-Muller) para simular fluctuaciones del sensor.
 */
function gaussianNoise(sigma) {
  const u = 1 - Math.random();
  const v = Math.random();
  return sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Inicializa el estado con valores coherentes para la hora actual.
 * Evita que al arrancar el simulador haya un salto brusco.
 */
function initState() {
  const hour = new Date().getHours();
  return {
    temperature: parseFloat((targetTemp(hour) + gaussianNoise(0.3)).toFixed(1)),
    humidity: parseFloat((targetHum(hour) + gaussianNoise(0.5)).toFixed(1)),
    precipitation: 0,
    rainActive: false,        // ¿Está lloviendo ahora mismo?
    rainMinutesLeft: 0,       // Cuántos minutos dura la lluvia actual
    rainIntensity: 0,
  };
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Avanza el estado UN minuto de forma realista.
 */
function stepState(state) {
  const hour = new Date().getHours();
  const month = new Date().getMonth() + 1;
  const isRainySeason = [3, 4, 5, 9, 10, 11].includes(month);

  const tTarget = targetTemp(hour);
  const hTarget = targetHum(hour);

  // ── Temperatura ──────────────────────────────────────────────────────────
  // Drift hacia el objetivo: máx 0.15°C/min + ruido del sensor ±0.05°C
  const tempDiff = tTarget - state.temperature;
  const tempDrift = clamp(tempDiff * 0.08, -0.15, 0.15); // converge suave
  const tempNoise = gaussianNoise(0.04);
  state.temperature = parseFloat(
    clamp(state.temperature + tempDrift + tempNoise, 14, 35).toFixed(1)
  );

  // ── Humedad ─────────────────────────────────────────────────────────────
  const humDiff = hTarget - state.humidity;
  const humDrift = clamp(humDiff * 0.08, -0.4, 0.4);
  const humNoise = gaussianNoise(0.15);
  // Si llueve, humedad sube rápido
  const humRainBonus = state.rainActive ? 0.8 : 0;
  state.humidity = parseFloat(
    clamp(state.humidity + humDrift + humNoise + humRainBonus, 40, 100).toFixed(1)
  );

  // ── Precipitación ────────────────────────────────────────────────────────
  if (state.rainActive) {
    // Lluvia en curso: varía levemente la intensidad y cuenta el tiempo
    state.rainIntensity = clamp(
      state.rainIntensity + gaussianNoise(0.3),
      0.1,
      40
    );
    state.precipitation = parseFloat(state.rainIntensity.toFixed(1));
    state.rainMinutesLeft -= 1;
    if (state.rainMinutesLeft <= 0) {
      state.rainActive = false;
      state.precipitation = 0;
      state.rainIntensity = 0;
    }
  } else {
    state.precipitation = 0;
    // ¿Empieza a llover este minuto?
    let rainProb;
    if (isRainySeason && hour >= 13 && hour <= 19) {
      rainProb = 0.03;  // 3%/min en temporada de tarde → evento típico ~30min en tarde
    } else if (isRainySeason) {
      rainProb = 0.008;
    } else if (hour >= 13 && hour <= 18) {
      rainProb = 0.008;
    } else {
      rainProb = 0.002;
    }

    if (Math.random() < rainProb) {
      state.rainActive = true;
      state.rainMinutesLeft = Math.floor(Math.random() * 45) + 10; // 10-55 min de lluvia
      const intensity = Math.random();
      if (intensity < 0.5) {
        state.rainIntensity = parseFloat((Math.random() * 3 + 0.5).toFixed(1));   // Llovizna
      } else if (intensity < 0.85) {
        state.rainIntensity = parseFloat((Math.random() * 8 + 3).toFixed(1));     // Moderada
      } else {
        state.rainIntensity = parseFloat((Math.random() * 20 + 10).toFixed(1));   // Aguacero
      }
      state.precipitation = state.rainIntensity;
    }
  }

  return {
    temperature: state.temperature,
    humidity: state.humidity,
    precipitation: state.precipitation,
  };
}

async function getFarms() {
  // Incluir sensores con sus deviceTokens para autenticación
  const farms = await prisma.farm.findMany({
    include: { sensors: { where: { isActive: true } } }
  });
  return farms;
}

async function sendData(farmId, climateData, sensor = null) {
  const payload = {
    farmId,
    ...climateData,
    // Si hay un sensor registrado, incluir su ID y token para autenticación
    ...(sensor ? { sensorId: sensor.id, deviceToken: sensor.deviceToken } : {})
  };

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    return data;
  } catch (e) {
    console.error(`❌ Farm ${farmId}: ${e.message}`);
    return null;
  }
}

async function main() {
  console.log('');
  console.log('🌿 ╔══════════════════════════════════════════╗');
  console.log('   ║   Brotify — Simulador IoT  (Realista)   ║');
  console.log('   ║  Datos independientes por finca          ║');
  console.log('   ╚══════════════════════════════════════════╝');
  console.log('');
  console.log(`🕐 Simulador iniciado. Intervalo: 60 segundos`);
  console.log('──────────────────────────────────────────────');

  const runCycle = async () => {
    try {
      const farms = await getFarms();
      
      if (farms.length === 0) {
        console.log(`[${new Date().toLocaleTimeString('es-CO')}] ⚠️ Sin fincas registradas.`);
        return;
      }

      const timeStr = new Date().toLocaleTimeString('es-CO');
      console.log(`[${timeStr}] 📊 Procesando ${farms.length} fincas de manera independiente...`);

      for (const farm of farms) {
        if (!farmStates.has(farm.id)) {
          const s = initState();
          // Agregar un ligero offset para que no inicien exactamente igual
          s.temperature = parseFloat((s.temperature + (Math.random() * 2 - 1)).toFixed(1));
          s.humidity = parseFloat((s.humidity + (Math.random() * 6 - 3)).toFixed(1));
          farmStates.set(farm.id, s);
        }

        const state = farmStates.get(farm.id);
        const climateData = stepState(state);
        
        const rainStr = climateData.precipitation > 0
          ? `🌧  ${climateData.precipitation}mm`
          : `☀️  Sin lluvia`;
          
        console.log(`  -> Finca ${farm.name || farm.id.substring(0, 4)}: 🌡 ${climateData.temperature}°C | 💧 ${climateData.humidity}% | ${rainStr}`);
        
        // Usar el primer sensor activo de la finca para autenticación, si existe
        const activeSensor = farm.sensors && farm.sensors.length > 0 ? farm.sensors[0] : null;
        await sendData(farm.id, climateData, activeSensor);
      }
    } catch (error) {
      console.error(`[${new Date().toLocaleTimeString('es-CO')}] ❌ Error en ciclo de simulación:`, error.message);
    }
  };

  await runCycle();
  setInterval(runCycle, 60000);
}

main().catch(console.error);
