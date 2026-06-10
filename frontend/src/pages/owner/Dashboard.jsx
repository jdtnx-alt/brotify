import { useState, useEffect } from 'react';
import { CloudRain, Thermometer, Droplets, Zap, WifiOff, AlertTriangle, CheckCircle, TrendingUp, Settings, Sparkles, RefreshCw, Sun, Wallet, Coffee, DollarSign } from 'lucide-react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import axios from 'axios';
import { offlineRequest } from '../../utils/offlineSync';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend);

// Componente semáforo
function Semaphore({ value, min, max, unit }) {
  if (value === null || value === undefined || (min === null && max === null)) {
    return <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Sin umbral</span>;
  }
  let color = 'var(--success)';
  let icon = <CheckCircle size={13} />;
  let msg = 'Óptimo';

  if ((min !== null && value < min) || (max !== null && value > max)) {
    color = 'var(--danger)';
    icon = <AlertTriangle size={13} />;
    msg = value < min ? `Bajo (mín ${min}${unit})` : `Alto (máx ${max}${unit})`;
  } else if ((min !== null && value < min + 2) || (max !== null && value > max - 2)) {
    color = 'var(--warning)';
    icon = <AlertTriangle size={13} />;
    msg = 'Cerca del límite';
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', color, marginTop: '0.3rem' }}>
      {icon} {msg}
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState([]);
  const [farm, setFarm] = useState(null);
  const [activities, setActivities] = useState([]);
  const [recommendation, setRecommendation] = useState('');
  const [timestamp, setTimestamp] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [farmId, setFarmId] = useState('');
  const [lastUpdate, setLastUpdate] = useState(null);
  const [totalDebt, setTotalDebt] = useState(0);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr && userStr !== 'undefined') {
      try {
        setFarmId(JSON.parse(userStr).farmId);
      } catch (e) {
        console.error('Error parsing user in Dashboard:', e);
      }
    }
  }, []);

  useEffect(() => {
    if (!farmId) return;
    const token = localStorage.getItem('token');
    const headers = { Authorization: `Bearer ${token}` };

    const fetchAll = async () => {
      try {
        const [iotRes, farmRes] = await Promise.all([
          offlineRequest({ method: 'get', url: `/api/iot/history/${farmId}`, headers }),
          offlineRequest({ method: 'get', url: '/api/farm', headers })
        ]);
        setData((iotRes.data || []).reverse());
        setFarm(farmRes.data);
        setLastUpdate(new Date());
      } catch (e) { console.error(e); }
    };

    const fetchActivities = async () => {
      try {
        const res = await offlineRequest({
          method: 'get',
          url: '/api/activities',
          headers
        });
        setActivities(res.data || []);
      } catch (e) {}
    };

    fetchAll();
    fetchActivities();
    const interval = setInterval(fetchAll, 10000);

    // Fetch deuda pendiente
    const fetchDebt = async () => {
      try {
        const res = await offlineRequest({
          method: 'get',
          url: '/api/activities/payments/pending',
          headers: { Authorization: `Bearer ${token}` }
        });
        const total = (res.data || []).reduce((s, a) => s + (a.calculatedValue || 0), 0);
        setTotalDebt(total);
      } catch (e) {}
    };
    fetchDebt();
    const debtInterval = setInterval(fetchDebt, 30000);

    // Cargar recomendación específica de la finca
    const rec = localStorage.getItem(`brotify_ai_dashboard_${farmId}`);
    const ts = localStorage.getItem(`brotify_ai_dashboard_timestamp_${farmId}`);
    if (rec) {
      setRecommendation(rec);
      setTimestamp(ts || '');
    } else {
      setRecommendation('');
      setTimestamp('');
    }

    return () => { clearInterval(interval); clearInterval(debtInterval); };
  }, [farmId]);

  const getRecommendation = async () => {
    if (!farmId) return;
    setAiLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post('/api/ai/recommendation', { farmId }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRecommendation(res.data.recommendation.text);
      const now = new Date().toLocaleString('es-CO');
      setTimestamp(now);
      localStorage.setItem(`brotify_ai_dashboard_${farmId}`, res.data.recommendation.text);
      localStorage.setItem(`brotify_ai_dashboard_timestamp_${farmId}`, now);
    } catch (e) {
      if (e.response?.data?.code === 'LIMIT_EXCEEDED') {
        window.dispatchEvent(new CustomEvent('paywall-triggered', {
          detail: e.response.data.error
        }));
        setRecommendation('Límite del plan gratuito alcanzado. Actualiza tu plan para recibir recomendaciones de Agro IA ilimitadas.');
      } else {
        const msg = e.response?.data?.error || 'Para usar esta función, configura tu GEMINI_API_KEY en el archivo backend/.env';
        setRecommendation(msg);
      }
    }
    setAiLoading(false);
  };

  const latest = data.length > 0 ? data[data.length - 1] : null;
  const currentTemp = latest?.temperature ?? null;
  const currentHum = latest?.humidity ?? null;
  const currentPrec = latest?.precipitation ?? null;

  const isOffline = latest ? (new Date() - new Date(latest.timestamp)) > 3 * 60 * 1000 : false;

  // Gráfica combinada para el Dashboard (resumen de tendencias)
  const labels = data.map(d => new Date(d.timestamp).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }));

  const combinedChart = {
    labels,
    datasets: [
      {
        label: 'Temperatura (°C)',
        data: data.map(d => d.temperature),
        borderColor: '#f59e0b',
        backgroundColor: 'transparent',
        tension: 0.4,
        pointRadius: data.length > 30 ? 0 : 2,
        yAxisID: 'y',
      },
      {
        label: 'Humedad (%)',
        data: data.map(d => d.humidity),
        borderColor: '#3b82f6',
        backgroundColor: 'transparent',
        tension: 0.4,
        pointRadius: data.length > 30 ? 0 : 2,
        yAxisID: 'y',
      },
      {
        label: 'Precipitación (mm)',
        data: data.map(d => d.precipitation || 0),
        borderColor: '#10b981',
        backgroundColor: 'rgba(16,185,129,0.08)',
        fill: true,
        tension: 0.2,
        pointRadius: 0,
        yAxisID: 'y',
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: { 
      legend: { position: 'top', labels: { color: '#cbd5e1', font: { size: 11 } } },
      tooltip: {
        backgroundColor: '#1e293b',
        titleColor: '#ffffff',
        bodyColor: '#cbd5e1',
        borderColor: '#334155',
        borderWidth: 1,
      }
    },
    scales: {
      y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
      x: { ticks: { color: '#94a3b8', maxRotation: 45, maxTicksLimit: 12 }, grid: { color: 'rgba(255,255,255,0.04)' } }
    }
  };

  const display = (v, suffix) => v !== null ? `${v}${suffix}` : '—';

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem' }}>Dashboard</h2>
          {lastUpdate && <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>Última lectura: {lastUpdate.toLocaleTimeString('es-CO')}</p>}
        </div>
        {isOffline && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(239,68,68,0.1)', color: 'var(--danger)', padding: '0.5rem 1rem', borderRadius: '999px', fontSize: '0.85rem', fontWeight: '600' }}>
            <WifiOff size={16} /> Sensor sin datos (&gt;3 min)
          </div>
        )}
      </div>

      {/* Tarjetas semáforo + deuda */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: '500' }}>Temperatura</p>
              <h3 style={{ fontSize: '2rem', fontWeight: '700', marginTop: '0.2rem' }}>{display(currentTemp, '°C')}</h3>
              <Semaphore value={currentTemp} min={farm?.minTemp} max={farm?.maxTemp} unit="°C" />
            </div>
            <div style={{ padding: '0.6rem', background: 'rgba(245,158,11,0.12)', borderRadius: 'var(--radius-md)', color: '#f59e0b' }}>
              <Thermometer size={22} />
            </div>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: '500' }}>Humedad</p>
              <h3 style={{ fontSize: '2rem', fontWeight: '700', marginTop: '0.2rem' }}>{display(currentHum, '%')}</h3>
              <Semaphore value={currentHum} min={farm?.minHum} max={farm?.maxHum} unit="%" />
            </div>
            <div style={{ padding: '0.6rem', background: 'rgba(59,130,246,0.12)', borderRadius: 'var(--radius-md)', color: '#3b82f6' }}>
              <Droplets size={22} />
            </div>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: '500' }}>Precipitación</p>
              <h3 style={{ fontSize: '2rem', fontWeight: '700', marginTop: '0.2rem' }}>{display(currentPrec, ' mm')}</h3>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                {currentPrec > 0 ? <><CloudRain size={13} style={{display: 'inline', marginRight: '4px', verticalAlign: 'middle'}}/> Lluvia activa</> : <><Sun size={13} style={{display: 'inline', marginRight: '4px', verticalAlign: 'middle'}}/> Sin lluvia</>}
              </div>
            </div>
            <div style={{ padding: '0.6rem', background: 'rgba(16,185,129,0.12)', borderRadius: 'var(--radius-md)', color: 'var(--success)' }}>
              <CloudRain size={22} />
            </div>
          </div>
        </div>

        {/* Card deuda total pendiente RF66 */}
        <div className="card" style={{ borderLeft: '3px solid #f59e0b' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: '500' }}>Deuda con Trabajadores</p>
              <h3 style={{ fontSize: '1.6rem', fontWeight: '700', marginTop: '0.2rem', color: totalDebt > 0 ? 'var(--warning)' : 'var(--success)' }}>
                ${totalDebt.toLocaleString('es-CO', { minimumFractionDigits: 0 })}
              </h3>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                {totalDebt > 0 ? 'Pagos pendientes por liquidar' : 'Todo al día'}
              </p>
            </div>
            <div style={{ padding: '0.6rem', background: 'rgba(245,158,11,0.12)', borderRadius: 'var(--radius-md)', color: '#f59e0b' }}>
              <Wallet size={22} />
            </div>
          </div>
        </div>
      </div>

      {/* Gráfica combinada de tendencias */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}><TrendingUp size={18} style={{display: 'inline', marginRight: '6px', verticalAlign: 'middle'}}/> Tendencias Climáticas</h3>
        <div style={{ height: '280px' }}>
          {data.length > 0
            ? <Line data={combinedChart} options={chartOptions} />
            : <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', color: 'var(--text-muted)' }}>Esperando datos del simulador IoT...</div>
          }
        </div>
      </div>

      {/* Analíticas de Producción y Costos */}
      {activities.length > 0 && (() => {
        // --- Gráfico 1: Café recolectado por trabajador ---
        const coffeeActs = activities.filter(a => a.type === 'Recolección de café' && a.amountCollectedKg > 0);
        const workerCoffeeMap = {};
        coffeeActs.forEach(a => {
          const name = a.worker?.name || 'Sin nombre';
          workerCoffeeMap[name] = (workerCoffeeMap[name] || 0) + (a.amountCollectedKg || 0);
        });
        const coffeeLabels = Object.keys(workerCoffeeMap);
        const coffeeValues = Object.values(workerCoffeeMap);

        // --- Gráfico 2: Costos totales por tipo de actividad ---
        const costMap = {};
        activities.forEach(a => {
          if (!a.type) return;
          costMap[a.type] = (costMap[a.type] || 0) + (a.calculatedValue || 0);
        });
        // Ordenar de mayor a menor
        const costEntries = Object.entries(costMap).sort((a, b) => b[1] - a[1]);
        const costLabels = costEntries.map(e => e[0]);
        const costValues = costEntries.map(e => e[1]);
        const PALETTE = ['#10b981','#f59e0b','#3b82f6','#ef4444','#8b5cf6','#ec4899','#14b8a6','#f97316','#a3e635','#06b6d4'];

        const barData = {
          labels: coffeeLabels,
          datasets: [{
            label: 'Kilos recolectados (kg)',
            data: coffeeValues,
            backgroundColor: coffeeLabels.map((_, i) => PALETTE[i % PALETTE.length] + 'cc'),
            borderColor: coffeeLabels.map((_, i) => PALETTE[i % PALETTE.length]),
            borderWidth: 2,
            borderRadius: 8,
          }]
        };

        const doughnutData = {
          labels: costLabels,
          datasets: [{
            data: costValues,
            backgroundColor: costLabels.map((_, i) => PALETTE[i % PALETTE.length] + 'cc'),
            borderColor: costLabels.map((_, i) => PALETTE[i % PALETTE.length]),
            borderWidth: 2,
          }]
        };

        const simpleBarOptions = {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#1e293b',
              titleColor: '#fff',
              bodyColor: '#cbd5e1',
              callbacks: { label: ctx => ` ${ctx.parsed.y.toFixed(1)} kg` }
            }
          },
          scales: {
            y: { ticks: { color: '#94a3b8', callback: v => `${v} kg` }, grid: { color: 'rgba(255,255,255,0.05)' } },
            x: { ticks: { color: '#94a3b8' }, grid: { display: false } }
          }
        };

        const doughnutOptions = {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'right', labels: { color: '#cbd5e1', font: { size: 11 }, boxWidth: 14, padding: 10 } },
            tooltip: {
              backgroundColor: '#1e293b',
              titleColor: '#fff',
              bodyColor: '#cbd5e1',
              callbacks: {
                label: ctx => {
                  const total = ctx.dataset.data.reduce((s, v) => s + v, 0);
                  const pct = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : 0;
                  return ` $${ctx.parsed.toLocaleString('es-CO')} (${pct}%)`;
                }
              }
            }
          }
        };

        return (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            {/* Gráfico de barras: café por trabajador */}
            <div className="card">
              <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '0.35rem' }}>
                <Coffee size={18} style={{display: 'inline', marginRight: '6px', verticalAlign: 'middle', color: 'var(--primary)'}} /> Café Recolectado por Trabajador
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                Total acumulado de kilos recolectados por cada persona.
              </p>
              {coffeeLabels.length > 0 ? (
                <div style={{ height: '220px' }}>
                  <Bar data={barData} options={simpleBarOptions} />
                </div>
              ) : (
                <div style={{ height: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                  Aún no hay registros de recolección de café.
                </div>
              )}
            </div>

            {/* Gráfico de dona: distribución de costos */}
            <div className="card">
              <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '0.35rem' }}>
                <DollarSign size={18} style={{display: 'inline', marginRight: '6px', verticalAlign: 'middle', color: 'var(--success)'}} /> Distribución de Costos por Actividad
              </h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                Desglose del costo total por tipo de actividad realizada.
              </p>
              {costLabels.length > 0 ? (
                <div style={{ height: '220px' }}>
                  <Doughnut data={doughnutData} options={doughnutOptions} />
                </div>
              ) : (
                <div style={{ height: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                  Aún no hay actividades con valor registrado.
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Widget IA */}
      <div className="card" style={{ background: 'linear-gradient(145deg, rgba(16,185,129,0.05), rgba(16,185,129,0.12))', border: '1px solid rgba(16,185,129,0.2)' }}>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
          <Zap size={22} style={{ color: 'var(--primary)', marginTop: '0.2rem', flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '0.5rem', color: 'var(--primary)' }}>Agro IA — Recomendación</h3>
            {recommendation ? (
              <div>
                <p style={{ color: 'var(--text-main)', lineHeight: '1.7', fontSize: '0.95rem', marginBottom: '1rem' }}>{recommendation}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                  <button onClick={getRecommendation} disabled={aiLoading} className="btn btn-primary" style={{ padding: '0.45rem 1.1rem', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    {aiLoading ? <><Settings size={16} /> Analizando...</> : <><RefreshCw size={16} /> Generar nuevo análisis</>}
                  </button>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Generado: {timestamp || 'Fecha no registrada'}
                  </span>
                </div>
              </div>
            ) : (
              <div>
                <p style={{ color: 'var(--text-muted)', marginBottom: '0.75rem', fontSize: '0.88rem' }}>
                  Analiza los datos climáticos recientes y genera una recomendación agronómica personalizada.
                </p>
                <button onClick={getRecommendation} disabled={aiLoading} className="btn btn-primary" style={{ padding: '0.45rem 1.1rem', fontSize: '0.9rem' }}>
                  {aiLoading ? <><Settings size={16} /> Analizando...</> : <><Sparkles size={16} /> Generar recomendación</>}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
