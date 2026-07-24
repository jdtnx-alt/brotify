import { useState, useEffect } from 'react';
import { Users, Trash2, ClipboardList, Info } from 'lucide-react';
import axios from 'axios';

const PLAN_LIMITS = { Cultivo: 2, Cafetal: 15, Productor: Infinity };

export default function WorkersPanel() {
  const [workers, setWorkers] = useState([]);
  const [reports, setReports] = useState([]);
  const [farm, setFarm] = useState(null);
  const [tab, setTab] = useState('workers'); // 'workers' | 'reports'

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchWorkers = async () => {
    try {
      const res = await axios.get('/api/farm/workers', { headers });
      setWorkers(res.data);
    } catch (e) { console.error(e); }
  };

  const fetchFarm = async () => {
    try {
      const res = await axios.get('/api/farm', { headers });
      setFarm(res.data);
    } catch (e) { console.error(e); }
  };

  const fetchReports = async () => {
    try {
      const res = await axios.get('/api/activities/reports', { headers });
      setReports(res.data);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    fetchWorkers();
    fetchReports();
    fetchFarm();
  }, []);

  const removeWorker = async (id) => {
    if (!confirm('¿Seguro que deseas desvincular este trabajador de tu finca?')) return;
    try {
      await axios.delete(`/api/farm/workers/${id}`, { headers });
      fetchWorkers();
    } catch (e) {
      if (window.showToast) window.showToast('Error', 'No se pudo desvincular al trabajador.');
    }
  };

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Users size={24} /> Gestión de Personal
        </h2>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>
          Administra los trabajadores vinculados a tu finca y revisa sus reportes de problemas.
        </p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0', marginBottom: '2rem', borderBottom: '2px solid var(--border)' }}>
        <button
          onClick={() => setTab('workers')}
          style={{ padding: '0.75rem 1.5rem', fontWeight: '600', background: 'none', border: 'none', cursor: 'pointer', borderBottom: tab === 'workers' ? '2px solid var(--primary)' : '2px solid transparent', color: tab === 'workers' ? 'var(--primary)' : 'var(--text-muted)', marginBottom: '-2px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Users size={18} /> Trabajadores ({workers.length})
        </button>
        <button
          onClick={() => setTab('reports')}
          style={{ padding: '0.75rem 1.5rem', fontWeight: '600', background: 'none', border: 'none', cursor: 'pointer', borderBottom: tab === 'reports' ? '2px solid var(--primary)' : '2px solid transparent', color: tab === 'reports' ? 'var(--primary)' : 'var(--text-muted)', marginBottom: '-2px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <ClipboardList size={18} /> Reportes de Problemas ({reports.length})
        </button>
      </div>

      {tab === 'workers' && (
        <div>
          {/* Indicador de uso del plan */}
          {farm && (() => {
            const limit = PLAN_LIMITS[farm.plan];
            const pct = limit === Infinity ? 0 : Math.min(100, (workers.length / limit) * 100);
            const isNearLimit = limit !== Infinity && workers.length >= limit - 1;
            const isAtLimit = limit !== Infinity && workers.length >= limit;
            return (
              <div style={{ background: 'var(--surface)', border: `1px solid ${isAtLimit ? 'rgba(239,68,68,0.4)' : isNearLimit ? 'rgba(245,158,11,0.4)' : 'var(--border)'}`, borderRadius: 'var(--radius-md)', padding: '0.85rem 1.25rem', marginBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: '600', color: 'var(--text-muted)' }}>
                    Trabajadores vinculados
                  </span>
                  <span style={{ fontSize: '0.9rem', fontWeight: '700', color: isAtLimit ? '#ef4444' : isNearLimit ? '#f59e0b' : 'var(--text-main)' }}>
                    {workers.length} / {limit === Infinity ? '∞' : limit}
                  </span>
                </div>
                {limit !== Infinity && (
                  <div style={{ height: '6px', borderRadius: '999px', background: 'var(--border)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, borderRadius: '999px', background: isAtLimit ? '#ef4444' : isNearLimit ? '#f59e0b' : 'var(--primary)', transition: 'width 0.4s ease' }} />
                  </div>
                )}
                {isAtLimit && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: '#ef4444' }}>
                    <Info size={13} /> Límite alcanzado para el plan <strong>{farm.plan}</strong>. Mejora tu plan para agregar más trabajadores.
                  </div>
                )}
                {isNearLimit && !isAtLimit && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: '#f59e0b' }}>
                    <Info size={13} /> Estás cerca del límite del plan <strong>{farm.plan}</strong>.
                  </div>
                )}
              </div>
            );
          })()}
          <div className="card">
          {workers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
              <Users size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
              <p>No tienes trabajadores vinculados aún.</p>
              <p style={{ fontSize: '0.875rem', marginTop: '0.5rem' }}>Genera un código de invitación en la sección de Configuración.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {workers.map(w => (
                <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', background: 'var(--background)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ width: '42px', height: '42px', borderRadius: '50%', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: '700', fontSize: '1.125rem' }}>
                      {w.name[0].toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: '600' }}>{w.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{w.email}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => removeWorker(w.id)}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', background: 'rgba(239,68,68,0.1)', color: 'var(--danger)', border: '1px solid var(--danger)', borderRadius: 'var(--radius-md)', cursor: 'pointer', fontWeight: '500', fontSize: '0.875rem' }}
                  >
                    <Trash2 size={16} /> Desvincular
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      )}



      {tab === 'reports' && (
        <div className="card">
          {reports.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
              <ClipboardList size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
              <p>No hay reportes de problemas registrados.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {reports.map(r => (
                <div key={r.id} style={{ padding: '1.25rem', background: 'var(--background)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', borderLeft: '4px solid var(--warning)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                    <div style={{ fontWeight: '600', color: 'var(--text-main)' }}>{r.worker?.name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {new Date(r.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <p style={{ color: 'var(--text-main)', lineHeight: '1.6', fontSize: '0.9rem' }}>{r.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
