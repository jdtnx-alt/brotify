import { useState, useEffect } from 'react';
import { Zap, FlaskConical, AlertCircle, Lock } from 'lucide-react';
import axios from 'axios';

export default function AISimulation() {
  const [form, setForm] = useState({ temperature: 24, humidity: 65, precipitation: 10 });
  const [result, setResult] = useState('');
  const [timestamp, setTimestamp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [farmPlan, setFarmPlan] = useState(null);
  const [farmId, setFarmId] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    axios.get('/api/farm', {
      headers: { Authorization: `Bearer ${token}` }
    }).then(res => {
      setFarmPlan(res.data.plan);
      setFarmId(res.data.id);
      
      const specificResult = localStorage.getItem(`brotify_ai_simulator_${res.data.id}`);
      const specificTimestamp = localStorage.getItem(`brotify_ai_timestamp_${res.data.id}`);
      
      if (specificResult) {
        setResult(specificResult);
        setTimestamp(specificTimestamp || '');
      } else {
        setResult('');
        setTimestamp('');
      }
    }).catch(() => {});
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSimulate = async (e) => {
    e.preventDefault();
    if (farmPlan === 'Cultivo') return;

    setLoading(true);
    setError('');
    setResult('');
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post('/api/ai/simulate', form, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setResult(res.data.simulation);
      const now = new Date().toLocaleString('es-CO');
      setTimestamp(now);
      if (farmId) {
        localStorage.setItem(`brotify_ai_simulator_${farmId}`, res.data.simulation);
        localStorage.setItem(`brotify_ai_timestamp_${farmId}`, now);
      }
      // Removed global fallback to ensure full isolation between farms
    } catch (err) {
      setError(err.response?.data?.error || 'Error al conectar con la IA.');
    }
    setLoading(false);
  };

  const isLocked = farmPlan === 'Cultivo';

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FlaskConical size={24} /> Simulación con Inteligencia Artificial
        </h2>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>
          Ingresa datos climáticos hipotéticos y la IA predecirá cómo impactarían en tu cultivo de café.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '2rem', position: 'relative' }}>
        
        {isLocked && (
          <div style={{ 
            position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)', zIndex: 10,
            borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            color: 'white', textAlign: 'center', padding: '2rem'
          }}>
            <Lock size={48} style={{ marginBottom: '1rem', color: 'var(--warning)' }} />
            <h3 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Módulo Restringido</h3>
            <p style={{ maxWidth: '400px', lineHeight: '1.6' }}>
              La simulación avanzada de escenarios climáticos solo está disponible para los planes <strong>Cafetal</strong> y <strong>Productor</strong>.
            </p>
            <button 
              onClick={() => {
                window.dispatchEvent(new CustomEvent('paywall-triggered', {
                  detail: 'La simulación de escenarios con IA es una función avanzada.'
                }));
              }}
              className="btn btn-primary" 
              style={{ marginTop: '1.5rem' }}
            >
              Mejorar Plan
            </button>
          </div>
        )}

        <div className="card" style={{ opacity: isLocked ? 0.4 : 1 }}>
          <h3 style={{ fontSize: '1.125rem', marginBottom: '1.5rem', fontWeight: '600' }}>
            Parámetros del Escenario
          </h3>
          <form onSubmit={handleSimulate} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="input-group">
              <label className="input-label">Temperatura (°C)</label>
              <input type="number" name="temperature" min="-10" max="60" step="0.1" className="input-field" value={form.temperature} onChange={handleChange} required disabled={isLocked} />
            </div>

            <div className="input-group">
              <label className="input-label">Humedad Relativa (%)</label>
              <input type="number" name="humidity" min="0" max="100" className="input-field" value={form.humidity} onChange={handleChange} required disabled={isLocked} />
            </div>

            <div className="input-group">
              <label className="input-label">Precipitación (mm/día)</label>
              <input type="number" name="precipitation" min="0" max="500" step="0.1" className="input-field" value={form.precipitation} onChange={handleChange} required disabled={isLocked} />
            </div>

            <button
              type="submit"
              disabled={loading || isLocked}
              className="btn btn-primary"
              style={{ padding: '0.875rem', fontSize: '1rem', marginTop: '0.5rem' }}
            >
              {loading ? 'Analizando con IA...' : 'Generar Predicción'}
            </button>
          </form>
        </div>

        <div className="card" style={{ 
          opacity: isLocked ? 0.4 : 1,
          background: result ? 'linear-gradient(145deg, rgba(16,185,129,0.05), rgba(16,185,129,0.15))' : 'var(--surface)', 
          border: result ? '1px solid rgba(16,185,129,0.3)' : '1px solid var(--border)' 
        }}>
          <h3 style={{ fontSize: '1.125rem', marginBottom: '1.5rem', fontWeight: '600', color: result ? 'var(--primary)' : 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Zap size={20} /> Predicción de la IA
          </h3>

          {error && (
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', background: 'rgba(239,68,68,0.1)', border: '1px solid var(--danger)', borderRadius: 'var(--radius-md)', padding: '1rem', color: 'var(--danger)' }}>
              <AlertCircle size={20} style={{ flexShrink: 0 }} />
              <p style={{ fontSize: '0.875rem', lineHeight: '1.6' }}>{error}</p>
            </div>
          )}

          {!result && !error && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '200px', color: 'var(--text-muted)', textAlign: 'center', gap: '1rem' }}>
              <FlaskConical size={48} style={{ opacity: 0.2 }} />
              <p>Ingresa los parámetros y presiona "Generar Predicción".</p>
            </div>
          )}

          {result && (
            <div>
              <div style={{ background: 'var(--surface)', borderRadius: 'var(--radius-md)', padding: '1.5rem', marginBottom: '1rem', border: '1px solid var(--border)' }}>
                <p style={{ lineHeight: '1.8', color: 'var(--text-main)', whiteSpace: 'pre-wrap' }}>{result}</p>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Zap size={12} /> Análisis generado por Google Gemini
                </div>
                <span>Generado: {timestamp || 'Fecha no registrada (Análisis anterior)'}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
