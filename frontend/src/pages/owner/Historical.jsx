import { useState, useEffect } from 'react';
import { Download, Thermometer, Droplets, CloudRain, Info } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import axios from 'axios';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const VARIABLES = [
  {
    key: 'temperature',
    label: 'Temperatura',
    icon: Thermometer,
    color: '#ef4444',
    bgColor: 'rgba(239,68,68,0.15)',
    unit: '°C',
    idealMin: 18,
    idealMax: 28,
    idealLabel: 'Rango ideal para café: 18°C – 28°C',
    idealColor: 'rgba(16,185,129,0.12)',
    idealBorder: 'rgba(16,185,129,0.4)',
  },
  {
    key: 'humidity',
    label: 'Humedad',
    icon: Droplets,
    color: '#3b82f6',
    bgColor: 'rgba(59,130,246,0.15)',
    unit: '%',
    idealMin: 50,
    idealMax: 80,
    idealLabel: 'Rango ideal para café: 50% – 80%',
    idealColor: 'rgba(59,130,246,0.08)',
    idealBorder: 'rgba(59,130,246,0.35)',
  },
  {
    key: 'precipitation',
    label: 'Lluvia',
    icon: CloudRain,
    color: '#10b981',
    bgColor: 'rgba(16,185,129,0.15)',
    unit: ' mm',
    idealMin: null,
    idealMax: null,
    idealLabel: 'Precipitación diaria promedio en Huila: 5 – 15 mm',
    idealColor: 'rgba(16,185,129,0.08)',
    idealBorder: 'rgba(16,185,129,0.35)',
  },
];

function getLast5DaysAvg(data, key) {
  const today = new Date();
  const days = [];

  for (let i = 4; i >= 0; i--) {
    const day = new Date(today);
    day.setDate(today.getDate() - i);
    const label = day.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' });

    const dayRecords = data.filter(d => {
      const t = new Date(d.timestamp);
      return t.getFullYear() === day.getFullYear() &&
             t.getMonth() === day.getMonth() &&
             t.getDate() === day.getDate();
    });

    const avg = dayRecords.length > 0
      ? dayRecords.reduce((s, d) => s + (d[key] || 0), 0) / dayRecords.length
      : null;

    days.push({ label, avg: avg !== null ? parseFloat(avg.toFixed(1)) : null });
  }

  return days;
}

