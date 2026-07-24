import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, UserPlus, ShieldCheck, Zap, BarChart3, Users, ArrowRight, AlertTriangle, KeyRound, RefreshCw, CheckCircle2, Mail, Lock } from 'lucide-react';

export default function Login() {
  const [searchParams] = useSearchParams();
  const isCheckout = searchParams.get('checkout') === 'true';
  const initRole = searchParams.get('role') || 'OWNER';
  const planName = searchParams.get('plan');
  const planPrice = searchParams.get('price');
  const goToMockCheckout = () => {
    navigate(`/mock-checkout?plan=${encodeURIComponent(planName)}&price=${encodeURIComponent(planPrice)}`);
  };

  // Si viene de checkout, siempre abre en modo Login primero
  // (el usuario puede cambiar a Registro si no tiene cuenta)
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register' | 'forgot-password' | 'verify-code' | 'reset-password'
  const isLogin = authMode === 'login';
  const [role, setRole] = useState(isCheckout ? 'OWNER' : initRole);
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    code: '',
    farmName: ''
  });

  // Estados para recuperación de contraseña
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendCount, setResendCount] = useState(0);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Efecto para restaurar flujo de recuperación y timer si la página se recarga
  useEffect(() => {
    const savedMode = localStorage.getItem('reset_mode');
    const savedEmail = localStorage.getItem('reset_email');
    const savedCount = localStorage.getItem('reset_count');
    
    if (savedMode && savedEmail) {
      setAuthMode(savedMode);
      setRecoveryEmail(savedEmail);
      if (savedCount) {
        setResendCount(parseInt(savedCount));
      }
    }
  }, []);

  // Efecto para el temporizador de reenvío de código (5 minutos)
  useEffect(() => {
    let interval;
    const checkCooldown = () => {
      const expiry = localStorage.getItem('reset_cooldown_expiry');
      if (expiry) {
        const remaining = Math.ceil((parseInt(expiry) - Date.now()) / 1000);
        if (remaining > 0) {
          setResendCooldown(remaining);
          if (!interval) {
            interval = setInterval(() => {
              const currentRemaining = Math.ceil((parseInt(expiry) - Date.now()) / 1000);
              if (currentRemaining <= 0) {
                setResendCooldown(0);
                localStorage.removeItem('reset_cooldown_expiry');
                clearInterval(interval);
              } else {
                setResendCooldown(currentRemaining);
              }
            }, 1000);
          }
        } else {
          setResendCooldown(0);
          localStorage.removeItem('reset_cooldown_expiry');
        }
      }
    };

    checkCooldown();
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [authMode]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    
    const isRegister = authMode === 'register';
    if (isRegister && formData.password !== formData.confirmPassword) {
      setErrorMsg('Las contraseñas no coinciden');
      return;
    }

    try {
      if (isLogin) {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: formData.email, password: formData.password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error al iniciar sesión');
        
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));

        if (isCheckout && planName && planPrice) {
          goToMockCheckout();
          return;
         }

        navigate(data.user.role === 'ADMIN' ? '/app/admin' : (data.user.role === 'OWNER' ? '/app/owner' : '/app/worker'));
      } else {
        const endpoint = role === 'OWNER' ? '/api/auth/register/owner' : '/api/auth/register/worker';
        const payload = { ...formData, role };
        const res = await fetch(`${endpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error al registrarse');
        
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        
        if (isCheckout && planName && planPrice) {
          goToMockCheckout();
          return;
         }
        
        navigate(data.user.role === 'ADMIN' ? '/app/admin' : (data.user.role === 'OWNER' ? '/app/owner' : '/app/worker'));
      }
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  // Solicitar el envío inicial de código de recuperación
  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: recoveryEmail })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al solicitar el código.');

      setSuccessMsg(data.message);
      setResendCount(1);
      setAuthMode('verify-code');

      localStorage.setItem('reset_email', recoveryEmail);
      localStorage.setItem('reset_mode', 'verify-code');
      localStorage.setItem('reset_count', '1');
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  // Reenviar el código de recuperación (limite de 3 envíos totales, cooldown de 5 mins en el 2º reenvío)
  const handleResendCode = async () => {
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/auth/resend-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: recoveryEmail })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al reenviar el código.');

      const nextCount = resendCount + 1;
      setResendCount(nextCount);
      localStorage.setItem('reset_count', nextCount.toString());

      if (nextCount === 2) {
        // Iniciar temporizador de 5 minutos en el cliente
        const expiry = Date.now() + 5 * 60 * 1000;
        localStorage.setItem('reset_cooldown_expiry', expiry.toString());
        setResendCooldown(300);
      }

      setSuccessMsg(data.message);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  // Verificar el código ingresado por el usuario
  const handleVerifyCodeSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/auth/verify-reset-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: recoveryEmail, code: verificationCode })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Código incorrecto o expirado.');

      setSuccessMsg('Código verificado con éxito. Ingresa tu nueva contraseña.');
      setAuthMode('reset-password');
      localStorage.setItem('reset_mode', 'reset-password');
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  // Restablecer la contraseña del usuario
  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Las contraseñas no coinciden');
      return;
    }

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: recoveryEmail, code: verificationCode, newPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al restablecer la contraseña.');

      // Limpiar estados locales y localStorage
      setRecoveryEmail('');
      setVerificationCode('');
      setNewPassword('');
      setConfirmNewPassword('');
      setResendCount(0);
      setResendCooldown(0);
      localStorage.removeItem('reset_email');
      localStorage.removeItem('reset_mode');
      localStorage.removeItem('reset_count');
      localStorage.removeItem('reset_cooldown_expiry');

      setSuccessMsg('Contraseña cambiada con éxito. Ya puedes iniciar sesión.');
      setAuthMode('login');
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-topo-bg"></div>
      
      {/* Left Side: Brand & Benefits */}
      <div className="login-info-side">
        <div style={{ position: 'relative', zIndex: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--primary)', fontWeight: '800', fontSize: '2.5rem', marginBottom: '1.5rem' }}>
            <img src="/brotify-logo.svg" alt="Brotify Logo" style={{ width: '48px', height: '48px' }} />
            Brotify
          </div>
          <h1 style={{ fontSize: '3rem', fontWeight: '800', lineHeight: '1.1', marginBottom: '2rem', maxWidth: '600px' }}>
            La era digital llegó al <span style={{ color: 'var(--primary)' }}>campo colombiano.</span>
          </h1>
          <p style={{ fontSize: '1.25rem', color: '#94a3b8', maxWidth: '500px', marginBottom: '3rem' }}>
            Toma el control de tu producción con la plataforma más avanzada de monitoreo IoT y gestión agrícola.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start' }}>
              <div style={{ background: 'rgba(16, 185, 129, 0.1)', padding: '1rem', borderRadius: '1rem', color: 'var(--primary)' }}>
                <Zap size={24} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.125rem', fontWeight: '700', marginBottom: '0.25rem' }}>Decisiones con IA</h3>
                <p style={{ color: '#94a3b8' }}>Algoritmos que predicen el clima y optimizan tu cosecha.</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start' }}>
              <div style={{ background: 'rgba(59, 130, 246, 0.1)', padding: '1rem', borderRadius: '1rem', color: '#3b82f6' }}>
                <BarChart3 size={24} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.125rem', fontWeight: '700', marginBottom: '0.25rem' }}>Métricas en Tiempo Real</h3>
                <p style={{ color: '#94a3b8' }}>Sigue cada detalle de tu finca desde cualquier lugar.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Side: Authentication Form */}
      <div className="login-form-side">
        <div className="login-glass-card">
          {/* Cabecera dinámica de acuerdo al modo */}
          <div style={{ marginBottom: '2.5rem' }}>
            <h2 style={{ fontSize: '1.75rem', fontWeight: '800', color: 'white', marginBottom: '0.5rem' }}>
              {authMode === 'login' && 'Bienvenido de nuevo'}
              {authMode === 'register' && 'Únete a Brotify'}
              {authMode === 'forgot-password' && 'Recuperar contraseña'}
              {authMode === 'verify-code' && 'Verificar código'}
              {authMode === 'reset-password' && 'Nueva contraseña'}
            </h2>
            <p style={{ color: '#94a3b8' }}>
              {authMode === 'login' && 'Ingresa tus credenciales para acceder'}
              {authMode === 'register' && 'Completa los datos para crear tu cuenta'}
              {authMode === 'forgot-password' && 'Ingresa tu correo para recibir un código de seguridad'}
              {authMode === 'verify-code' && `Ingresa el código enviado a ${recoveryEmail}`}
              {authMode === 'reset-password' && 'Ingresa tu nueva contraseña para acceder a Brotify'}
            </p>
          </div>

          {authMode === 'register' && !isCheckout && (
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem', background: 'rgba(255,255,255,0.05)', padding: '0.3rem', borderRadius: '1rem' }}>
              <button
                type="button"
                onClick={() => setRole('OWNER')}
                className={`role-tab ${role === 'OWNER' ? 'role-tab-active' : 'role-tab-inactive'}`}
              >
                Soy Dueño
              </button>
              <button
                type="button"
                onClick={() => setRole('WORKER')}
                className={`role-tab ${role === 'WORKER' ? 'role-tab-active' : 'role-tab-inactive'}`}
              >
                Soy Trabajador
              </button>
            </div>
          )}
          
          {isCheckout && planName && (authMode === 'login' || authMode === 'register') && (
            <div style={{ marginBottom: '1.5rem', background: 'rgba(16,185,129,0.1)', border: '1px solid var(--primary)', padding: '1rem', borderRadius: '1rem', color: 'white' }}>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>
                Para adquirir el plan <strong>{planName}</strong>, inicia sesión con tu cuenta existente o crea una nueva.
              </p>
            </div>
          )}

          {errorMsg && (
            <div style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', padding: '1rem', borderRadius: '1rem', marginBottom: '1.5rem', border: '1px solid rgba(239, 68, 68, 0.2)', fontSize: '0.875rem', display: 'flex', gap: '0.5rem' }}>
              <span><AlertTriangle size={16} style={{display: 'inline', marginRight: '4px', verticalAlign: 'middle'}}/></span> {errorMsg}
            </div>
          )}

          {successMsg && (
            <div style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--primary)', padding: '1rem', borderRadius: '1rem', marginBottom: '1.5rem', border: '1px solid rgba(16, 185, 129, 0.2)', fontSize: '0.875rem', display: 'flex', gap: '0.5rem' }}>
              <span><CheckCircle2 size={16} style={{display: 'inline', marginRight: '4px', verticalAlign: 'middle'}}/></span> {successMsg}
            </div>
          )}

          {/* Formulario 1: Login o Registro */}
          {(authMode === 'login' || authMode === 'register') && (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {authMode === 'register' && (
                <div className="input-group">
                  <label className="input-label" style={{ color: '#94a3b8' }}>Nombre Completo</label>
                  <input type="text" name="name" className="input-field" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white' }} placeholder="Tu nombre" required value={formData.name} onChange={handleChange} />
                </div>
              )}

              <div className="input-group">
                <label className="input-label" style={{ color: '#94a3b8' }}>Correo Electrónico</label>
                <input type="email" name="email" className="input-field" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white' }} placeholder="correo@ejemplo.com" required value={formData.email} onChange={handleChange} />
              </div>

              <div className="input-group">
                <label className="input-label" style={{ color: '#94a3b8' }}>Contraseña</label>
                <input type="password" name="password" className="input-field" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white' }} placeholder="••••••••" required value={formData.password} onChange={handleChange} />
                {authMode === 'login' && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.375rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('forgot-password');
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      style={{ color: 'var(--primary)', fontSize: '0.8125rem', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontWeight: '600' }}
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>
                )}
              </div>

              {authMode === 'register' && (
                <div className="input-group">
                  <label className="input-label" style={{ color: '#94a3b8' }}>Confirmar Contraseña</label>
                  <input type="password" name="confirmPassword" className="input-field" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white' }} placeholder="••••••••" required value={formData.confirmPassword} onChange={handleChange} />
                </div>
              )}

              {authMode === 'register' && role === 'OWNER' && (
                <div className="input-group">
                  <label className="input-label" style={{ color: '#94a3b8' }}>Nombre de la Finca</label>
                  <input type="text" name="farmName" className="input-field" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white' }} placeholder="Finca La Esperanza" required value={formData.farmName} onChange={handleChange} />
                </div>
              )}

              {authMode === 'register' && role === 'WORKER' && (
                <div className="input-group">
                  <label className="input-label" style={{ color: '#94a3b8' }}>Código de Invitación</label>
                  <input type="text" name="code" className="input-field" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white' }} placeholder="AT-XXXXX" required value={formData.code} onChange={handleChange} />
                </div>
              )}

              <button type="submit" className="btn btn-primary" style={{ padding: '1rem', fontSize: '1rem', marginTop: '1rem', borderRadius: '1rem', width: '100%' }}>
                {authMode === 'login' ? <><LogIn size={20} /> Iniciar Sesión</> : <><UserPlus size={20} /> Crear Cuenta</>}
              </button>
            </form>
          )}

          {/* Formulario 2: Solicitar Código (Forgot Password) */}
          {authMode === 'forgot-password' && (
            <form onSubmit={handleForgotPasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div className="input-group">
                <label className="input-label" style={{ color: '#94a3b8' }}>Correo Electrónico</label>
                <input 
                  type="email" 
                  className="input-field" 
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white' }} 
                  placeholder="correo@ejemplo.com" 
                  required 
                  value={recoveryEmail} 
                  onChange={(e) => setRecoveryEmail(e.target.value)} 
                />
              </div>

              <button type="submit" className="btn btn-primary" style={{ padding: '1rem', fontSize: '1rem', marginTop: '1rem', borderRadius: '1rem', width: '100%' }}>
                <KeyRound size={20} /> Enviar código de seguridad
              </button>

              <button 
                type="button"
                onClick={() => { setAuthMode('login'); setErrorMsg(''); setSuccessMsg(''); }}
                style={{ color: '#94a3b8', fontSize: '0.9rem', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'center', width: '100%', marginTop: '0.5rem', fontWeight: '500' }}
              >
                Volver al inicio de sesión
              </button>
            </form>
          )}

          {/* Formulario 3: Verificar Código */}
          {authMode === 'verify-code' && (
            <form onSubmit={handleVerifyCodeSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div className="input-group">
                <label className="input-label" style={{ color: '#94a3b8' }}>Código de 6 dígitos</label>
                <input 
                  type="text" 
                  maxLength={6}
                  className="input-field" 
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', letterSpacing: '0.5rem', textAlign: 'center', fontSize: '1.5rem', fontWeight: 'bold' }} 
                  placeholder="000000" 
                  required 
                  value={verificationCode} 
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))} 
                />
              </div>

              <button type="submit" className="btn btn-primary" style={{ padding: '1rem', fontSize: '1rem', marginTop: '1rem', borderRadius: '1rem', width: '100%' }}>
                <CheckCircle2 size={20} /> Verificar código
              </button>

              <div style={{ textAlign: 'center', marginTop: '0.5rem' }}>
                {resendCount >= 3 ? (
                  <span style={{ color: '#ef4444', fontSize: '0.875rem', fontWeight: '600' }}>
                    Límite de envíos alcanzado
                  </span>
                ) : resendCooldown > 0 ? (
                  <span style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
                    Reenviar en {Math.floor(resendCooldown / 60)}:{String(resendCooldown % 60).padStart(2, '0')}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendCode}
                    style={{ color: 'var(--primary)', fontSize: '0.875rem', background: 'none', border: 'none', cursor: 'pointer', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem', width: '100%' }}
                  >
                    <RefreshCw size={14} /> Reenviar código
                  </button>
                )}
              </div>

              <button 
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setErrorMsg('');
                  setSuccessMsg('');
                  localStorage.removeItem('reset_email');
                  localStorage.removeItem('reset_mode');
                  localStorage.removeItem('reset_count');
                  localStorage.removeItem('reset_cooldown_expiry');
                }}
                style={{ color: '#94a3b8', fontSize: '0.9rem', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'center', width: '100%', marginTop: '0.5rem', fontWeight: '500' }}
              >
                Volver al inicio de sesión
              </button>
            </form>
          )}

          {/* Formulario 4: Establecer Nueva Contraseña */}
          {authMode === 'reset-password' && (
            <form onSubmit={handleResetPasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div className="input-group">
                <label className="input-label" style={{ color: '#94a3b8' }}>Nueva Contraseña</label>
                <input 
                  type="password" 
                  className="input-field" 
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white' }} 
                  placeholder="••••••••" 
                  required 
                  value={newPassword} 
                  onChange={(e) => setNewPassword(e.target.value)} 
                />
              </div>

              <div className="input-group">
                <label className="input-label" style={{ color: '#94a3b8' }}>Confirmar Nueva Contraseña</label>
                <input 
                  type="password" 
                  className="input-field" 
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white' }} 
                  placeholder="••••••••" 
                  required 
                  value={confirmNewPassword} 
                  onChange={(e) => setConfirmNewPassword(e.target.value)} 
                />
              </div>

              <button type="submit" className="btn btn-primary" style={{ padding: '1rem', fontSize: '1rem', marginTop: '1rem', borderRadius: '1rem', width: '100%' }}>
                <Lock size={20} /> Cambiar contraseña
              </button>

              <button 
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setErrorMsg('');
                  setSuccessMsg('');
                  localStorage.removeItem('reset_email');
                  localStorage.removeItem('reset_mode');
                  localStorage.removeItem('reset_count');
                  localStorage.removeItem('reset_cooldown_expiry');
                }}
                style={{ color: '#94a3b8', fontSize: '0.9rem', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'center', width: '100%', marginTop: '0.5rem', fontWeight: '500' }}
              >
                Volver al inicio de sesión
              </button>
            </form>
          )}

          {/* Botón de alternancia Login/Registro en el pie */}
          {(authMode === 'login' || authMode === 'register') && (
            <div style={{ textAlign: 'center', marginTop: '2.5rem' }}>
              <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
                {isLogin ? '¿No tienes una cuenta?' : '¿Ya tienes una cuenta?'}
              </p>
              <button 
                onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setErrorMsg(''); setSuccessMsg(''); }} 
                style={{ color: 'var(--primary)', fontWeight: '700', marginTop: '0.75rem', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', width: '100%' }}
              >
                {isLogin ? 'Crea una cuenta ahora' : 'Inicia sesión aquí'}
                <ArrowRight size={18} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
