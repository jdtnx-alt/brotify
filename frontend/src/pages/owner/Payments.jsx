import { useState, useEffect } from 'react';
import { Wallet, CheckCircle, Clock, User, History, ChevronDown, ChevronUp, Download } from 'lucide-react';
import axios from 'axios';

export default function Payments() {
  const [pending, setPending] = useState([]);
  const [history, setHistory] = useState([]);
  const [tab, setTab] = useState('pending');
  const [expandedWorker, setExpandedWorker] = useState(null);
  const [loading, setLoading] = useState(true);
  const [farm, setFarm] = useState(null);

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchAll = async () => {
    try {
      const [pendRes, histRes, farmRes] = await Promise.all([
        axios.get('/api/activities/payments/pending', { headers }),
        axios.get('/api/activities/payments/history', { headers }),
        axios.get('/api/farm', { headers })
      ]);
      setPending(pendRes.data);
      setHistory(histRes.data);
      setFarm(farmRes.data);
      setLoading(false);
    } catch (e) { console.error(e); setLoading(false); }
  };

  useEffect(() => { fetchAll(); }, []);

  const markPaid = async (id) => {
    try {
      await axios.put(`/api/activities/${id}/pay`, {}, { headers });
      if (window.showToast) window.showToast('Éxito', 'La actividad ha sido marcada como pagada.');
      fetchAll();
    } catch (e) {
      if (window.showToast) window.showToast('Error', 'No se pudo registrar el pago.');
    }
  };

  // Agrupar por trabajador
  const groupByWorker = (activities) => {
    const map = {};
    activities.forEach(a => {
      const key = a.worker?.id || 'unknown';
      if (!map[key]) map[key] = { worker: a.worker, activities: [], total: 0 };
      map[key].activities.push(a);
      map[key].total += (a.calculatedValue || 0);
    });
    return Object.values(map);
  };

  const pendingGroups = groupByWorker(pending);
  const historyGroups = groupByWorker(history);
  const totalPending = pending.reduce((s, a) => s + (a.calculatedValue || 0), 0);

  const exportCSV = (activitiesList, filename) => {
    if (farm?.plan === 'Cultivo') {
      window.dispatchEvent(new CustomEvent('paywall-triggered', {
        detail: 'La exportación de reportes de pagos en formato Excel/CSV es una función premium.'
      }));
      return;
    }
    const headers = ['Trabajador', 'Tipo de Tarea', 'Fecha Actividad', 'Horas / Kilos', 'Valor ($)'];
    const rows = activitiesList.map(a => [
      a.worker?.name || 'Sin nombre',
      a.type || '',
      new Date(a.date).toLocaleDateString('es-CO'),
      a.amountCollectedKg ? `${a.amountCollectedKg} kg` : (a.durationHours ? `${a.durationHours} h` : '—'),
      (a.calculatedValue || 0).toLocaleString('es-CO')
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px', color: 'var(--text-muted)' }}>
      Cargando pagos...
    </div>
  );

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Wallet size={24} /> Gestión de Pagos
        </h2>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>
          Administra los pagos pendientes y el historial de pagos realizados.
        </p>
      </div>

      {/* Card total pendiente */}
      {tab === 'pending' && (
        <div style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.1), rgba(16,185,129,0.2))', border: '1px solid rgba(16,185,129,0.3)', borderRadius: 'var(--radius-lg)', padding: '1.25rem 1.75rem', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: '500' }}>Total pendiente a pagar</p>
            <h3 style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--primary)', marginTop: '0.2rem' }}>
              ${totalPending.toLocaleString('es-CO', { minimumFractionDigits: 0 })}
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{pending.length} actividad(es) sin pagar</span>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{pendingGroups.length} trabajador(es)</span>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', background: 'var(--surface)', padding: '0.3rem', borderRadius: '0.75rem', width: 'fit-content' }}>
          <button onClick={() => setTab('pending')} style={{ padding: '0.5rem 1.25rem', borderRadius: '0.5rem', background: tab === 'pending' ? 'var(--primary)' : 'transparent', color: tab === 'pending' ? '#fff' : 'var(--text-muted)', border: 'none', cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Clock size={16} /> Pendientes {pending.length > 0 && <span style={{ background: 'rgba(255,255,255,0.25)', borderRadius: '999px', padding: '0 6px', fontSize: '0.75rem' }}>{pending.length}</span>}
          </button>
          <button onClick={() => setTab('history')} style={{ padding: '0.5rem 1.25rem', borderRadius: '0.5rem', background: tab === 'history' ? 'var(--primary)' : 'transparent', color: tab === 'history' ? '#fff' : 'var(--text-muted)', border: 'none', cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <History size={16} /> Historial
          </button>
        </div>
        {/* Botón de exportar */}
        <button
          onClick={() => exportCSV(
            tab === 'pending' ? pending : history,
            tab === 'pending' ? 'pagos_pendientes.csv' : 'historial_pagos.csv'
          )}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', background: 'rgba(16,185,129,0.1)', color: 'var(--primary)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: 'var(--radius-md)', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}
        >
          <Download size={16} /> Exportar a Excel (.csv)
        </button>
      </div>

      {/* Contenido */}
      {tab === 'pending' ? (
        pendingGroups.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
            <CheckCircle size={48} style={{ color: 'var(--success)', opacity: 0.4, marginBottom: '1rem' }} />
            <p style={{ color: 'var(--text-muted)' }}>¡Todo al día! No hay pagos pendientes.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {pendingGroups.map(group => (
              <div key={group.worker?.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                {/* Header del trabajador */}
                <button
                  onClick={() => setExpandedWorker(expandedWorker === group.worker?.id ? null : group.worker?.id)}
                  style={{ width: '100%', padding: '1.25rem 1.5rem', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: 'rgba(16,185,129,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)' }}>
                      <User size={18} />
                    </div>
                    <div>
                      <p style={{ fontWeight: '700', fontSize: '1rem' }}>{group.worker?.name}</p>
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{group.activities.length} actividad(es) pendiente(s)</p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ fontSize: '1.25rem', fontWeight: '800', color: 'var(--primary)' }}>
                      ${group.total.toLocaleString('es-CO')}
                    </span>
                    {expandedWorker === group.worker?.id ? <ChevronUp size={20} style={{ color: 'var(--text-muted)' }} /> : <ChevronDown size={20} style={{ color: 'var(--text-muted)' }} />}
                  </div>
                </button>

                {/* Actividades del trabajador */}
                {expandedWorker === group.worker?.id && (
                  <div style={{ borderTop: '1px solid var(--border)' }}>
                    {group.activities.map(act => (
                      <div key={act.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.5rem', borderBottom: '1px solid var(--border)' }}>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontWeight: '600', fontSize: '0.9rem' }}>{act.type}</p>
                          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                            {new Date(act.date).toLocaleDateString('es-CO')}
                            {act.durationHours ? ` · ${act.durationHours}h` : ''}
                            {act.amountCollectedKg ? ` · ${act.amountCollectedKg}kg` : ''}
                          </p>
                          {act.description && <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>{act.description}</p>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexShrink: 0 }}>
                          <span style={{ fontWeight: '700', color: 'var(--primary)', fontSize: '1rem' }}>
                            ${(act.calculatedValue || 0).toLocaleString('es-CO')}
                          </span>
                          <button
                            onClick={() => markPaid(act.id)}
                            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.875rem', background: 'rgba(16,185,129,0.12)', color: 'var(--success)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: 'var(--radius-md)', cursor: 'pointer', fontWeight: '600', fontSize: '0.8rem' }}
                          >
                            <CheckCircle size={14} /> Pagar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        // Historial
        historyGroups.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
            <History size={48} style={{ opacity: 0.15, marginBottom: '1rem' }} />
            <p style={{ color: 'var(--text-muted)' }}>No hay pagos realizados aún.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {historyGroups.map(group => (
              <div key={group.worker?.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <button
                  onClick={() => setExpandedWorker(expandedWorker === `h-${group.worker?.id}` ? null : `h-${group.worker?.id}`)}
                  style={{ width: '100%', padding: '1.25rem 1.5rem', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: 'rgba(59,130,246,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3b82f6' }}>
                      <User size={18} />
                    </div>
                    <div>
                      <p style={{ fontWeight: '700', fontSize: '1rem' }}>{group.worker?.name}</p>
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{group.activities.length} pago(s) realizados</p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ fontSize: '1.1rem', fontWeight: '700', color: 'var(--text-muted)' }}>
                      ${group.total.toLocaleString('es-CO')} pagados
                    </span>
                    {expandedWorker === `h-${group.worker?.id}` ? <ChevronUp size={20} style={{ color: 'var(--text-muted)' }} /> : <ChevronDown size={20} style={{ color: 'var(--text-muted)' }} />}
                  </div>
                </button>
                {expandedWorker === `h-${group.worker?.id}` && (
                  <div style={{ borderTop: '1px solid var(--border)' }}>
                    {group.activities.map(act => (
                      <div key={act.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.5rem', borderBottom: '1px solid var(--border)', opacity: 0.8 }}>
                        <div>
                          <p style={{ fontWeight: '600', fontSize: '0.9rem' }}>{act.type}</p>
                          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                            Actividad: {new Date(act.date).toLocaleDateString('es-CO')}
                            {act.durationHours ? ` · ${act.durationHours}h` : ''}
                            {act.amountCollectedKg ? ` · ${act.amountCollectedKg}kg` : ''}
                          </p>
                          {act.paidAt && (
                            <p style={{ fontSize: '0.72rem', color: 'var(--success)', marginTop: '0.1rem' }}>
                              <CheckCircle size={11} style={{ display: 'inline', marginRight: '3px', verticalAlign: 'middle' }} />
                              Pagado el {new Date(act.paidAt).toLocaleDateString('es-CO')}
                            </p>
                          )}
                        </div>
                        <span style={{ fontWeight: '700', color: 'var(--text-muted)', fontSize: '1rem' }}>
                          ${(act.calculatedValue || 0).toLocaleString('es-CO')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