export default function Historical() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [farm, setFarm] = useState(null);
  const [farmId, setFarmId] = useState('');
  const [activeVar, setActiveVar] = useState(0); // índice de VARIABLES

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) setFarmId(JSON.parse(userStr).farmId);
  }, []);

  useEffect(() => {
    if (!farmId) return;
    const token = localStorage.getItem('token');
    const headers = { Authorization: `Bearer ${token}` };

    Promise.all([
      axios.get(`/api/iot/history/${farmId}`, { headers }),
      axios.get(`/api/farm`, { headers })
    ]).then(([histRes, farmRes]) => {
      setData(histRes.data);
      setFarm(farmRes.data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [farmId]);

  const handleExportCSV = () => {
    if (farm?.plan === 'Cultivo') {
      window.dispatchEvent(new CustomEvent('paywall-triggered', {
        detail: 'La exportación de datos climáticos en formato CSV es una función exclusiva de los planes Cafetal y Productor.'
      }));
      return;
    }
    if (farmId) window.open(`/api/iot/export/${farmId}`, '_blank');
  };

  const variable = VARIABLES[activeVar];
  const Icon = variable.icon;
  const days = getLast5DaysAvg(data, variable.key);
  const labels = days.map(d => d.label);
  const values = days.map(d => d.avg);

  const chartData = {
    labels,
    datasets: [{
      label: `${variable.label} promedio`,
      data: values,
      backgroundColor: values.map(v => {
        if (v === null) return 'rgba(100,100,100,0.2)';
        if (variable.idealMin !== null && variable.idealMax !== null) {
          if (v >= variable.idealMin && v <= variable.idealMax) return 'rgba(16,185,129,0.7)'; // verde = óptimo
          if (v < variable.idealMin - 3 || v > variable.idealMax + 3) return 'rgba(239,68,68,0.7)'; // rojo = fuera
          return 'rgba(245,158,11,0.7)'; // amarillo = límite
        }
        return variable.color + 'bb';
      }),
      borderColor: values.map(v => {
        if (v === null) return 'rgba(100,100,100,0.4)';
        if (variable.idealMin !== null && variable.idealMax !== null) {
          if (v >= variable.idealMin && v <= variable.idealMax) return '#10b981';
          if (v < variable.idealMin - 3 || v > variable.idealMax + 3) return '#ef4444';
          return '#f59e0b';
        }
        return variable.color;
      }),
      borderWidth: 2,
      borderRadius: 8,
      borderSkipped: false,
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1e293b',
        titleColor: '#ffffff',
        bodyColor: '#cbd5e1',
        borderColor: '#334155',
        borderWidth: 1,
        callbacks: {
          label: (ctx) => ctx.raw !== null ? `${ctx.raw}${variable.unit}` : 'Sin datos'
        }
      }
    },
    scales: {
      y: {
        ticks: { color: '#94a3b8', callback: v => `${v}${variable.unit}` },
        grid: { color: 'rgba(255,255,255,0.06)' },
      },
      x: {
        ticks: { color: '#94a3b8' },
        grid: { display: false }
      }
    }
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem' }}>Histórico Climático</h2>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem' }}>
          <button 
            onClick={handleExportCSV} 
            className="btn btn-secondary" 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.5rem', 
              fontSize: '0.875rem',
              opacity: farm?.plan === 'Cultivo' ? 0.6 : 1,
              cursor: farm?.plan === 'Cultivo' ? 'not-allowed' : 'pointer'
            }}
          >
            <Download size={16} /> Exportar CSV
          </button>
          {farm?.plan === 'Cultivo' && <span style={{ fontSize: '0.7rem', color: 'var(--warning)' }}>Requiere Plan Cafetal o superior</span>}
        </div>
      </div>

      {/* Selector de variable — 3 cajas */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
        {VARIABLES.map((v, idx) => {
          const VIcon = v.icon;
          const isActive = activeVar === idx;
          const dayAvgs = getLast5DaysAvg(data, v.key);
          const todayVal = dayAvgs[dayAvgs.length - 1]?.avg;

          return (
            <button
              key={v.key}
              onClick={() => setActiveVar(idx)}
              style={{
                padding: '1.25rem',
                borderRadius: 'var(--radius-lg)',
                border: `2px solid ${isActive ? v.color : 'var(--border)'}`,
                background: isActive ? v.bgColor : 'var(--surface)',
                cursor: 'pointer',
                textAlign: 'center',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <VIcon size={28} color={isActive ? v.color : 'var(--text-muted)'} />
              <span style={{ fontWeight: '600', color: isActive ? v.color : 'var(--text-muted)', fontSize: '0.95rem' }}>
                {v.label}
              </span>
              {todayVal !== null ? (
                <span style={{ fontSize: '1.1rem', fontWeight: '700', color: isActive ? v.color : 'var(--text-main)' }}>
                  {todayVal}{v.unit}
                </span>
              ) : (
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Sin datos hoy</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Gráfica de barras */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Icon size={20} color={variable.color} />
          {variable.label} — Promedio de los últimos 5 días
        </h3>

        <div style={{ height: '320px' }}>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', color: 'var(--text-muted)' }}>
              Cargando datos...
            </div>
          ) : values.every(v => v === null) ? (
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100%', color: 'var(--text-muted)', gap: '0.75rem' }}>
              <Icon size={48} style={{ opacity: 0.15 }} />
              <p>Sin datos suficientes aún. El simulador irá acumulando datos cada minuto.</p>
            </div>
          ) : (
            <Bar data={chartData} options={chartOptions} />
          )}
        </div>

        {/* Leyenda de colores para variables con rango ideal */}
        {variable.idealMin !== null && (
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'rgba(16,185,129,0.7)', display: 'inline-block' }} /> Óptimo
            </span>
            <span style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'rgba(245,158,11,0.7)', display: 'inline-block' }} /> Cerca del límite
            </span>
            <span style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'rgba(239,68,68,0.7)', display: 'inline-block' }} /> Fuera del rango
            </span>
          </div>
        )}
      </div>

      {/* Rango ideal */}
      <div style={{ padding: '0.875rem 1.25rem', borderRadius: 'var(--radius-md)', background: variable.idealColor, border: `1px solid ${variable.idealBorder}`, fontSize: '0.875rem', color: 'var(--text-main)' }}>
        <Info size={16} style={{display: 'inline', marginRight: '4px', verticalAlign: 'middle'}}/> <strong>Referencia:</strong> {variable.idealLabel}
      </div>
    </div>
  );
}
