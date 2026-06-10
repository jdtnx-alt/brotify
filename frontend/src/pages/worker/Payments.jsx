import { useState, useEffect } from 'react';
import { Wallet, CheckCircle, Clock, Calendar, ArrowRight, ShieldAlert } from 'lucide-react';
import { offlineRequest } from '../../utils/offlineSync';

export default function WorkerPayments() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('pending');

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchPayments = async () => {
    try {
      const res = await offlineRequest({
        method: 'get',
        url: '/api/activities/my-payments',
        headers
      });
      setActivities(res.data || []);
      setLoading(false);
    } catch (e) {
      console.error(e);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  // Filter activities into pending and paid
  const pendingActivities = activities.filter(act => act.paymentStatus === 'pendiente');
  const paidActivities = activities.filter(act => act.paymentStatus === 'pagado');

  // Sum totals
  const totalPending = pendingActivities.reduce((sum, act) => sum + (act.calculatedValue || 0), 0);
  const totalPaid = paidActivities.reduce((sum, act) => sum + (act.calculatedValue || 0), 0);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px', color: 'var(--text-muted)' }}>
        Cargando historial de pagos...
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Wallet size={24} style={{ color: 'var(--primary)' }} /> Mis Pagos y Cuentas
        </h2>
        <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem', fontSize: '0.9rem' }}>
          Consulta el dinero pendiente por cobrar y el historial de tus pagos recibidos.
        </p>
      </div>

      {/* Tarjetas de Resumen muy claras */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        
        {/* Tarjeta 1: Pendiente */}
        <div style={{ 
          background: 'linear-gradient(135deg, rgba(245,158,11,0.08), rgba(245,158,11,0.18))', 
          border: '1px solid rgba(245,158,11,0.3)', 
          borderRadius: 'var(--radius-lg)', 
          padding: '1.25rem 1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <p style={{ color: 'var(--warning)', fontSize: '0.85rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Pendiente por Cobrar</p>
            <h3 style={{ fontSize: '2.25rem', fontWeight: '800', color: 'var(--warning)', marginTop: '0.25rem', fontFamily: 'monospace' }}>
              ${totalPending.toLocaleString('es-CO', { minimumFractionDigits: 0 })}
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              De {pendingActivities.length} tareas ya completadas
            </p>
          </div>
          <div style={{ padding: '0.75rem', background: 'rgba(245,158,11,0.15)', borderRadius: '50%', color: 'var(--warning)' }}>
            <Clock size={28} />
          </div>
        </div>

        {/* Tarjeta 2: Cobrado */}
        <div style={{ 
          background: 'linear-gradient(135deg, rgba(16,185,129,0.08), rgba(16,185,129,0.18))', 
          border: '1px solid rgba(16,185,129,0.3)', 
          borderRadius: 'var(--radius-lg)', 
          padding: '1.25rem 1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <p style={{ color: 'var(--success)', fontSize: '0.85rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total Cobrado / Pagado</p>
            <h3 style={{ fontSize: '2.25rem', fontWeight: '800', color: 'var(--success)', marginTop: '0.25rem', fontFamily: 'monospace' }}>
              ${totalPaid.toLocaleString('es-CO', { minimumFractionDigits: 0 })}
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
              Recibido de {paidActivities.length} tareas liquidadas
            </p>
          </div>
          <div style={{ padding: '0.75rem', background: 'rgba(16,185,129,0.15)', borderRadius: '50%', color: 'var(--success)' }}>
            <CheckCircle size={28} />
          </div>
        </div>
      </div>

      {/* Tabs / Pestañas de Selección */}
      <div style={{ 
        display: 'flex', 
        gap: '0.5rem', 
        marginBottom: '1.5rem', 
        background: 'var(--surface)', 
        padding: '0.4rem', 
        borderRadius: '0.75rem', 
        width: 'fit-content',
        border: '1px solid var(--border)'
      }}>
        <button 
          onClick={() => setTab('pending')} 
          style={{ 
            padding: '0.6rem 1.5rem', 
            borderRadius: '0.5rem', 
            background: tab === 'pending' ? 'var(--primary)' : 'transparent', 
            color: tab === 'pending' ? '#fff' : 'var(--text-muted)', 
            border: 'none', 
            cursor: 'pointer', 
            fontWeight: '700', 
            fontSize: '0.875rem', 
            display: 'flex', 
            alignItems: 'center', 
            gap: '0.5rem',
            transition: 'all 0.2s ease'
          }}
        >
          <Clock size={16} /> Por Cobrar ({pendingActivities.length})
        </button>
        <button 
          onClick={() => setTab('history')} 
          style={{ 
            padding: '0.6rem 1.5rem', 
            borderRadius: '0.5rem', 
            background: tab === 'history' ? 'var(--primary)' : 'transparent', 
            color: tab === 'history' ? '#fff' : 'var(--text-muted)', 
            border: 'none', 
            cursor: 'pointer', 
            fontWeight: '700', 
            fontSize: '0.875rem', 
            display: 'flex', 
            alignItems: 'center', 
            gap: '0.5rem',
            transition: 'all 0.2s ease'
          }}
        >
          <CheckCircle size={16} /> Pagos Recibidos ({paidActivities.length})
        </button>
      </div>

      {/* Listado de Tareas */}
      {tab === 'pending' ? (
        pendingActivities.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '3.5rem 2rem' }}>
            <CheckCircle size={48} style={{ color: 'var(--success)', opacity: 0.3, marginBottom: '1rem' }} />
            <h4 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '0.5rem' }}>¡Estás al día!</h4>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No tienes tareas completadas pendientes de cobro.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {pendingActivities.map(act => (
              <div key={act.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', borderLeft: '4px solid var(--warning)' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <span style={{ fontWeight: '700', fontSize: '0.95rem' }}>{act.type}</span>
                    <span style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem', borderRadius: '999px', background: 'rgba(245,158,11,0.12)', color: 'var(--warning)', fontWeight: '600' }}>
                      Completada
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                    <span><Calendar size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} /> {new Date(act.date).toLocaleDateString('es-CO')}</span>
                    {act.amountCollectedKg && <span>• {act.amountCollectedKg} kg recolectados</span>}
                    {act.durationHours && <span>• {act.durationHours}h trabajadas</span>}
                  </div>
                  {act.description && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>{act.description}</p>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '1.2rem', fontWeight: '800', color: 'var(--warning)', fontFamily: 'monospace' }}>
                    ${(act.calculatedValue || 0).toLocaleString('es-CO')}
                  </span>
                  <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>Espera de liquidación</span>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        paidActivities.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '3.5rem 2rem' }}>
            <ShieldAlert size={48} style={{ color: 'var(--text-muted)', opacity: 0.3, marginBottom: '1rem' }} />
            <h4 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '0.5rem' }}>Sin historial de pagos</h4>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Aún no se ha registrado ningún pago liquidado en el sistema.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {paidActivities.map(act => (
              <div key={act.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', borderLeft: '4px solid var(--success)', opacity: 0.9 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <span style={{ fontWeight: '700', fontSize: '0.95rem' }}>{act.type}</span>
                    <span style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem', borderRadius: '999px', background: 'rgba(16,185,129,0.12)', color: 'var(--success)', fontWeight: '600' }}>
                      Pagada
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                    <span><Calendar size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} /> Realizada: {new Date(act.date).toLocaleDateString('es-CO')}</span>
                    {act.amountCollectedKg && <span>• {act.amountCollectedKg} kg</span>}
                    {act.durationHours && <span>• {act.durationHours}h</span>}
                  </div>
                  {act.paidAt && (
                    <p style={{ fontSize: '0.75rem', color: 'var(--success)', marginTop: '0.25rem', fontWeight: '600' }}>
                      ✓ Pagado el {new Date(act.paidAt).toLocaleDateString('es-CO')}
                    </p>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '1.2rem', fontWeight: '800', color: 'var(--success)', fontFamily: 'monospace' }}>
                    ${(act.calculatedValue || 0).toLocaleString('es-CO')}
                  </span>
                  <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--success)', marginTop: '0.15rem', fontWeight: '700' }}>Liquidada</span>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
