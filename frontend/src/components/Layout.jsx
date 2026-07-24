import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Bell, Settings, Calendar, LogOut, Menu, X, WifiOff, BarChart2, Users, FlaskConical, AlertTriangle, Wallet, ChevronDown, Plus, Wifi, CheckCircle2, RefreshCw, Zap, Link2 } from 'lucide-react';
import axios from 'axios';
import { offlineRequest, getSyncQueue, syncOfflineRequests } from '../utils/offlineSync';

export default function Layout({ children, role }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [queueCount, setQueueCount] = useState(getSyncQueue().length);
  const [farmName, setFarmName] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [ownedFarms, setOwnedFarms] = useState([]);
  const [farmPlan, setFarmPlan] = useState('Cultivo');
  const [showFarmSelector, setShowFarmSelector] = useState(false);
  const [isCreateFarmModalOpen, setIsCreateFarmModalOpen] = useState(false);
  const [newFarmName, setNewFarmName] = useState('');
  const [isLinkFarmModalOpen, setIsLinkFarmModalOpen] = useState(false);
  const [linkCode, setLinkCode] = useState('');
  const [isLinkingFarm, setIsLinkingFarm] = useState(false);
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [paywallReason, setPaywallReason] = useState(null);
  const knownAlertIds = useRef(new Set());
  const location = useLocation();
  const navigate = useNavigate();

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
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    window.showToast = (type, message) => {
      const toastId = `${type.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
      setToasts(prev => [...prev, { id: toastId, type, message }]);
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== toastId)), 5000);
    };

    const handleOnline = () => {
      setIsOffline(false);
      const toastId = `online-${Date.now()}`;
      setToasts(prev => [...prev, { id: toastId, type: 'Conexión Restablecida', message: '¡Estás online! Sincronizando cambios locales...' }]);
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== toastId)), 4000);
    };
    const handleOffline = () => {
      setIsOffline(true);
      const toastId = `offline-${Date.now()}`;
      setToasts(prev => [...prev, { id: toastId, type: 'Sin Conexión', message: 'Has perdido la conexión a internet. Los cambios se guardarán localmente.' }]);
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== toastId)), 4000);
    };
    const handleQueueChange = () => setQueueCount(getSyncQueue().length);
    const handleSyncComplete = () => {
      const toastId = `sync-${Date.now()}`;
      setToasts(prev => [...prev, { id: toastId, type: 'Sincronización Exitosa', message: 'Todos los cambios locales se han guardado en el servidor.' }]);
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== toastId)), 4000);
    };

    const handlePaywallTriggered = (e) => {
      setPaywallReason(e.detail);
      setIsPaywallOpen(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('offline-queue-changed', handleQueueChange);
    window.addEventListener('offline-sync-completed', handleSyncComplete);
    window.addEventListener('paywall-triggered', handlePaywallTriggered);

    return () => {
      window.showToast = null;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('offline-queue-changed', handleQueueChange);
      window.removeEventListener('offline-sync-completed', handleSyncComplete);
      window.removeEventListener('paywall-triggered', handlePaywallTriggered);
    };
  }, []);

  const fetchFarmData = async () => {
    if (role === 'OWNER' && token && user.farmId) {
      try {
        const [farmRes, allFarmsRes] = await Promise.all([
          offlineRequest({ method: 'get', url: '/api/farm', headers }),
          offlineRequest({ method: 'get', url: '/api/farm/all', headers })
        ]);
        if (farmRes.data?.name) setFarmName(farmRes.data.name);
        if (farmRes.data?.plan) setFarmPlan(farmRes.data.plan);
        setOwnedFarms(allFarmsRes.data || []);
      } catch (e) {}
    } else if (role === 'WORKER' && token && user.farmId) {
      try {
        const res = await offlineRequest({ method: 'get', url: '/api/farm/info', headers });
        if (res.data?.name) setFarmName(res.data.name);
      } catch (e) {}
    }
  };

  useEffect(() => {
    fetchFarmData();
    if (role === 'OWNER' && token && user.farmId) {
      const pollAlerts = async () => {
        try {
          const res = await axios.get(`/api/iot/alerts/${user.farmId}`, { headers });
          const alerts = res.data;
          const unread = alerts.filter(a => !a.isRead);
          setUnreadCount(unread.length);

          const newAlerts = alerts.filter(a => !knownAlertIds.current.has(a.id));
          if (knownAlertIds.current.size === 0) {
            alerts.forEach(a => knownAlertIds.current.add(a.id));
          } else {
            newAlerts.forEach(a => {
              knownAlertIds.current.add(a.id);
              const toastId = `${a.id}-${Date.now()}`;
              setToasts(prev => [...prev, { id: toastId, type: a.type, message: a.message }]);
              setTimeout(() => setToasts(prev => prev.filter(t => t.id !== toastId)), 6000);
            });
          }
        } catch (e) {}
      };
      pollAlerts();
      
      const handleAlertsUpdated = () => {
        pollAlerts();
      };
      window.addEventListener('alerts-updated', handleAlertsUpdated);

      const interval = setInterval(pollAlerts, 15000);
      return () => {
        clearInterval(interval);
        window.removeEventListener('alerts-updated', handleAlertsUpdated);
      };
    }
  }, [role, user.farmId]);

  const switchFarm = async (farmId) => {
    if (farmId === user.farmId) return;
    try {
      const res = await axios.post(`/api/auth/switch-farm/${farmId}`, {}, { headers });
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      window.location.reload();
    } catch (e) {
      if (window.showToast) window.showToast('Error', 'No se pudo cambiar de finca.');
    }
  };

  const createNewFarm = async () => {
    if (farmPlan !== 'Productor') {
      if (window.showToast) {
        window.showToast('Actualizar Plan', 'Solo el plan Productor permite administrar múltiples fincas. Actualice su plan en la web.');
      }
      return;
    }
    setIsCreateFarmModalOpen(true);
  };

  const linkWorkerFarm = async () => {
    if (!linkCode.trim()) {
      if (window.showToast) window.showToast('Alerta', 'Ingresa un código de invitación.');
      return;
    }

    setIsLinkingFarm(true);
    try {
      const res = await axios.post(
        '/api/auth/link-worker-farm',
        { code: linkCode.trim() },
        { headers }
      );
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      setIsLinkFarmModalOpen(false);
      setLinkCode('');
      if (window.showToast) window.showToast('Éxito', 'Finca vinculada correctamente.');
      window.location.reload();
    } catch (e) {
      if (window.showToast) window.showToast('Error', e.response?.data?.error || 'No se pudo vincular la finca.');
    } finally {
      setIsLinkingFarm(false);
    }
  };

  const ownerLinks = [
    { name: 'Dashboard', path: '/app/owner', icon: <LayoutDashboard size={20} /> },
    { name: 'Histórico Climático', path: '/app/owner/historical', icon: <BarChart2 size={20} /> },
    { name: 'Alertas', path: '/app/owner/alerts', icon: <Bell size={20} /> },
    { name: 'Actividades', path: '/app/owner/activities', icon: <Calendar size={20} /> },
    { name: 'Personal y Reportes', path: '/app/owner/workers', icon: <Users size={20} /> },
    { name: 'Simulación IA', path: '/app/owner/ai', icon: <FlaskConical size={20} /> },
    { name: 'Pagos', path: '/app/owner/payments', icon: <Wallet size={20} /> },
    { name: 'Configuración', path: '/app/owner/config', icon: <Settings size={20} /> },
  ];

  const workerLinks = [
    { name: 'Mi Panel', path: '/app/worker', icon: <LayoutDashboard size={20} /> },
    { name: 'Mis Actividades', path: '/app/worker/activities', icon: <Calendar size={20} /> },
    { name: 'Mis Pagos', path: '/app/worker/payments', icon: <Wallet size={20} /> },
  ];

  const adminLinks = [
    { name: 'Admin Consola', path: '/app/admin', icon: <LayoutDashboard size={20} /> }
  ];

  const links = role === 'ADMIN' ? adminLinks : (role === 'OWNER' ? ownerLinks : workerLinks);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--background)' }}>
      {sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 40 }} />
      )}

      <aside className="app-sidebar" style={{ 
        position: 'fixed', top: 0, left: 0, bottom: 0, width: '250px', background: 'var(--surface)', borderRight: '1px solid var(--border)',
        transform: sidebarOpen ? 'translateX(0)' : 'translateX(-100%)', transition: 'transform var(--transition-normal)', zIndex: 50, display: 'flex', flexDirection: 'column'
      }}>
        <div style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <img src="/brotify-logo.svg" alt="Logo" style={{ width: '28px', height: '28px' }} />
            <h2 style={{ color: 'var(--primary)', fontWeight: '700', fontSize: '1.25rem', margin: 0 }}>Brotify</h2>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden" style={{ color: 'var(--text-muted)' }}><X size={24} /></button>
        </div>

        <nav style={{ flex: 1, padding: '1rem 0' }}>
          {links.map((link) => {
            const isActive = location.pathname === link.path;
            return (
              <Link key={link.name} to={link.path} onClick={() => setSidebarOpen(false)} style={{
                display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 1.5rem', color: isActive ? 'var(--primary)' : 'var(--text-main)',
                background: isActive ? 'rgba(16, 185, 129, 0.1)' : 'transparent', borderRight: isActive ? '3px solid var(--primary)' : '3px solid transparent', fontWeight: isActive ? '600' : '400',
              }}>
                {link.icon} {link.name}
              </Link>
            )
          })}
        </nav>

        <div style={{ padding: '1rem', borderTop: '1px solid var(--border)' }}>
          <button onClick={handleLogout} className="btn btn-secondary w-full" style={{ justifyContent: 'flex-start', color: 'var(--danger)' }}>
            <LogOut size={20} /> Cerrar Sesión
          </button>
        </div>
      </aside>

      <main className="app-main" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <header className="app-header" style={{ background: 'var(--surface)', padding: '1rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '1rem', position: 'sticky', top: 0, zIndex: 30 }}>
          <button className="mobile-menu-button" onClick={() => setSidebarOpen(true)} style={{ color: 'var(--text-main)' }}><Menu size={24} /></button>
          
          <div className="app-header-title" style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <h1 style={{ fontSize: '1.1rem', margin: 0, color: 'var(--text-main)' }}>
              {(() => {
                const currentPage = links.find(l => l.path === location.pathname)?.name;
                if (currentPage === 'Dashboard' || currentPage === 'Mi Panel') return farmName || currentPage;
                return currentPage || 'Brotify';
              })()}
            </h1>
            
            {role === 'OWNER' && ownedFarms.length > 0 && (
              <div style={{ position: 'relative' }}>
                <button 
                  onClick={() => setShowFarmSelector(!showFarmSelector)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                >
                  <ChevronDown size={16} />
                </button>
                {showFarmSelector && (
                  <div style={{ position: 'absolute', top: '100%', left: 0, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)', minWidth: '200px', zIndex: 100, marginTop: '0.5rem' }}>
                    {ownedFarms.map(f => (
                      <button key={f.id} onClick={() => switchFarm(f.id)} style={{ width: '100%', textAlign: 'left', padding: '0.75rem 1rem', background: f.id === user.farmId ? 'rgba(16,185,129,0.1)' : 'transparent', border: 'none', color: f.id === user.farmId ? 'var(--primary)' : 'var(--text-main)', cursor: 'pointer', fontSize: '0.875rem' }}>
                        {f.name} {f.id === user.farmId && '✓'}
                      </button>
                    ))}
                    <button onClick={createNewFarm} style={{ width: '100%', textAlign: 'left', padding: '0.75rem 1rem', background: 'transparent', border: 'none', borderTop: '1px solid var(--border)', color: 'var(--primary)', cursor: 'pointer', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Plus size={14} /> Nueva Finca
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="app-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {role === 'WORKER' && !user.farmId && (
              <button
                onClick={() => setIsLinkFarmModalOpen(true)}
                className="btn btn-primary"
                style={{ height: 'auto', padding: '0.45rem 0.85rem', fontSize: '0.85rem', gap: '0.45rem' }}
              >
                <Link2 size={16} /> Vincular finca
              </button>
            )}
            {role === 'OWNER' && (
              <button 
                onClick={() => {
                  setPaywallReason(null);
                  setIsPaywallOpen(true);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  color: farmPlan === 'Cultivo' ? '#d97706' : 'var(--primary)',
                  background: farmPlan === 'Cultivo' ? 'rgba(217, 119, 6, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                  border: farmPlan === 'Cultivo' ? '1px solid rgba(217, 119, 6, 0.3)' : '1px solid rgba(16, 185, 129, 0.3)',
                  padding: '0.25rem 0.75rem',
                  borderRadius: '999px',
                  fontSize: '0.8rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  outline: 'none'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'scale(1.05)';
                  e.currentTarget.style.boxShadow = farmPlan === 'Cultivo' ? '0 0 10px rgba(217, 119, 6, 0.2)' : '0 0 10px rgba(16, 185, 129, 0.2)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <Zap size={14} fill={farmPlan === 'Cultivo' ? 'none' : 'currentColor'} /> 
                <span className="header-plan-text">Plan {farmPlan} {farmPlan === 'Cultivo' && ' (Demo)'}</span>
              </button>
            )}
            {isOffline && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'white', background: 'var(--danger)', padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.875rem', fontWeight: '500' }}>
                <WifiOff size={16} /> Sin conexión
              </div>
            )}
            {queueCount > 0 && (
              <button 
                onClick={() => {
                  if (window.showToast) window.showToast('Sincronizando', 'Sincronizando cambios locales con el servidor...');
                  syncOfflineRequests();
                }}
                title="Sincronizar cambios pendientes"
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#0f172a', background: '#eab308', border: 'none', padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.8rem', fontWeight: '700', cursor: 'pointer' }}
              >
                <RefreshCw size={12} /> {queueCount} pend.
              </button>
            )}
            {role === 'OWNER' && (
              <div style={{ position: 'relative', cursor: 'pointer' }} onClick={() => navigate('/app/owner/alerts')}>
                <Bell size={24} style={{ color: unreadCount > 0 ? 'var(--warning)' : 'var(--text-muted)' }} />
                {unreadCount > 0 && (
                  <span style={{ position: 'absolute', top: '-6px', right: '-6px', background: 'var(--danger)', color: 'white', fontSize: '0.6rem', fontWeight: '700', minWidth: '16px', height: '16px', borderRadius: '999px', border: '2px solid var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </div>
            )}
          </div>
        </header>

        <div className="app-content" style={{ padding: '1.5rem', flex: 1, overflowY: 'auto' }}>
          {children}
        </div>
      </main>

      <div style={{ position: 'fixed', bottom: '1.5rem', right: '1.5rem', zIndex: 9999, display: 'flex', flexDirection: 'column', gap: '0.75rem', pointerEvents: 'none' }}>
        {toasts.map(toast => {
          const isOfflineToast = toast.id.startsWith('offline-');
          const isOnlineToast = toast.id.startsWith('online-');
          const isSyncToast = toast.id.startsWith('sync-');
          
          const typeLower = toast.type.toLowerCase();
          const isError = typeLower.includes('error') || typeLower.includes('fallo') || typeLower.includes('alerta');
          const isSuccess = typeLower.includes('éxito') || typeLower.includes('exito') || isOnlineToast || isSyncToast;
          const color = isOfflineToast || isError ? '#ef4444' : isSuccess ? '#10b981' : '#f59e0b';
          
          let icon = <AlertTriangle size={18} style={{ color }} />;
          if (isOfflineToast) icon = <WifiOff size={18} style={{ color }} />;
          else if (isOnlineToast) icon = <Wifi size={18} style={{ color }} />;
          else if (isSyncToast) icon = <RefreshCw size={18} style={{ color }} />;
          else if (isSuccess) icon = <CheckCircle2 size={18} style={{ color }} />;

          return (
            <div key={toast.id} style={{
              background: '#1e293b', border: `1px solid ${color}`, borderLeft: `4px solid ${color}`,
              borderRadius: '0.75rem', padding: '1rem 1.25rem', minWidth: '300px', maxWidth: '380px',
              boxShadow: '0 8px 32px rgba(0,0,0,0.4)', pointerEvents: 'all', animation: 'slideInRight 0.3s ease',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                {icon}
                <span style={{ fontWeight: '700', fontSize: '0.875rem', color }}>{toast.type}</span>
              </div>
              <p style={{ fontSize: '0.8rem', color: '#cbd5e1', margin: 0, lineHeight: '1.4' }}>{toast.message}</p>
            </div>
          );
        })}
      </div>

      {isCreateFarmModalOpen && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 99999,
          animation: 'fadeIn 0.2s ease-out'
        }}>
          <div className="card" style={{
            width: '90%', maxWidth: '400px', padding: '1.75rem',
            background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)',
            animation: 'scaleUp 0.2s ease-out'
          }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: '700', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-main)' }}>
              <Plus size={20} style={{ color: 'var(--primary)' }} /> Crear Nueva Finca
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
              Ingresa el nombre para registrar tu nueva finca cafetalera en la plataforma.
            </p>
            
            <input 
              type="text" 
              placeholder="Ej. Hacienda El Cafetal" 
              value={newFarmName}
              onChange={(e) => setNewFarmName(e.target.value)}
              style={{
                width: '100%', padding: '0.75rem 1rem', background: 'var(--background)',
                border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
                color: 'var(--text-main)', fontSize: '0.9rem', marginBottom: '1.5rem',
                outline: 'none', transition: 'border-color 0.2s'
              }}
              onFocus={(e) => e.target.style.borderColor = 'var(--primary)'}
              onBlur={(e) => e.target.style.borderColor = 'var(--border)'}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button 
                onClick={() => {
                  setIsCreateFarmModalOpen(false);
                  setNewFarmName('');
                }} 
                className="btn btn-secondary" 
                style={{ fontSize: '0.85rem', padding: '0.5rem 1.25rem', height: 'auto' }}
              >
                Cancelar
              </button>
              <button 
                onClick={async () => {
                  if (!newFarmName.trim()) {
                    if (window.showToast) window.showToast('Alerta', 'El nombre no puede estar vacío.');
                    return;
                  }
                  try {
                    const res = await axios.post('/api/farm', { name: newFarmName }, { headers });
                    setIsCreateFarmModalOpen(false);
                    setNewFarmName('');
                    if (window.showToast) window.showToast('Éxito', 'Finca creada con éxito. Cambiando...');
                    await switchFarm(res.data.id);
                  } catch (e) {
                    if (window.showToast) window.showToast('Error', e.response?.data?.error || 'Error al crear la finca.');
                  }
                }} 
                className="btn btn-primary"
                style={{ fontSize: '0.85rem', padding: '0.5rem 1.25rem', height: 'auto' }}
              >
                Crear Finca
              </button>
            </div>
          </div>
        </div>
      )}

      {isLinkFarmModalOpen && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 99999,
          animation: 'fadeIn 0.2s ease-out', padding: '1rem'
        }}>
          <div className="card" style={{
            width: '100%', maxWidth: '420px', padding: '1.75rem',
            background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.25rem' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-main)' }}>
                  <Link2 size={20} style={{ color: 'var(--primary)' }} /> Vincular finca
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '0.5rem 0 0 0', lineHeight: 1.5 }}>
                  Ingresa el código de invitación que te compartió el dueño de la finca.
                </p>
              </div>
              <button onClick={() => setIsLinkFarmModalOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <input
              type="text"
              className="input-field"
              placeholder="AT-XXXXX"
              value={linkCode}
              onChange={(e) => setLinkCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') linkWorkerFarm();
              }}
              style={{ letterSpacing: '0.08em', fontWeight: 700, marginBottom: '1.5rem' }}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                onClick={() => {
                  setIsLinkFarmModalOpen(false);
                  setLinkCode('');
                }}
                className="btn btn-secondary"
                style={{ fontSize: '0.85rem', padding: '0.5rem 1.25rem', height: 'auto' }}
              >
                Cancelar
              </button>
              <button
                onClick={linkWorkerFarm}
                disabled={isLinkingFarm}
                className="btn btn-primary"
                style={{ fontSize: '0.85rem', padding: '0.5rem 1.25rem', height: 'auto', opacity: isLinkingFarm ? 0.7 : 1 }}
              >
                {isLinkingFarm ? 'Vinculando...' : 'Vincular'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isPaywallOpen && (
        <div
          className="paywall-overlay"
          onClick={() => {
            setIsPaywallOpen(false);
            setPaywallReason(null);
          }}
          style={{
          position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 999999,
          animation: 'fadeIn 0.2s ease-out'
        }}>
          <div
            className="paywall-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
            width: '90%', maxWidth: '850px', background: 'var(--surface)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-2xl)', display: 'flex', flexDirection: 'column',
            overflow: 'hidden', animation: 'scaleUp 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
          }}>
            
            {/* Gradient Header */}
            <div className="paywall-header" style={{
              background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
              padding: '1.75rem 2rem', borderBottom: '1px solid var(--border)',
              position: 'relative', display: 'flex', flexDirection: 'column', gap: '0.5rem'
            }}>
              <button 
                onClick={() => {
                  setIsPaywallOpen(false);
                  setPaywallReason(null);
                }}
                style={{
                  position: 'absolute', top: '1.5rem', right: '1.5rem', background: 'rgba(255,255,255,0.06)',
                  border: 'none', color: '#94a3b8', width: '32px', height: '32px', borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.15)'; e.currentTarget.style.color = '#fff'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; e.currentTarget.style.color = '#94a3b8'; }}
              >
                <X size={18} />
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#10b981' }}>
                <Zap size={22} fill="currentColor" />
                <span style={{ fontSize: '0.85rem', fontWeight: '700', letterSpacing: '1px', textTransform: 'uppercase' }}>Planes de Suscripción</span>
              </div>
              <h3 style={{ fontSize: '1.5rem', fontWeight: '800', margin: 0, color: 'white', letterSpacing: '-0.5px' }}>
                Lleva tu Finca al Siguiente Nivel
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#cbd5e1', margin: 0, maxWidth: '600px' }}>
                Desbloquea todo el potencial de tu producción de café con capacidades ampliadas, alertas meteorológicas avanzadas y Agro IA ilimitada.
              </p>
            </div>

            {/* Limit Warning Bar */}
            {paywallReason && (
              <div style={{
                background: 'rgba(217, 119, 6, 0.12)', borderBottom: '1px solid rgba(217, 119, 6, 0.25)',
                padding: '0.75rem 2rem', display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#f59e0b'
              }}>
                <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                <p style={{ fontSize: '0.85rem', margin: 0, fontWeight: '600' }}>
                  {paywallReason.error || 'Has superado el límite de tu plan actual.'}
                </p>
              </div>
            )}

            {/* Content Area */}
            <div className="paywall-content" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', background: '#0f172a', color: '#cbd5e1' }}>
              
              <div className="paywall-plans-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                
                {/* Plan Cafetal Column */}
                <div style={{
                  background: 'rgba(30, 41, 59, 0.5)', border: '1px solid rgba(255,255,255,0.05)',
                  borderRadius: 'var(--radius-md)', padding: '1.75rem', display: 'flex', flexDirection: 'column',
                  justifyContent: 'space-between', minHeight: '340px', transition: 'all 0.3s ease',
                  position: 'relative', overflow: 'hidden'
                }}
                className="plan-paywall-card"
                >
                  <div>
                    <span style={{
                      fontSize: '0.7rem', fontWeight: '700', background: 'rgba(16, 185, 129, 0.15)',
                      color: 'var(--primary)', padding: '0.25rem 0.6rem', borderRadius: '4px', textTransform: 'uppercase'
                    }}>
                      Recomendado
                    </span>
                    <h4 style={{ fontSize: '1.25rem', fontWeight: '800', margin: '0.75rem 0 0.25rem 0', color: 'white' }}>Plan Cafetal</h4>
                    <p style={{ fontSize: '0.8rem', color: '#cbd5e1', margin: '0 0 1.25rem 0' }}>Para fincas en crecimiento y optimización laboral.</p>
                    
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.25rem', marginBottom: '1.5rem' }}>
                      <span style={{ fontSize: '1.75rem', fontWeight: '800', color: 'white' }}>$49.900</span>
                      <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>COP/mes</span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.85rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CheckCircle2 size={15} style={{ color: 'var(--primary)' }} fill="none" />
                        <span style={{ color: '#cbd5e1' }}>Hasta <strong>15 trabajadores</strong></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CheckCircle2 size={15} style={{ color: 'var(--primary)' }} fill="none" />
                        <span style={{ color: '#cbd5e1' }}>Hasta <strong>10 sensores IoT</strong></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CheckCircle2 size={15} style={{ color: 'var(--primary)' }} fill="none" />
                        <span style={{ color: '#cbd5e1' }}>Registro de café <strong>Ilimitado</strong></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CheckCircle2 size={15} style={{ color: 'var(--primary)' }} fill="none" />
                        <span style={{ color: '#cbd5e1' }}>Agro IA <strong>Ilimitado</strong> y simulación</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CheckCircle2 size={15} style={{ color: 'var(--primary)' }} fill="none" />
                        <span style={{ color: '#cbd5e1' }}>Exportación de reportes a CSV</span>
                      </div>
                    </div>
                  </div>

                  <button 
                    onClick={() => {
                      setIsPaywallOpen(false);
                      setPaywallReason(null);
                      navigate('/mock-checkout?plan=Cafetal&price=49900');
                    }}
                    style={{
                      width: '100%', padding: '0.75rem', background: 'var(--primary)', color: 'white',
                      border: 'none', borderRadius: 'var(--radius-md)', fontWeight: '700', cursor: 'pointer',
                      marginTop: '1.75rem', fontSize: '0.875rem', transition: 'all 0.2s', display: 'flex',
                      alignItems: 'center', justifyContent: 'center', gap: '0.5rem'
                    }}
                  >
                    Activar Plan Cafetal
                  </button>
                </div>

                {/* Plan Productor Column */}
                <div style={{
                  background: 'rgba(30, 41, 59, 0.5)', border: '1px solid rgba(255,255,255,0.05)',
                  borderRadius: 'var(--radius-md)', padding: '1.75rem', display: 'flex', flexDirection: 'column',
                  justifyContent: 'space-between', minHeight: '340px', transition: 'all 0.3s ease',
                  position: 'relative', overflow: 'hidden'
                }}
                className="plan-paywall-card"
                >
                  <div style={{
                    position: 'absolute', top: 0, right: 0, background: '#7c3aed', color: 'white',
                    fontSize: '0.65rem', fontWeight: '800', padding: '0.25rem 1rem', transform: 'rotate(45deg) translate(25px, -10px)',
                    width: '100px', textAlign: 'center'
                  }}>
                    PRO
                  </div>
                  <div>
                    <span style={{
                      fontSize: '0.7rem', fontWeight: '700', background: 'rgba(124, 58, 237, 0.15)',
                      color: '#a78bfa', padding: '0.25rem 0.6rem', borderRadius: '4px', textTransform: 'uppercase'
                    }}>
                      Empresarial
                    </span>
                    <h4 style={{ fontSize: '1.25rem', fontWeight: '800', margin: '0.75rem 0 0.25rem 0', color: 'white' }}>Plan Productor</h4>
                    <p style={{ fontSize: '0.8rem', color: '#cbd5e1', margin: '0 0 1.25rem 0' }}>Para grandes corporaciones y múltiples fincas.</p>
                    
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.25rem', marginBottom: '1.5rem' }}>
                      <span style={{ fontSize: '1.75rem', fontWeight: '800', color: 'white' }}>$99.900</span>
                      <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>COP/mes</span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.85rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CheckCircle2 size={15} style={{ color: '#a78bfa' }} fill="none" />
                        <span style={{ color: '#cbd5e1' }}>Trabajadores <strong>Ilimitados</strong></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CheckCircle2 size={15} style={{ color: '#a78bfa' }} fill="none" />
                        <span style={{ color: '#cbd5e1' }}>Sensores IoT <strong>Ilimitados</strong></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CheckCircle2 size={15} style={{ color: '#a78bfa' }} fill="none" />
                        <span style={{ color: '#cbd5e1' }}>Administración de <strong>Múltiples Fincas</strong></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CheckCircle2 size={15} style={{ color: '#a78bfa' }} fill="none" />
                        <span style={{ color: '#cbd5e1' }}><strong>Asistente IA de Precios</strong></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CheckCircle2 size={15} style={{ color: '#a78bfa' }} fill="none" />
                        <span style={{ color: '#cbd5e1' }}>Monitoreo avanzado y alertas climáticas</span>
                      </div>
                    </div>
                  </div>

                  <button 
                    onClick={() => {
                      setIsPaywallOpen(false);
                      setPaywallReason(null);
                      navigate('/mock-checkout?plan=Productor&price=99900');
                    }}
                    style={{
                      width: '100%', padding: '0.75rem', background: '#7c3aed', color: 'white',
                      border: 'none', borderRadius: 'var(--radius-md)', fontWeight: '700', cursor: 'pointer',
                      marginTop: '1.75rem', fontSize: '0.875rem', transition: 'all 0.2s', display: 'flex',
                      alignItems: 'center', justifyContent: 'center', gap: '0.5rem'
                    }}
                  >
                    Activar Plan Productor
                  </button>
                </div>

              </div>

              {/* Free Trial / Demo Note */}
              <div style={{
                textAlign: 'center', fontSize: '0.8rem', color: '#64748b', borderTop: '1px solid rgba(255,255,255,0.05)',
                paddingTop: '1.25rem', marginTop: '0.5rem'
              }}>
                Estás navegando en el plan <strong>Cultivo (Demo)</strong>. Los precios son simulados con fines puramente académicos.
              </div>
            </div>

          </div>
        </div>
      )}

      <style>{`
        @media (min-width: 768px) { .app-sidebar { transform: translateX(0) !important; } }
        @keyframes slideInRight { from { transform: translateX(120%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
      `}</style>
    </div>
  );
}
