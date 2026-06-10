import { useState, useEffect, useRef } from 'react';
import { Plus, Search, Calendar as CalendarIcon, List, Coffee, X, Trash2, Edit2, Check } from 'lucide-react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import format from 'date-fns/format';
import parse from 'date-fns/parse';
import startOfWeek from 'date-fns/startOfWeek';
import getDay from 'date-fns/getDay';
import es from 'date-fns/locale/es';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { offlineRequest } from '../../utils/offlineSync';

const localizer = dateFnsLocalizer({ format, parse, startOfWeek, getDay, locales: { es } });

const ACTIVITY_TYPES = [
  'Recolección de café',
  'Riego',
  'Fertilización',
  'Fumigación',
  'Poda',
  'Mantenimiento',
  'Chapeo / Control de malezas',
  'Control de broca',
  'Control de roya',
  'Manejo de sombra',
  'Siembra / Resiembra',
  'Beneficio húmedo',
  'Secado del café',
  'Abonada / Compostaje',
];

const PRICE_FIELD_MAP = {
  'Riego': 'priceRiego', 'Fertilización': 'priceFertilizacion',
  'Fumigación': 'priceFumigacion', 'Poda': 'pricePoda',
  'Mantenimiento': 'priceMantenimiento', 'Chapeo / Control de malezas': 'priceChapeo',
  'Control de broca': 'priceControlBroca', 'Control de roya': 'priceControlRoya',
  'Manejo de sombra': 'priceManejoSombra', 'Siembra / Resiembra': 'priceSiembra',
  'Beneficio húmedo': 'priceBeneficioHumedo', 'Secado del café': 'priceSecado',
  'Abonada / Compostaje': 'priceAbonada',
};

