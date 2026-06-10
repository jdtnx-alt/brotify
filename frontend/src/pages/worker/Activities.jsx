import { useState, useEffect } from 'react';
import { List, Calendar as CalendarIcon, Check, AlertTriangle, X, Coffee, Clock } from 'lucide-react';
import axios from 'axios';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import format from 'date-fns/format';
import parse from 'date-fns/parse';
import startOfWeek from 'date-fns/startOfWeek';
import getDay from 'date-fns/getDay';
import es from 'date-fns/locale/es';
import 'react-big-calendar/lib/css/react-big-calendar.css';

import { offlineRequest } from '../../utils/offlineSync';

const localizer = dateFnsLocalizer({ format, parse, startOfWeek, getDay, locales: { es } });

export default function WorkerActivities() {
  const [view, setView] = useState('list');
  const [activities, setActivities] = useState([]);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportMsg, setReportMsg] = useState('');
  const [reportSent, setReportSent] = useState(false);

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchActivities = async () => {
    try {
      const res = await offlineRequest({ method: 'get', url: '/api/activities', headers });
      setActivities(res.data || []);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    fetchActivities();
    window.addEventListener('offline-sync-completed', fetchActivities);
    return () => window.removeEventListener('offline-sync-completed', fetchActivities);
  }, []);

  // Marcar como completada
  const markComplete = async (id) => {
    try {
      const res = await offlineRequest({ method: 'put', url: `/api/activities/${id}/complete`, data: {}, headers });
      if (res.data?.offline) {
        if (window.showToast) window.showToast('Guardado Local', 'Actividad completada localmente (sin conexión).');
      } else {
        if (window.showToast) window.showToast('Éxito', 'Actividad completada con éxito.');
      }
      setActivities(prev => prev.map(a => a.id === id ? { ...a, isCompleted: true } : a));
    } catch (e) {
      if (window.showToast) window.showToast('Error', 'No se pudo completar la actividad.');
    }
  };

  // Enviar reporte
  const sendReport = async () => {
    if (!reportMsg.trim()) return;
    try {
      const res = await offlineRequest({ method: 'post', url: '/api/activities/report', data: { message: reportMsg }, headers });
      if (res.data?.offline) {
        if (window.showToast) window.showToast('Guardado Local', 'Reporte guardado localmente (sin conexión). Se enviará cuando recuperes señal.');
      } else {
        if (window.showToast) window.showToast('Éxito', 'Reporte enviado al dueño de la finca.');
      }
      setReportSent(true);
      setReportMsg('');
      setTimeout(() => { setShowReportModal(false); setReportSent(false); }, 2000);
    } catch (e) {
      if (window.showToast) window.showToast('Error', 'No se pudo enviar el reporte.');
    }
  };

  const events = activities.map(a => ({
    title: a.type,
    start: new Date(a.date),
    end: a.endDate ? new Date(a.endDate) : new Date(a.date),
    allDay: true,
    resource: a
  }));

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h2 style={{ fontSize: '1.5rem' }}>Mis Actividades</h2>
        <button onClick={() => setShowReportModal(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', background: 'rgba(239,68,68,0.1)', color: 'var(--danger)', border: '1px solid var(--danger)', borderRadius: 'var(--radius-md)', cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem' }}>
          <AlertTriangle size={16} /> Reportar Problema
        </button>
      </div>

      {/* Modal Reporte */}
      {showReportModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div className="card" style={{ width: '100%', maxWidth: '450px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--danger)' }}>Reportar Problema</h3>
              <button onClick={() => setShowReportModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}><X size={20} /></button>
            </div>
            {reportSent ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--success)' }}>
                <Check size={48} style={{ marginBottom: '1rem' }} />
                <p style={{ fontWeight: '600' }}>¡Reporte enviado al dueño correctamente!</p>
              </div>
            ) : (
              <>
                <div className="input-group">
                  <label className="input-label">Describe el problema</label>
                  <textarea className="input-field" rows="4" value={reportMsg} onChange={e => setReportMsg(e.target.value)} placeholder="Ej: La manguera de riego del lote 2 está rota..." style={{ resize: 'vertical' }} />
                </div>
                <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                  <button onClick={() => setShowReportModal(false)} className="btn btn-secondary" style={{ flex: 1 }}>Cancelar</button>
                  <button onClick={sendReport} className="btn btn-primary" style={{ flex: 1, background: 'var(--danger)', borderColor: 'var(--danger)' }}>Enviar Reporte</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1.5rem', gap: '0.25rem' }}>
          <div style={{ display: 'flex', background: 'var(--background)', borderRadius: '0.5rem', padding: '0.25rem' }}>
            <button onClick={() => setView('list')} style={{ padding: '0.5rem 0.75rem', borderRadius: '0.25rem', background: view === 'list' ? 'var(--primary)' : 'transparent', color: view === 'list' ? '#fff' : 'var(--text-muted)', border: 'none', cursor: 'pointer' }}>
              <List size={18} />
            </button>
            <button onClick={() => setView('calendar')} style={{ padding: '0.5rem 0.75rem', borderRadius: '0.25rem', background: view === 'calendar' ? 'var(--primary)' : 'transparent', color: view === 'calendar' ? '#fff' : 'var(--text-muted)', border: 'none', cursor: 'pointer' }}>
              <CalendarIcon size={18} />
            </button>
          </div>
        </div>

        {view === 'list' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {activities.length === 0 && (
              <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                <CalendarIcon size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                <p>No tienes actividades asignadas aún.</p>
              </div>
            )}
            {activities.map(act => (
              <div key={act.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '1.25rem', background: act.isCompleted ? 'rgba(16,185,129,0.05)' : 'var(--background)', border: `1px solid ${act.isCompleted ? 'rgba(16,185,129,0.2)' : 'var(--border)'}`, borderRadius: 'var(--radius-md)', gap: '1rem' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                    {act.type === 'Recolección de café' ? <Coffee size={18} style={{ color: 'var(--primary)' }} /> : <CalendarIcon size={18} style={{ color: 'var(--text-muted)' }} />}
                    <span style={{ fontWeight: '700' }}>{act.type}</span>
                    <span style={{ padding: '0.2rem 0.6rem', borderRadius: '999px', fontSize: '0.7rem', fontWeight: '600', background: act.isCompleted ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)', color: act.isCompleted ? 'var(--success)' : 'var(--warning)' }}>
                      {act.isCompleted ? 'Completada' : 'Pendiente'}
                    </span>
                  </div>
                  {act.description && <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>{act.description}</p>}
                  <div style={{ display: 'flex', gap: '1rem', fontSize: '0.8rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                    <span>
                      <CalendarIcon size={12} style={{display: 'inline', marginRight: '4px', verticalAlign: 'middle'}}/> 
                      {new Date(act.date).toLocaleDateString()}
                      {act.endDate ? ` - ${new Date(act.endDate).toLocaleDateString()}` : (act.isUntilCompletion ? ' - Hasta finalizar' : '')}
                    </span>
                    {act.startTime && <span><Clock size={12} style={{display: 'inline', marginRight: '4px', verticalAlign: 'middle'}}/> {act.startTime}</span>}
                    {act.durationHours && <span><Clock size={12} style={{display: 'inline', marginRight: '4px', verticalAlign: 'middle'}}/> {act.durationHours}h</span>}
                    {act.amountCollectedKg && <span><Coffee size={12} style={{display: 'inline', marginRight: '4px', verticalAlign: 'middle'}}/> {act.amountCollectedKg} kg</span>}
                  </div>
                  {act.dailyCoffeeRecords && act.dailyCoffeeRecords.length > 0 && (
                    <div style={{ marginTop: '0.75rem', padding: '0.5rem 0.75rem', background: 'rgba(255,255,255,0.01)', border: '1px dashed var(--border)', borderRadius: 'var(--radius-sm)', maxWidth: '280px' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>Desglose diario de recolección:</span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                        {act.dailyCoffeeRecords.map(rec => (
                          <div key={rec.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                            <span>{new Date(rec.date).toLocaleDateString()}:</span>
                            <strong style={{ color: 'var(--success)' }}>{rec.amountCollectedKg} kg</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                {!act.isCompleted && (
                  <button onClick={() => markComplete(act.id)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', background: 'rgba(16,185,129,0.12)', color: 'var(--success)', border: '1px solid var(--success)', borderRadius: 'var(--radius-md)', cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem', flexShrink: 0 }}>
                    <Check size={16} /> Completar
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div style={{ height: '500px' }}>
            <Calendar
              localizer={localizer}
              events={events}
              startAccessor="start"
              endAccessor="end"
              style={{ height: '100%' }}
              culture="es"
              messages={{ next: 'Sig', previous: 'Ant', today: 'Hoy', month: 'Mes', week: 'Semana', day: 'Día', agenda: 'Agenda', noEventsInRange: 'Sin actividades' }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
