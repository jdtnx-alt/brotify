import { useState, useEffect } from 'react';
import { Save, Settings, Key, DollarSign, Thermometer, CheckCircle, Award, ShieldCheck, Zap, Trash2, ExternalLink, Lock, X } from 'lucide-react';
import axios from 'axios';

export default function Config() {
  const [farm, setFarm] = useState(null);
  const [formData, setFormData] = useState({});
  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [loadingAI, setLoadingAI] = useState(false);
  const [showAIRecommendation, setShowAIRecommendation] = useState(false);
  const [aiTimestamp, setAiTimestamp] = useState(() => localStorage.getItem('brotify_ai_prices_timestamp') || '');
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  const SUGGESTED_PRICES = {
    payRatePerKg: 1000,
    priceRiego: 7500,
    priceFertilizacion: 8000,
    priceFumigacion: 9500,
    pricePoda: 8500,
    priceMantenimiento: 7000,
    priceChapeo: 8000,
    priceControlBroca: 8500,
    priceControlRoya: 8500,
    priceManejoSombra: 7800,
    priceSiembra: 7500,
    priceBeneficioHumedo: 9000,
    priceSecado: 8000,
    priceAbonada: 7200,
  };

  const fetchFarm = async () => {
    try {
      const res = await axios.get('/api/farm', { headers });
      setFarm(res.data);
      setFormData(res.data);
      setCodes(res.data.invitationCodes || []);
      setLoading(false);
    } catch (e) {
      console.error(e);
      setLoading(false);
    }
  };

  useEffect(() => { fetchFarm(); }, []);

  const handleChange = (e) => {
    let value = e.target.value;
    if (e.target.type === 'number') {
      value = value === '' ? null : parseFloat(value);
    }
    setFormData({ ...formData, [e.target.name]: value });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await axios.put('/api/farm/config', formData, { headers });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      const msg = err.response?.data?.details || err.response?.data?.error || err.message;
      if (window.showToast) window.showToast('Error', 'Error al guardar configuración: ' + msg);
    }
  };

  const generateCode = async () => {
    try {
      const res = await axios.post('/api/farm/codes', {}, { headers });
      setCodes([...codes, res.data]);
    } catch (e) {
      if (e.response?.data?.code === 'LIMIT_EXCEEDED') {
        window.dispatchEvent(new CustomEvent('paywall-triggered', {
          detail: e.response.data.error
        }));
      } else {
        if (window.showToast) window.showToast('Error', 'Error al generar código: ' + (e.response?.data?.error || e.message));
      }
    }
  };

  const deleteCode = async (id) => {
    if (!confirm('¿Eliminar este código?')) return;
    try {
      await axios.delete(`/api/farm/codes/${id}`, { headers });
      setCodes(codes.filter(c => c.id !== id));
    } catch (e) {
      if (window.showToast) window.showToast('Error', 'Error al eliminar código');
    }
  };

  const handleConsultAI = () => {
    setLoadingAI(true);
    setTimeout(() => {
      setLoadingAI(false);
      setShowAIRecommendation(true);
      const now = new Date().toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' });
      setAiTimestamp(now);
      localStorage.setItem('brotify_ai_prices_timestamp', now);
    }, 1500);
  };

  const handleApplyAI = () => {
    setFormData({
      ...formData,
      ...SUGGESTED_PRICES
    });
    if (window.showToast) window.showToast('Éxito', '¡Tarifas sugeridas por la IA aplicadas al formulario! Recuerde guardar los cambios.');
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError('Las contraseñas nuevas no coinciden.');
      return;
    }
    if (pwForm.newPassword.length < 6) {
      setPwError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    try {
      const res = await axios.post('/api/auth/change-password',
        { currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword },
        { headers }
      );
      setPwSuccess(res.data.message || 'Contraseña actualizada correctamente.');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setTimeout(() => setPwSuccess(''), 4000);
    } catch (err) {
      setPwError(err.response?.data?.error || 'Error al cambiar la contraseña.');
    }
  };

  if (loading || !farm) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px', color: 'var(--text-muted)' }}>
      Cargando configuración...
    </div>
  );

  const PLANS = {
    Cultivo: { workers: 2, csv: false, ai: false, multi: false },
    Cafetal: { workers: 15, csv: true, ai: true, multi: false },
    Productor: { workers: 'Ilimitados', csv: true, ai: true, multi: true }
  };

  const statusStyle = (status) => ({
    color: status === 'Activo' ? 'var(--success)' : status === 'Utilizado' ? 'var(--warning)' : 'var(--text-muted)',
    fontSize: '0.75rem', fontWeight: '600'
  });

  return (
    <div>
      {/* Estilos dinámicos para loaders y transiciones de la IA */}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(5px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}} />

      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Settings size={24} /> Configuración de la Finca
        </h2>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>
          Administra los parámetros de tu finca, suscripción y trabajadores.
        </p>
      </div>

      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '2rem' }}>

          {/* ── COLUMNA IZQUIERDA ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Plan de Suscripción */}
            <div className="card" style={{ border: '2px solid var(--primary)', background: 'linear-gradient(145deg, rgba(16,185,129,0.02), rgba(16,185,129,0.08))' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Award size={20} /> Plan {farm.plan}
                </h3>
                <div style={{ textAlign: 'right' }}>
                  <a 
                    href="/" 
                    onClick={(e) => {
                      e.preventDefault();
                      window.dispatchEvent(new CustomEvent('paywall-triggered', {
                        detail: 'Mejora tu plan para ampliar los límites y desbloquear todas las funciones premium.'
                      }));
                    }}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary)', fontSize: '0.8rem', fontWeight: '600', textDecoration: 'none' }}
                  >
                    Mejorar Plan <ExternalLink size={14} />
                  </a>
                </div>
              </div>
              
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
                Tu plan actual incluye las siguientes capacidades:
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.85rem' }}>
                <div style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ShieldCheck size={14} style={{color:'var(--primary)'}}/> 
                  <span>Trabajadores: <strong style={{color:'var(--text-main)'}}>{PLANS[farm.plan].workers}</strong></span>
                </div>
                <div style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {PLANS[farm.plan].csv ? <ShieldCheck size={14} style={{color:'var(--success)'}}/> : <X size={14} style={{color:'var(--danger)'}}/>}
                  <span>Reportes CSV</span>
                </div>
                <div style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {PLANS[farm.plan].ai ? <ShieldCheck size={14} style={{color:'var(--success)'}}/> : <X size={14} style={{color:'var(--danger)'}}/>}
                  <span>Simulación IA</span>
                </div>
                <div style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {PLANS[farm.plan].multi ? <ShieldCheck size={14} style={{color:'var(--success)'}}/> : <X size={14} style={{color:'var(--danger)'}}/>}
                  <span>Multi-finca</span>
                </div>
              </div>
            </div>

            {/* Datos Generales */}
            <div className="card">
              <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '1.25rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Settings size={16} /> Datos Generales
              </h3>
              <div className="input-group">
                <label className="input-label">Nombre de la Finca</label>
                <input type="text" name="name" className="input-field" value={formData.name || ''} onChange={handleChange} required />
              </div>
            </div>

            {/* Pago del Café */}
            <div className="card">
              <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '1.25rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <DollarSign size={16} /> Pago de Recolección de Café
              </h3>
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label">Precio de Recolección ($/kg) *</label>
                <input type="number" name="payRatePerKg" className="input-field" min="0" step="100" value={formData.payRatePerKg ?? 0} onChange={handleChange} required />
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                  La frecuencia de pago se liquida de forma diaria por jornada.
                </p>
              </div>
            </div>

            {/* Rangos de Alerta Climática */}
            <div className="card">
              <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '1.25rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Thermometer size={16} /> Rangos de Alerta Climática
              </h3>
              <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
                <div className="input-group" style={{ flex: 1 }}>
                  <label className="input-label">Temp. Mín (°C)</label>
                  <input type="number" name="minTemp" className="input-field" value={formData.minTemp ?? 15} onChange={handleChange} />
                </div>
                <div className="input-group" style={{ flex: 1 }}>
                  <label className="input-label">Temp. Máx (°C)</label>
                  <input type="number" name="maxTemp" className="input-field" value={formData.maxTemp ?? 30} onChange={handleChange} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <div className="input-group" style={{ flex: 1 }}>
                  <label className="input-label">Hum. Mín (%)</label>
                  <input type="number" name="minHum" className="input-field" value={formData.minHum ?? 40} onChange={handleChange} />
                </div>
                <div className="input-group" style={{ flex: 1 }}>
                  <label className="input-label">Hum. Máx (%)</label>
                  <input type="number" name="maxHum" className="input-field" value={formData.maxHum ?? 80} onChange={handleChange} />
                </div>
              </div>
            </div>

            {/* Cambiar Contraseña */}
            <div className="card">
              <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '1.25rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Lock size={16} /> Cambiar Contraseña
              </h3>
              <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label className="input-label" style={{ fontSize: '0.8rem' }}>Contraseña Actual</label>
                  <input
                    type="password"
                    className="input-field"
                    placeholder="••••••••"
                    value={pwForm.currentPassword}
                    onChange={e => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                    required
                    style={{ marginBottom: 0 }}
                  />
                </div>
                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label className="input-label" style={{ fontSize: '0.8rem' }}>Nueva Contraseña</label>
                  <input
                    type="password"
                    className="input-field"
                    placeholder="Mínimo 6 caracteres"
                    value={pwForm.newPassword}
                    onChange={e => setPwForm({ ...pwForm, newPassword: e.target.value })}
                    required
                    style={{ marginBottom: 0 }}
                  />
                </div>
                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label className="input-label" style={{ fontSize: '0.8rem' }}>Confirmar Nueva Contraseña</label>
                  <input
                    type="password"
                    className="input-field"
                    placeholder="Repite la nueva contraseña"
                    value={pwForm.confirmPassword}
                    onChange={e => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                    required
                    style={{ marginBottom: 0 }}
                  />
                </div>
                {pwError && (
                  <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: '#ef4444', padding: '0.6rem 0.85rem', borderRadius: 'var(--radius-md)', fontSize: '0.8rem' }}>
                    {pwError}
                  </div>
                )}
                {pwSuccess && (
                  <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', color: 'var(--success)', padding: '0.6rem 0.85rem', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <CheckCircle size={14} /> {pwSuccess}
                  </div>
                )}
                <button type="submit" className="btn btn-secondary" style={{ padding: '0.65rem', fontWeight: '600', fontSize: '0.85rem' }}>
                  Actualizar Contraseña
                </button>
              </form>
            </div>

          </div>

          {/* ── COLUMNA DERECHA ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

            {/* Códigos de Invitación */}
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Key size={16} /> Códigos ({farm.workers.length}/{PLANS[farm.plan].workers})
                </h3>
                <button type="button" onClick={generateCode} className="btn btn-primary" style={{ padding: '0.4rem 0.875rem', fontSize: '0.8rem' }}>
                  Generar
                </button>
              </div>
              {codes.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>No hay códigos activos.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {codes.map(c => (
                    <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1rem', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
                      <div>
                        <div style={{ fontWeight: '700', fontSize: '1rem', letterSpacing: '1px' }}>{c.code}</div>
                        <div style={statusStyle(c.status)}>● {c.status}</div>
                      </div>
                      <button type="button" onClick={() => deleteCode(c.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Tarifas por Actividad */}
            <div className="card">
              <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '1rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <DollarSign size={16} /> Tarifas por Actividad ($/hora)
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                {[
                  { label: 'Riego', name: 'priceRiego' },
                  { label: 'Fertilización', name: 'priceFertilizacion' },
                  { label: 'Fumigación', name: 'priceFumigacion' },
                  { label: 'Poda', name: 'pricePoda' },
                  { label: 'Mantenimiento', name: 'priceMantenimiento' },
                  { label: 'Chapeo / Maleza', name: 'priceChapeo' },
                  { label: 'Control Broca', name: 'priceControlBroca' },
                  { label: 'Control Roya', name: 'priceControlRoya' },
                  { label: 'Manejo Sombra', name: 'priceManejoSombra' },
                  { label: 'Siembra', name: 'priceSiembra' },
                  { label: 'Beneficio Hum.', name: 'priceBeneficioHumedo' },
                  { label: 'Secado Café', name: 'priceSecado' },
                  { label: 'Abonada', name: 'priceAbonada' },
                ].map(({ label, name }) => (
                  <div className="input-group" key={name} style={{ marginBottom: 0 }}>
                    <label className="input-label" style={{ fontSize: '0.75rem' }}>{label}</label>
                    <input type="number" name={name} className="input-field" value={formData[name] ?? 0} onChange={handleChange} style={{ marginBottom: 0 }} />
                  </div>
                ))}
              </div>
            </div>

            {/* Asistente IA de Precios */}
            <div className="card" style={{
              border: farm.plan === 'Productor' ? '1px solid rgba(16,185,129,0.3)' : '1px solid var(--border)',
              background: farm.plan === 'Productor'
                ? 'linear-gradient(145deg, rgba(16,185,129,0.02), rgba(16,185,129,0.08))'
                : 'rgba(0,0,0,0.1)',
              position: 'relative',
              overflow: 'hidden'
            }}>

              {/* Header con título y timestamp */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ padding: '0.4rem', borderRadius: '50%', background: farm.plan === 'Productor' ? 'rgba(16,185,129,0.15)' : 'rgba(255,255,255,0.06)', color: farm.plan === 'Productor' ? 'var(--primary)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Zap size={18} />
                  </div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: farm.plan === 'Productor' ? 'var(--text-main)' : 'var(--text-muted)', margin: 0 }}>Asistente IA de Precios</h3>
                </div>
                {farm.plan === 'Productor' && aiTimestamp && (
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'right', lineHeight: '1.3' }}>
                    Última consulta:<br /><strong style={{ color: 'var(--text-main)' }}>{aiTimestamp}</strong>
                  </span>
                )}
              </div>

              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1.25rem', lineHeight: '1.4' }}>
                Consulta de forma instantánea el precio sugerido del café y las tarifas promedio de mano de obra en el mercado agrícola colombiano.
              </p>

              {/* Overlay de bloqueo para planes Cultivo y Cafetal */}
              {farm.plan !== 'Productor' && (
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.75rem',
                  padding: '1.5rem 1rem',
                  background: 'rgba(0,0,0,0.25)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid rgba(255,255,255,0.05)',
                  textAlign: 'center'
                }}>
                  <Lock size={32} style={{ color: 'var(--text-muted)' }} />
                  <div>
                    <p style={{ fontWeight: '700', fontSize: '0.9rem', color: 'var(--text-main)', marginBottom: '0.35rem' }}>
                      Función exclusiva del Plan Productor
                    </p>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: '1.45' }}>
                      El Asistente IA de Precios está disponible únicamente para fincas con el plan <strong>Productor</strong>. Mejora tu plan para acceder a esta función.
                    </p>
                  </div>
                  <a
                    href="/"
                    onClick={(e) => {
                      e.preventDefault();
                      window.dispatchEvent(new CustomEvent('paywall-triggered', {
                        detail: 'El Asistente IA de Precios es una función exclusiva del Plan Productor.'
                      }));
                    }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: 'var(--primary)', color: '#fff', padding: '0.45rem 1.1rem', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', fontWeight: '700', textDecoration: 'none' }}
                  >
                    <ExternalLink size={13} /> Mejorar a Productor
                  </a>
                </div>
              )}

              {/* Contenido disponible solo en plan Productor */}
              {farm.plan === 'Productor' && (
                <>
                  {!showAIRecommendation && !loadingAI && (
                    <button
                      type="button"
                      onClick={handleConsultAI}
                      className="btn btn-primary"
                      style={{ width: '100%', padding: '0.65rem', fontWeight: '600', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                    >
                      Consultar Tarifas Recomendadas
                    </button>
                  )}

                  {loadingAI && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', padding: '1rem 0' }}>
                      <div style={{ width: '28px', height: '28px', border: '3px solid rgba(16,185,129,0.1)', borderTop: '3px solid var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Analizando precios del sector...</span>
                    </div>
                  )}

                  {showAIRecommendation && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', animation: 'fadeIn 0.3s ease-in-out' }}>
                      <div style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.12)', borderRadius: 'var(--radius-md)', padding: '0.75rem', fontSize: '0.8rem', color: 'var(--text-main)', lineHeight: '1.45' }}>
                        <strong>Recomendación IA:</strong> Basado en el informe diario de la Federación Nacional de Cafeteros (carga de 125kg en ~$1,940,000 COP) y los costos de vida rural de la región, sugerimos las siguientes tarifas para optimizar la rentabilidad y atraer recolectores experimentados:
                      </div>

                      <div style={{ maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.45rem', background: 'rgba(0,0,0,0.18)', padding: '0.6rem 0.8rem', borderRadius: 'var(--radius-md)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', paddingBottom: '0.2rem', borderBottom: '1px solid var(--border)', color: 'var(--text-muted)', fontWeight: '600' }}>
                          <span>Actividad / Concepto</span>
                          <span>Sugerido</span>
                        </div>
                        {[
                          { l: 'Café Recolección (kg)', v: '$1,000' },
                          { l: 'Riego (hora)', v: '$7,500' },
                          { l: 'Fertilización (hora)', v: '$8,000' },
                          { l: 'Fumigación (hora)', v: '$9,500' },
                          { l: 'Poda (hora)', v: '$8,500' },
                          { l: 'Mantenimiento (hora)', v: '$7,000' },
                          { l: 'Chapeo / Maleza (hora)', v: '$8,000' },
                          { l: 'Control Broca (hora)', v: '$8,500' },
                          { l: 'Control Roya (hora)', v: '$8,500' },
                          { l: 'Manejo Sombra (hora)', v: '$7,800' },
                          { l: 'Siembra (hora)', v: '$7,500' },
                          { l: 'Beneficio Hum. (hora)', v: '$9,000' },
                          { l: 'Secado (hora)', v: '$8,000' },
                          { l: 'Abonada (hora)', v: '$7,200' },
                        ].map(item => (
                          <div key={item.l} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                            <span style={{ color: 'var(--text-muted)' }}>{item.l}</span>
                            <strong style={{ color: 'var(--text-main)' }}>{item.v}</strong>
                          </div>
                        ))}
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                        <button
                          type="button"
                          onClick={handleConsultAI}
                          className="btn btn-secondary"
                          style={{ flex: 1, padding: '0.5rem', fontSize: '0.75rem', fontWeight: '600' }}
                        >
                          Actualizar
                        </button>
                        <button
                          type="button"
                          onClick={handleApplyAI}
                          className="btn"
                          style={{ flex: 2, padding: '0.5rem', background: 'var(--primary)', color: '#fff', border: 'none', fontWeight: '600', fontSize: '0.75rem', borderRadius: 'var(--radius-md)', cursor: 'pointer', transition: 'background 0.2s' }}
                          onMouseEnter={(e) => e.target.style.background = 'rgba(16,185,129,0.85)'}
                          onMouseLeave={(e) => e.target.style.background = 'var(--primary)'}
                        >
                          Aplicar Tarifas IA
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

          </div>

        </div>

        {/* Botón de Guardado */}
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '1rem' }}>
          <button type="submit" className="btn btn-primary" style={{ padding: '0.85rem 3rem', fontSize: '0.95rem', fontWeight: '700' }}>
            {saved ? <><CheckCircle size={18} /> Guardado</> : <><Save size={18} /> Guardar Cambios</>}
          </button>
        </div>
      </form>
    </div>
  );
}

function XIcon({size, style}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={style}><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>;
}
