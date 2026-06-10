import { useState, useEffect } from 'react';
import { Coffee, Clock, DollarSign, BarChart2 } from 'lucide-react';
import axios from 'axios';


export default function WorkerDashboard() {
  const [activities, setActivities] = useState([]);
  const [farm, setFarm] = useState(null);

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [actRes, farmRes] = await Promise.all([
          axios.get('/api/activities', { headers }),
          axios.get('/api/farm/info', { headers })
        ]);
        setActivities(actRes.data);
        setFarm(farmRes.data);
      } catch (e) { console.error(e); }
    };
    fetchData();
  }, []);

  // Calcular datos generales
  const completed = activities.filter(a => a.isCompleted);

  const totalHours = completed.reduce((s, a) => s + (a.durationHours || 0), 0);
  const totalKg = completed.reduce((s, a) => s + (a.amountCollectedKg || 0), 0);

  let earnedPay = 0;
  if (farm) {
    if (farm.payRatePerKg && totalKg > 0) {
      earnedPay = totalKg * farm.payRatePerKg;
    } else if (farm.payRatePerHour && totalHours > 0) {
      earnedPay = totalHours * farm.payRatePerHour;
    }
  }


  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem' }}>Mi Resumen</h2>
        {farm && (
          <p style={{ color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            Finca: <strong>{farm.name}</strong>
          </p>
        )}
      </div>

      {/* Tarjetas de resumen del período */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        <div className="card" style={{ borderLeft: '4px solid var(--primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: '500' }}>Pago Total Acumulado</p>
              <h3 style={{ fontSize: '2rem', marginTop: '0.25rem', color: 'var(--primary)' }}>
                ${earnedPay.toLocaleString('es-CO', { minimumFractionDigits: 0 })}
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                {farm?.payRatePerKg ? `$${farm.payRatePerKg}/kg · ${totalKg}kg recogidos` : `$${farm?.payRatePerHour || 0}/h · ${totalHours}h trabajadas`}
              </p>
            </div>
            <div style={{ padding: '0.75rem', background: 'rgba(16,185,129,0.1)', borderRadius: 'var(--radius-md)', color: 'var(--primary)' }}>
              <DollarSign size={24} />
            </div>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: '500' }}>Horas Trabajadas</p>
              <h3 style={{ fontSize: '2rem', marginTop: '0.25rem' }}>{totalHours}h</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>En total</p>
            </div>
            <div style={{ padding: '0.75rem', background: 'rgba(59,130,246,0.1)', borderRadius: 'var(--radius-md)', color: '#3b82f6' }}>
              <Clock size={24} />
            </div>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: '500' }}>Café Recolectado</p>
              <h3 style={{ fontSize: '2rem', marginTop: '0.25rem' }}>{totalKg} kg</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>En total</p>
            </div>
            <div style={{ padding: '0.75rem', background: 'rgba(245,158,11,0.1)', borderRadius: 'var(--radius-md)', color: 'var(--warning)' }}>
              <Coffee size={24} />
            </div>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: '500' }}>Actividades Completadas</p>
              <h3 style={{ fontSize: '2rem', marginTop: '0.25rem' }}>{completed.length}</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>de {activities.length} asignadas</p>
            </div>
            <div style={{ padding: '0.75rem', background: 'rgba(16,185,129,0.1)', borderRadius: 'var(--radius-md)', color: 'var(--success)' }}>
              <BarChart2 size={24} />
            </div>
          </div>
        </div>
      </div>

      {/* Historial de actividades completadas */}
      <div className="card">
        <h3 style={{ fontSize: '1.125rem', fontWeight: '700', marginBottom: '1.25rem' }}>Historial de Actividades</h3>
        {completed.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>No tienes actividades completadas aún.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border)', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Actividad</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Fecha Inicio</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Fecha Fin</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Horas</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Kilos</th>
                </tr>
              </thead>
              <tbody>
                {completed.map(act => (
                  <tr key={act.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '0.75rem 1rem', fontWeight: '500' }}>{act.type}</td>
                    <td style={{ padding: '0.75rem 1rem' }}>{new Date(act.date).toLocaleDateString()}</td>
                    <td style={{ padding: '0.75rem 1rem' }}>
                      {act.endDate ? new Date(act.endDate).toLocaleDateString() : (act.isUntilCompletion ? 'Hasta finalizar' : '—')}
                    </td>
                    <td style={{ padding: '0.75rem 1rem' }}>{act.durationHours || '—'}</td>
                    <td style={{ padding: '0.75rem 1rem' }}>{act.amountCollectedKg || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