const REQUIRED_PRICE_FIELDS = [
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

export default function Activities() {
  const [view, setView] = useState('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [activities, setActivities] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [farm, setFarm] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ 
    type: 'Recolección de café', 
    description: '', 
    workerId: '', 
    date: new Date().toISOString().split('T')[0], 
    endDate: '',
    isUntilCompletion: true,
    hoursPerDay: 8,
    startTime: '', 
    durationHours: '', 
    amountCollectedKg: '' 
  });

  // States for coffee daily records modal
  const [selectedCoffeeAct, setSelectedCoffeeAct] = useState(null);
  const [dailyWeight, setDailyWeight] = useState('');
  const [dailyDate, setDailyDate] = useState(new Date().toISOString().split('T')[0]);
  const [totalWeight, setTotalWeight] = useState('');

  const hasUnassignedPrices = farm
    ? REQUIRED_PRICE_FIELDS.some(field => !farm[field] || farm[field] <= 0)
    : false;

  const handleNewActivity = () => {
    if (hasUnassignedPrices) {
      if (window.showToast) {
        window.showToast('Alerta', 'No se pueden crear ni asignar actividades porque hay tarifas o precios sin asignar en la configuración. Por favor, complete todos los precios en la sección de Configuración primero.');
      }
      return;
    }
    setShowModal(true);
  };

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchData = async () => {
    try {
      const [actRes, farmRes] = await Promise.all([
        offlineRequest({ method: 'get', url: '/api/activities', headers }),
        offlineRequest({ method: 'get', url: '/api/farm', headers })
      ]);
      setActivities(actRes.data || []);
      setFarm(farmRes.data);
      setWorkers(farmRes.data?.workers || []);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    fetchData();
    window.addEventListener('offline-sync-completed', fetchData);
    return () => window.removeEventListener('offline-sync-completed', fetchData);
  }, []);

  // Calcular valor estimado en tiempo real
  const calcPreview = () => {
    if (!farm) return null;
    if (form.type === 'Recolección de café') {
      const kg = parseFloat(form.amountCollectedKg) || 0;
      return kg > 0 ? kg * (farm.payRatePerKg || 0) : null;
    }
    const priceField = PRICE_FIELD_MAP[form.type];
    const rate = priceField ? (farm[priceField] || 0) : 0;
    
    let hours = parseFloat(form.durationHours) || 0;
    if (!form.isUntilCompletion && form.date && form.endDate && form.hoursPerDay) {
      const start = new Date(form.date);
      const end = new Date(form.endDate);
      start.setHours(0,0,0,0);
      end.setHours(0,0,0,0);
      const diffTime = Math.abs(end - start);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      hours = diffDays * (parseFloat(form.hoursPerDay) || 0);
    }
    return hours > 0 && rate > 0 ? hours * rate : null;
  };
  const preview = calcPreview();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const dataToSend = {
        ...form,
        endDate: form.isUntilCompletion ? null : form.endDate,
      };
      const res = await offlineRequest({ method: 'post', url: '/api/activities', data: dataToSend, headers });
      if (res.data?.offline) {
        if (window.showToast) window.showToast('Info', 'Actividad guardada localmente (sin conexión). Se sincronizará automáticamente.');
      }
      setShowModal(false);
      setForm({ 
        type: 'Recolección de café', 
        description: '', 
        workerId: '', 
        date: new Date().toISOString().split('T')[0], 
        endDate: '',
        isUntilCompletion: true,
        hoursPerDay: 8,
        startTime: '', 
        durationHours: '', 
        amountCollectedKg: '' 
      });
      fetchData();
    } catch (e) {
      if (window.showToast) window.showToast('Error', 'Error al crear actividad: ' + (e.response?.data?.error || e.message));
    }
  };

  const handleOpenCoffeeModal = (act) => {
    setSelectedCoffeeAct(act);
    setDailyWeight('');
    setDailyDate(new Date().toISOString().split('T')[0]);
    setTotalWeight(act.amountCollectedKg || '');
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Está seguro de que desea eliminar esta actividad?')) return;
    try {
      const res = await offlineRequest({
        method: 'delete',
        url: `/api/activities/${id}`,
        headers
      });
      if (res.data?.offline) {
        if (window.showToast) window.showToast('Info', 'Actividad eliminada localmente (sin conexión).');
      }
      fetchData();
    } catch (e) {
      if (window.showToast) window.showToast('Error', 'Error al eliminar la actividad: ' + (e.response?.data?.error || e.message));
    }
  };

  const handleSaveWeight = async (id, weightVal) => {
    const parsed = parseFloat(weightVal);
    if (isNaN(parsed) || parsed < 0) {
      if (window.showToast) window.showToast('Alerta', 'Por favor ingrese un peso válido mayor o igual a 0');
      return;
    }
    try {
      const res = await offlineRequest({
        method: 'put',
        url: `/api/activities/${id}/weight`,
        data: { amountCollectedKg: parsed },
        headers
      });
      if (res.data?.offline) {
        if (window.showToast) window.showToast('Info', 'Peso registrado localmente (sin conexión).');
      }
      if (typeof setEditingWeightId === 'function') setEditingWeightId(null);
      fetchData();
    } catch (e) {
      if (window.showToast) window.showToast('Error', 'Error al registrar peso: ' + (e.response?.data?.error || e.message));
    }
  };


  const filtered = activities.filter(a =>
    (a.worker?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.type.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (a.description || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const events = activities.map(a => ({
    title: `${a.type} — ${a.worker?.name}`,
    start: new Date(a.date),
    end: new Date(a.date),
    allDay: true,
    resource: a
  }));

  return (
    <div>
      {hasUnassignedPrices && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.08)',
          border: '1px solid rgba(239, 68, 68, 0.25)',
          color: '#ef4444',
          padding: '1rem',
          borderRadius: 'var(--radius-md)',
          marginBottom: '1.5rem',
          fontSize: '0.9rem',
          lineHeight: '1.5',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem'
        }}>
          <div style={{ fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>⚠️ Configuración Requerida: Tarifas Incompletas</span>
          </div>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            Existen tarifas o precios de recolección sin asignar (en $0 o vacíos) en la configuración de la finca. 
            Para poder crear o asignar actividades, debe ir a la sección de configuración y asignar todos los precios de mano de obra.
          </p>
          <div>
            <Link to="/app/owner/config" style={{ color: '#ef4444', fontWeight: '700', textDecoration: 'underline', fontSize: '0.85rem' }}>
              Ir a Configuración ahora →
            </Link>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem' }}>Gestión de Actividades</h2>
        <button 
          onClick={handleNewActivity} 
          className="btn btn-primary" 
          style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '0.5rem',
            opacity: hasUnassignedPrices ? 0.6 : 1,
            cursor: hasUnassignedPrices ? 'not-allowed' : 'pointer'
          }}
          title={hasUnassignedPrices ? "Debe configurar todos los precios de la finca antes de crear actividades" : ""}
        >
          <Plus size={18} /> Nueva Actividad
        </button>
      </div>

      {/* Modal Crear Actividad */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div className="card" style={{ width: '100%', maxWidth: '550px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700' }}>Nueva Actividad</h3>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}><X size={22} /></button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="input-group">
                <label className="input-label">Tipo de Actividad *</label>
                <select className="input-field" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} required style={{ color: 'var(--text-main)' }}>
                  {ACTIVITY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              <div className="input-group">
                <label className="input-label">Trabajador Responsable *</label>
                <select className="input-field" value={form.workerId} onChange={e => setForm({ ...form, workerId: e.target.value })} required style={{ color: 'var(--text-main)' }}>
                  <option value="">Seleccionar trabajador...</option>
                  {workers.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>

              <div className="input-group">
                <label className="input-label">Descripción</label>
                <textarea className="input-field" rows="3" style={{ resize: 'vertical' }} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Detalles adicionales de la actividad..." />
              </div>

              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <div className="input-group" style={{ flex: '1 1 200px' }}>
                  <label className="input-label">Fecha de Inicio *</label>
                  <input type="date" className="input-field" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required />
                </div>
                <div className="input-group" style={{ flex: '1 1 200px' }}>
                  <label className="input-label">Hora de Inicio</label>
                  <input type="time" className="input-field" value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1rem', flexDirection: 'column', background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                <label className="input-label" style={{ marginBottom: '0.25rem' }}>Fecha de Finalización</label>
                <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '0.5rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
                    <input type="radio" checked={form.isUntilCompletion} onChange={() => setForm({ ...form, isUntilCompletion: true, endDate: '' })} />
                    Hasta finalizar tarea
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
                    <input type="radio" checked={!form.isUntilCompletion} onChange={() => setForm({ ...form, isUntilCompletion: false, endDate: new Date().toISOString().split('T')[0] })} />
                    Fecha específica
                  </label>
                </div>

                {!form.isUntilCompletion && (
                  <div className="input-group">
                    <label className="input-label">Seleccionar Fecha Fin *</label>
                    <input type="date" className="input-field" value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} required={!form.isUntilCompletion} min={form.date} />
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '1rem' }}>
                <div className="input-group" style={{ flex: 1 }}>
                  <label className="input-label">Horas por Día (Jornada)</label>
                  <input type="number" className="input-field" min="1" max="24" step="0.5" value={form.hoursPerDay} onChange={e => setForm({ ...form, hoursPerDay: e.target.value })} placeholder="ej: 8" />
                </div>
                {form.type !== 'Recolección de café' && (
                  <div className="input-group" style={{ flex: 1 }}>
                    <label className="input-label">Duración Total Manual (horas)</label>
                    <input type="number" className="input-field" min="0.5" step="0.5" value={form.durationHours} onChange={e => setForm({ ...form, durationHours: e.target.value })} placeholder="Calculará auto si pones fecha fin" disabled={!form.isUntilCompletion && !!form.endDate && !!form.hoursPerDay} />
                  </div>
                )}
              </div>



              {preview !== null && (
                <div style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.25)', borderRadius: 'var(--radius-md)', padding: '0.875rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Valor estimado a pagar</span>
                  <span style={{ fontSize: '1.25rem', fontWeight: '800', color: 'var(--primary)' }}>
                    ${preview.toLocaleString('es-CO', { minimumFractionDigits: 0 })}
                  </span>
                </div>
              )}

              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary" style={{ flex: 1 }}>Cancelar</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Guardar Actividad</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Registrar Peso Café */}
      {selectedCoffeeAct && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div className="card" style={{ width: '100%', maxWidth: '550px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700' }}>Registrar Peso - Recolección de Café</h3>
              <button onClick={() => setSelectedCoffeeAct(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}><X size={22} /></button>
            </div>
            
            <p style={{ marginBottom: '1rem', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              Trabajador: <strong>{selectedCoffeeAct.worker?.name}</strong><br />
              Total Actual: <strong>{selectedCoffeeAct.amountCollectedKg || 0} kg</strong>
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              
              {/* Opción A: Sumar Diaria */}
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <h4 style={{ fontWeight: '700', fontSize: '0.9rem', marginBottom: '0.75rem', color: 'var(--success)' }}>Opción A: Sumar Diaria</h4>
                  <div className="input-group" style={{ marginBottom: '0.75rem' }}>
                    <label className="input-label">Cantidad (kg)</label>
                    <input 
                      type="number" 
                      className="input-field" 
                      placeholder="ej: 20" 
                      value={dailyWeight} 
                      onChange={e => setDailyWeight(e.target.value)} 
                      min="0"
                      step="0.1"
                    />
                  </div>
                  <div className="input-group" style={{ marginBottom: '0.75rem' }}>
                    <label className="input-label">Fecha</label>
                    <input 
                      type="date" 
                      className="input-field" 
                      value={dailyDate} 
                      onChange={e => setDailyDate(e.target.value)} 
                    />
                  </div>
                </div>
                <button 
                  type="button" 
                  className="btn btn-primary" 
                  style={{ width: '100%', fontSize: '0.8rem', padding: '0.5rem', background: 'var(--success)', borderColor: 'var(--success)' }}
                  onClick={async () => {
                    const parsed = parseFloat(dailyWeight);
                    if (isNaN(parsed) || parsed < 0) {
                      if (window.showToast) window.showToast('Alerta', 'Ingrese una cantidad válida');
                      return;
                    }
                    try {
                      const res = await offlineRequest({
                        method: 'post',
                        url: `/api/activities/${selectedCoffeeAct.id}/daily-coffee`,
                        data: { amountCollectedKg: parsed, date: dailyDate },
                        headers
                      });
                      if (res.data?.offline) {
                        if (window.showToast) window.showToast('Info', 'Registro diario guardado localmente (sin conexión).');
                      }
                      setSelectedCoffeeAct(null);
                      fetchData();
                    } catch (err) {
                      if (err.response?.data?.code === 'LIMIT_EXCEEDED') {
                        window.dispatchEvent(new CustomEvent('paywall-triggered', {
                          detail: err.response.data.error
                        }));
                      } else {
                        if (window.showToast) window.showToast('Error', 'Error: ' + (err.response?.data?.error || err.message));
                      }
                    }
                  }}
                >
                  Sumar al Total
                </button>
              </div>

              {/* Opción B: Editar Total */}
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <h4 style={{ fontWeight: '700', fontSize: '0.9rem', marginBottom: '0.75rem', color: 'var(--primary)' }}>Opción B: Establecer Total</h4>
                  <div className="input-group" style={{ marginBottom: '0.75rem' }}>
                    <label className="input-label">Cantidad Total (kg)</label>
                    <input 
                      type="number" 
                      className="input-field" 
                      placeholder="ej: 120" 
                      value={totalWeight} 
                      onChange={e => setTotalWeight(e.target.value)} 
                      min="0"
                      step="0.1"
                    />
                  </div>
                </div>
                <button 
                  type="button" 
                  className="btn btn-primary" 
                  style={{ width: '100%', fontSize: '0.8rem', padding: '0.5rem', marginTop: '1rem' }}
                  onClick={async () => {
                    const parsed = parseFloat(totalWeight);
                    if (isNaN(parsed) || parsed < 0) {
                      if (window.showToast) window.showToast('Alerta', 'Ingrese una cantidad total válida');
                      return;
                    }
                    try {
                      const res = await offlineRequest({
                        method: 'put',
                        url: `/api/activities/${selectedCoffeeAct.id}/weight`,
                        data: { amountCollectedKg: parsed },
                        headers
                      });
                      if (res.data?.offline) {
                        if (window.showToast) window.showToast('Info', 'Total guardado localmente (sin conexión).');
                      }
                      setSelectedCoffeeAct(null);
                      fetchData();
                    } catch (err) {
                      if (err.response?.data?.code === 'LIMIT_EXCEEDED') {
                        window.dispatchEvent(new CustomEvent('paywall-triggered', {
                          detail: err.response.data.error
                        }));
                      } else {
                        if (window.showToast) window.showToast('Error', 'Error: ' + (err.response?.data?.error || err.message));
                      }
                    }
                  }}
                >
                  Guardar Total
                </button>
              </div>

            </div>

            {/* Desglose Historial Diario */}
            <div style={{ background: 'rgba(255,255,255,0.01)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px dashed var(--border)' }}>
              <h4 style={{ fontWeight: '700', fontSize: '0.9rem', marginBottom: '0.5rem' }}>Desglose de Recolecciones Diarias</h4>
              {selectedCoffeeAct.dailyCoffeeRecords && selectedCoffeeAct.dailyCoffeeRecords.length > 0 ? (
                <div style={{ maxHeight: '150px', overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                        <th style={{ padding: '0.25rem 0.5rem', textAlign: 'left' }}>Fecha</th>
                        <th style={{ padding: '0.25rem 0.5rem', textAlign: 'right' }}>Cantidad</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedCoffeeAct.dailyCoffeeRecords.map(rec => (
                        <tr key={rec.id} style={{ borderBottom: '1px solid var(--border)' }}>
                          <td style={{ padding: '0.25rem 0.5rem' }}>{new Date(rec.date).toLocaleDateString()}</td>
                          <td style={{ padding: '0.25rem 0.5rem', textAlign: 'right', fontWeight: '600' }}>{rec.amountCollectedKg} kg</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                  No hay registros diarios individuales guardados.
                </p>
              )}
            </div>

            <button type="button" onClick={() => setSelectedCoffeeAct(null)} className="btn btn-secondary" style={{ width: '100%', marginTop: '1.5rem' }}>
              Cerrar
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: '320px' }}>
            <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input type="text" className="input-field" placeholder="Buscar por trabajador, tipo o descripción..." style={{ paddingLeft: '2.75rem', marginBottom: 0 }} value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </div>
          <div style={{ display: 'flex', background: 'var(--background)', borderRadius: '0.5rem', padding: '0.25rem', gap: '0.25rem' }}>
            <button onClick={() => setView('list')} title="Vista lista" style={{ padding: '0.5rem 0.75rem', borderRadius: '0.25rem', background: view === 'list' ? 'var(--primary)' : 'transparent', color: view === 'list' ? '#fff' : 'var(--text-muted)', border: 'none', cursor: 'pointer' }}><List size={18} /></button>
            <button onClick={() => setView('calendar')} title="Vista calendario" style={{ padding: '0.5rem 0.75rem', borderRadius: '0.25rem', background: view === 'calendar' ? 'var(--primary)' : 'transparent', color: view === 'calendar' ? '#fff' : 'var(--text-muted)', border: 'none', cursor: 'pointer' }}><CalendarIcon size={18} /></button>
          </div>
        </div>

        {view === 'list' ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border)', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>Tipo</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Trabajador</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Fecha Inicio</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Fecha Fin</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Duración</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Recolectado</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Valor</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Estado</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr><td colSpan="8" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>No hay actividades registradas</td></tr>
                )}
                {filtered.map(act => (
                  <tr key={act.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '0.875rem 1rem', fontWeight: '500' }}>{act.type}</td>
                    <td style={{ padding: '0.875rem 1rem' }}>{act.worker?.name || '—'}</td>
                    <td style={{ padding: '0.875rem 1rem' }}>{new Date(act.date).toLocaleDateString()}</td>
                    <td style={{ padding: '0.875rem 1rem' }}>
                      {act.endDate ? new Date(act.endDate).toLocaleDateString() : (act.isUntilCompletion ? 'Hasta finalizar' : '—')}
                    </td>
                    <td style={{ padding: '0.875rem 1rem' }}>{act.durationHours ? `${act.durationHours}h` : '—'}</td>
                    <td style={{ padding: '0.875rem 1rem' }}>
                      {act.type === 'Recolección de café' ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          {act.amountCollectedKg ? (
                            <>
                              <span>{act.amountCollectedKg} kg</span>
                              <button 
                                onClick={() => handleOpenCoffeeModal(act)}
                                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '2px' }}
                                title="Gestionar Recolección"
                              >
                                <Edit2 size={12} />
                              </button>
                            </>
                          ) : (
                            <button 
                              onClick={() => handleOpenCoffeeModal(act)}
                              style={{ background: 'rgba(16,185,129,0.08)', color: 'var(--success)', border: '1px dashed var(--success)', borderRadius: '4px', padding: '0.25rem 0.5rem', fontSize: '0.75rem', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s' }}
                            >
                              + Registrar kg
                            </button>
                          )}
                        </div>
                      ) : (
                        act.amountCollectedKg ? `${act.amountCollectedKg} kg` : '—'
                      )}
                    </td>
                    <td style={{ padding: '0.875rem 1rem', fontWeight: '600', color: 'var(--primary)' }}>
                      {act.calculatedValue > 0 ? `$${act.calculatedValue.toLocaleString('es-CO')}` : '—'}
                    </td>
                    <td style={{ padding: '0.875rem 1rem' }}>
                      <span style={{ padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: '600', background: act.isCompleted ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)', color: act.isCompleted ? 'var(--success)' : 'var(--warning)' }}>
                        {act.isCompleted ? 'Completada' : 'Pendiente'}
                      </span>
                    </td>
                    <td style={{ padding: '0.875rem 1rem' }}>
                      <button 
                        onClick={() => handleDelete(act.id)}
                        style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'color 0.2s' }}
                        title="Eliminar Actividad"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ height: '550px' }}>
            <Calendar
              localizer={localizer}
              events={events}
              startAccessor="start"
              endAccessor="end"
              style={{ height: '100%' }}
              culture="es"
              messages={{ next: 'Sig', previous: 'Ant', today: 'Hoy', month: 'Mes', week: 'Semana', day: 'Día', agenda: 'Agenda', noEventsInRange: 'Sin actividades en este rango' }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
