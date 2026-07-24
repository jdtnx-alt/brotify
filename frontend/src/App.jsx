import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Landing from './pages/Landing';
import Login from './pages/Login';
import BrowserBlocker from './components/BrowserBlocker';
import Layout from './components/Layout';
import PaymentSuccess from './pages/PaymentSuccess';
import MockCheckout from './pages/MockCheckout';
import axios from 'axios';

// Global Axios Interceptor to catch plan limits and trigger the paywall modal
axios.interceptors.response.use(
  response => response,
  error => {
    if (
      error.response &&
      error.response.status === 403 &&
      error.response.data &&
      error.response.data.code === 'LIMIT_EXCEEDED'
    ) {
      window.dispatchEvent(new CustomEvent('paywall-triggered', { detail: error.response.data }));
    }
    return Promise.reject(error);
  }
);

// Rutas Dueño
import OwnerDashboard from './pages/owner/Dashboard';
import OwnerAlerts from './pages/owner/Alerts';
import OwnerActivities from './pages/owner/Activities';
import OwnerConfig from './pages/owner/Config';
import OwnerHistorical from './pages/owner/Historical';
import OwnerAISimulation from './pages/owner/AISimulation';
import OwnerWorkers from './pages/owner/Workers';
import OwnerPayments from './pages/owner/Payments';

// Rutas Trabajador
import WorkerDashboard from './pages/worker/Dashboard';
import WorkerActivities from './pages/worker/Activities';
import WorkerPayments from './pages/worker/Payments';

// Rutas Admin
import AdminDashboard from './pages/admin/Dashboard';

function App() {
  const isCheckoutLogin = window.location.pathname === '/login'
    && new URLSearchParams(window.location.search).get('checkout') === 'true';

  const [isStandalone, setIsStandalone] = useState(() => {
    const matchMedia = window.matchMedia('(display-mode: standalone)').matches;
    const navigatorStandalone = window.navigator.standalone === true;
    let isForced = localStorage.getItem('forceApp') === 'true';

    // Si entra a la raíz directamente y no es un dispositivo standalone real, le quitamos la fuerza
    if (window.location.pathname === '/' && !matchMedia && !navigatorStandalone) {
      localStorage.removeItem('forceApp');
      isForced = false;
    }
    return matchMedia || navigatorStandalone || isForced;
  });

  useEffect(() => {
    const checkStandalone = () => {
      const matchMedia = window.matchMedia('(display-mode: standalone)').matches;
      const navigatorStandalone = window.navigator.standalone === true;
      let isForced = localStorage.getItem('forceApp') === 'true';
      
      // Si entra a la raíz directamente y no es un dispositivo standalone real, le quitamos la fuerza
      if (window.location.pathname === '/' && !matchMedia && !navigatorStandalone) {
        localStorage.removeItem('forceApp');
        isForced = false;
      }
      
      setIsStandalone(matchMedia || navigatorStandalone || isForced);
    };

    checkStandalone();
    const mq = window.matchMedia('(display-mode: standalone)');
    if (mq.addEventListener) {
      mq.addEventListener('change', checkStandalone);
    } else if (mq.addListener) {
      mq.addListener(checkStandalone);
    }
    return () => {
      if (mq.removeEventListener) {
        mq.removeEventListener('change', checkStandalone);
      } else if (mq.removeListener) {
        mq.removeListener(checkStandalone);
      }
    };
  }, []);

  // MODO APP y WEB integrados en el Router
  return (
    <Router>
      <Routes>
        {/* Raíz: Si no es standalone ni está forzada, muestra Landing. Si no, redirige a login */}
        <Route path="/" element={(!isStandalone) ? <Landing /> : <Navigate to="/login" replace />} />
        <Route path="/login" element={(isStandalone || isCheckoutLogin) ? <Login /> : <BrowserBlocker />} />

        {/* Rutas Dueño */}
        <Route path="/app/owner" element={<Layout role="OWNER"><OwnerDashboard /></Layout>} />
        <Route path="/app/owner/historical" element={<Layout role="OWNER"><OwnerHistorical /></Layout>} />
        <Route path="/app/owner/alerts" element={<Layout role="OWNER"><OwnerAlerts /></Layout>} />
        <Route path="/app/owner/activities" element={<Layout role="OWNER"><OwnerActivities /></Layout>} />
        <Route path="/app/owner/workers" element={<Layout role="OWNER"><OwnerWorkers /></Layout>} />
        <Route path="/app/owner/ai" element={<Layout role="OWNER"><OwnerAISimulation /></Layout>} />
        <Route path="/app/owner/payments" element={<Layout role="OWNER"><OwnerPayments /></Layout>} />
        <Route path="/app/owner/config" element={<Layout role="OWNER"><OwnerConfig /></Layout>} />

        {/* Rutas Admin */}
        <Route path="/app/admin" element={<Layout role="ADMIN"><AdminDashboard /></Layout>} />

        {/* Rutas Trabajador */}
        <Route path="/app/worker" element={<Layout role="WORKER"><WorkerDashboard /></Layout>} />
        <Route path="/app/worker/activities" element={<Layout role="WORKER"><WorkerActivities /></Layout>} />
        <Route path="/app/worker/payments" element={<Layout role="WORKER"><WorkerPayments /></Layout>} />

        <Route path="/payment-success" element={<PaymentSuccess />} />
        <Route path="/mock-checkout" element={<MockCheckout />} />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
