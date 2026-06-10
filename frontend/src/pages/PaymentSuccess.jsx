import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle, AlertTriangle } from 'lucide-react';
import axios from 'axios';

export default function PaymentSuccess() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const plan = searchParams.get('plan');
  const [status, setStatus] = useState('processing');

  useEffect(() => {
    const applyPlan = async () => {
      const token = localStorage.getItem('token');
      if (token && plan) {
        try {
          await axios.put('/api/farm/plan', { plan }, {
            headers: { Authorization: `Bearer ${token}` }
          });
          setStatus('success');
          
          // Force manual login as requested by user
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          
          setTimeout(() => window.location.href = '/?payment_success=true', 4000);
        } catch (e) {
          console.error('Error applying plan:', e);
          setStatus('error');
        }
      } else {
        setStatus('error');
      }
    };
    applyPlan();
  }, [navigate, plan]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#0f172a', color: 'white', textAlign: 'center', padding: '2rem' }}>
      {status === 'processing' && (
        <>
          <div className="spinner" style={{ marginBottom: '1.5rem', width: '48px', height: '48px', border: '4px solid rgba(255,255,255,0.1)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
          <h1 style={{ fontSize: '2rem', marginBottom: '1rem' }}>Verificando Pago...</h1>
          <p style={{ color: '#cbd5e1' }}>Estamos activando tu plan {plan}. No cierres esta ventana.</p>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </>
      )}

      {status === 'success' && (
        <>
          <CheckCircle size={80} color="var(--success)" style={{ marginBottom: '1.5rem' }} />
          <h1 style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>¡Pago Exitoso!</h1>
          <p style={{ color: '#cbd5e1', fontSize: '1.1rem', maxWidth: '400px', lineHeight: '1.5' }}>
            Tu suscripción al plan <strong>{plan}</strong> se ha activado correctamente. Ya puedes disfrutar de todos los beneficios de Brotify.
          </p>
          <p style={{ color: '#94a3b8', fontSize: '0.85rem', marginTop: '2rem' }}>Redirigiendo a la página principal en unos segundos...</p>
        </>
      )}

      {status === 'error' && (
        <>
          <AlertTriangle size={80} color="var(--danger)" style={{ marginBottom: '1.5rem' }} />
          <h1 style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>Hubo un problema</h1>
          <p style={{ color: '#cbd5e1', fontSize: '1.1rem', maxWidth: '400px', lineHeight: '1.5' }}>
            Tu pago fue procesado pero hubo un error al activar tu plan. Por favor contacta a soporte.
          </p>
          <button onClick={() => navigate('/app/owner')} className="btn btn-primary" style={{ marginTop: '2rem' }}>
            Ir al Panel de Control
          </button>
        </>
      )}
    </div>
  );
}
