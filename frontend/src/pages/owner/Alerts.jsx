import { useState, useEffect } from 'react';
import { Bell, Filter, CheckCheck, Check, AlertTriangle, AlertCircle, CheckCircle2 } from 'lucide-react';
import axios from 'axios';

const ALERT_TYPES = ['Todos', 'Temperatura', 'Humedad', 'Precipitación'];

export default function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [typeFilter, setTypeFilter] = useState('Todos');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;

  const token = localStorage.getItem('token');
  let user = {};
  try {
    const userStr = localStorage.getItem('user');
    if (userStr && userStr !== 'undefined') {
      user = JSON.parse(userStr);
    }
  } catch (e) {
    console.error('Error parsing user from localStorage:', e);
  }

  const fetchAlerts = async () => {
    try {
      const farmId = user.farmId;
      const res = await axios.get(`/api/iot/alerts/${farmId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAlerts(res.data);
    } catch (e) { console.error(e); }
  };

  useEffect(() => { fetchAlerts(); }, []);

  const markRead = async (id) => {
    try {
      await axios.put(`/api/iot/alerts/${id}/read`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, isRead: true } : a));
      window.dispatchEvent(new CustomEvent('alerts-updated'));
    } catch (e) { console.error(e); }
  };

  const markAllRead = async () => {
    try {
      await axios.put(`/api/iot/alerts/read-all`, { farmId: user.farmId }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAlerts(prev => prev.map(a => ({ ...a, isRead: true })));
      window.dispatchEvent(new CustomEvent('alerts-updated'));
    } catch (e) { console.error(e); }
  };

  // Filtros por tipo y fecha
  // Los tipos en BD son "Temperatura Alta", "Temperatura Baja", etc.
  // El filtro usa .includes() para capturar todas las variantes de un tipo
  const filtered = alerts.filter(a => {
    const matchType = typeFilter === 'Todos' || a.type.includes(typeFilter);
    const alertDate = new Date(a.createdAt);
    const matchFrom = !dateFrom || alertDate >= new Date(dateFrom);
    const matchTo = !dateTo || alertDate <= new Date(dateTo + 'T23:59:59');
    return matchType && matchFrom && matchTo;
  });

  // Paginación
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const typeColor = (type) => {
    const key = Object.keys({
      'Temperatura': 1,
      'Humedad': 1,
      'Precipitación': 1
    }).find(k => type && type.includes(k));
    
    return {
      'Temperatura': { bg: 'rgba(245,158,11,0.12)', color: 'var(--warning)', border: 'rgba(245,158,11,0.3)' },
      'Humedad': { bg: 'rgba(59,130,246,0.12)', color: '#3b82f6', border: 'rgba(59,130,246,0.3)' },
      'Precipitación': { bg: 'rgba(16,185,129,0.12)', color: 'var(--success)', border: 'rgba(16,185,129,0.3)' },
    }[key] || { bg: 'rgba(100,100,100,0.1)', color: 'var(--text-muted)', border: 'var(--border)' };
  };

  const severityBadge = (severity) => {
    if (severity === 'critical') {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.7rem', fontWeight: '700', padding: '2px 8px', borderRadius: '999px', background: 'rgba(239,68,68,0.15)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)', marginLeft: '0.5rem' }}>
          <AlertTriangle size={11} /> CRÍTICA
        </span>
      );
    }
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.7rem', fontWeight: '700', padding: '2px 8px', borderRadius: '999px', background: 'rgba(245,158,11,0.12)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.3)', marginLeft: '0.5rem' }}>
        <AlertCircle size={11} /> AVISO
      </span>
    );
  };

  return (

    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h2 style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Bell size={24} /> Centro de Alertas
        </h2>
        <button onClick={markAllRead} className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem' }}>
          <CheckCheck size={16} /> Marcar todas como leídas
        </button>
      </div>

      {/* Filtros */}
      <div className="card" style={{ marginBottom: '1.5rem', padding: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <Filter size={16} style={{ color: 'var(--text-muted)' }} />
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {ALERT_TYPES.map(t => (
              <button key={t} onClick={() => { setTypeFilter(t); setPage(1); }}
                style={{ padding: '0.4rem 1rem', borderRadius: '999px', fontSize: '0.8rem', fontWeight: '600', cursor: 'pointer', border: '1px solid', borderColor: typeFilter === t ? 'var(--primary)' : 'var(--border)', background: typeFilter === t ? 'var(--primary)' : 'transparent', color: typeFilter === t ? '#fff' : 'var(--text-muted)' }}>
                {t}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', marginLeft: 'auto', flexWrap: 'wrap', alignItems: 'center' }}>
            <input type="date" className="input-field" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(1); }} style={{ marginBottom: 0, fontSize: '0.875rem', padding: '0.4rem 0.75rem' }} />
            <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>—</span>
            <input type="date" className="input-field" value={dateTo} onChange={e => { setDateTo(e.target.value); setPage(1); }} style={{ marginBottom: 0, fontSize: '0.875rem', padding: '0.4rem 0.75rem' }} />
          </div>
        </div>
      </div>

      <div className="card">
        {paginated.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            <Bell size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
            <p>No hay alertas que coincidan con los filtros.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {paginated.map(alert => {
              const style = typeColor(alert.type);
              return (
                <div key={alert.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '1rem 1.25rem', background: alert.isRead ? 'transparent' : style.bg, border: `1px solid ${alert.isRead ? 'var(--border)' : style.border}`, borderRadius: 'var(--radius-md)', opacity: alert.isRead ? 0.6 : 1, transition: 'all 0.2s' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.25rem', flexWrap: 'wrap' }}>
                      {!alert.isRead && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: alert.severity === 'critical' ? '#ef4444' : style.color, flexShrink: 0 }} />}
                      <span style={{ fontWeight: '700', fontSize: '0.875rem', color: alert.severity === 'critical' ? '#ef4444' : style.color }}>{alert.type}</span>
                      {severityBadge(alert.severity)}
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>— Valor: {alert.value}</span>
                    </div>
                    <p style={{ color: 'var(--text-main)', fontSize: '0.9rem', margin: '0 0 0.25rem 0' }}>{alert.message}</p>
                    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{new Date(alert.createdAt).toLocaleString()}</span>
                      {alert.resolvedAt && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                          <CheckCircle2 size={12} /> Resuelta: {new Date(alert.resolvedAt).toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                  {/* Acción Leída */}
                  {!alert.isRead && (
                    <button onClick={() => markRead(alert.id)} title="Marcar como leída" style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', padding: '0.4rem 0.75rem', background: 'none', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '0.75rem', marginLeft: '1rem', flexShrink: 0 }}>
                      <Check size={14} /> Leída
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Paginación */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn btn-secondary" style={{ padding: '0.4rem 1rem', fontSize: '0.875rem' }}>← Ant</button>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Pág. {page} de {totalPages}</span>
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="btn btn-secondary" style={{ padding: '0.4rem 1rem', fontSize: '0.875rem' }}>Sig →</button>
          </div>
        )}
      </div>
    </div>
  );
}
