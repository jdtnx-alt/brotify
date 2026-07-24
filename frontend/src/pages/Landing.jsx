import { useState, useEffect } from 'react';
import { Cpu, Activity, Zap, Download, Users, Check, Award, X, Thermometer, Droplets, Scale, Signal, ChevronLeft, ChevronRight } from 'lucide-react';

export default function Landing() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showSuccessMsg, setShowSuccessMsg] = useState(false);
  const [installModal, setInstallModal] = useState(false);
  const [activePlanIndex, setActivePlanIndex] = useState(1);
  const [activeBenefitIndex, setActiveBenefitIndex] = useState(0);

  useEffect(() => {
    localStorage.removeItem('forceApp');
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment_success') === 'true') {
      setShowSuccessMsg(true);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const promptInstall = async () => {
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setDeferredPrompt(null);
    return true;
  };

  // Abre la app si está instalada, o intenta instalarla si no lo está
  const openOrInstallApp = async () => {
    window.open('web+brotify://login', '_self');
    setTimeout(() => {
      if (document.hasFocus()) {
        setInstallModal(true);
      }
    }, 1500);
  };
  // Botón principal de descarga: intenta instalar primero, luego deep link
  const handleDownloadOrOpenClick = async () => {
    const prompted = await promptInstall();
    if (!prompted) setInstallModal(true);
  };
  const handlePlanClick = (plan) => {
    const numericPrice = plan.price.replace(/[^0-9]/g, '') || '0';
    const params = new URLSearchParams({
      checkout: 'true',
      role: 'OWNER',
      plan: plan.name,
      price: numericPrice
    });
    window.location.assign(`/login?${params.toString()}`);
  };
  const PLANS = [
    {
      name: 'Cultivo',
      price: 'Gratis',
      desc: 'Demo interactiva para iniciar la digitalización de tu finca.',
      features: [
        'Hasta 2 trabajadores activos',
        'Hasta 3 sensores IoT',
        'Hasta 150 kg de café recolectado al mes',
        'Hasta 3 recomendaciones de Agro IA al mes',
        'Historial de los últimos 7 días',
        'Alertas de umbrales climáticos'
      ],
      not: [
        'Exportación de reportes CSV',
        'Simulación de escenarios con IA',
        'Administración de múltiples fincas'
      ],
      btn: 'Empezar Gratis',
      color: '#94a3b8'
    },
    {
      name: 'Cafetal',
      price: '$49,900',
      period: '/mes',
      desc: 'Para fincas en crecimiento que necesitan análisis de datos y exportación.',
      features: [
        'Todo lo del plan Cultivo, además:',
        'Hasta 15 trabajadores activos',
        'Hasta 10 sensores IoT',
        'Registro de café ilimitado',
        'Consultas de Agro IA ilimitadas',
        'Simulación de escenarios con IA',
        'Exportación de reportes CSV',
        'Historial completo de actividades'
      ],
      not: ['Administración de múltiples fincas'],
      btn: 'Elegir Cafetal',
      color: 'var(--primary)',
      popular: true
    },
    {
      name: 'Productor',
      price: '$99,900',
      period: '/mes',
      desc: 'Control total para empresarios cafeteros con múltiples terrenos.',
      features: [
        'Todo lo del plan Cafetal, además:',
        'Trabajadores ilimitados',
        'Sensores ilimitados',
        'Administración de múltiples fincas',
        'Soporte prioritario',
        'Asistente IA de precios'
      ],
      not: [],
      btn: 'Elegir Productor',
      color: '#ffffff'
    }
  ];

  const goToPreviousPlan = () => {
    setActivePlanIndex((current) => (current === 0 ? PLANS.length - 1 : current - 1));
  };

  const goToNextPlan = () => {
    setActivePlanIndex((current) => (current === PLANS.length - 1 ? 0 : current + 1));
  };

  const BENEFITS = [
    {
      title: 'Monitoreo IoT',
      desc: 'Control de variables climáticas con alertas inmediatas.',
      icon: <Activity size={24} />,
      bg: 'rgba(16, 185, 129, 0.1)',
      color: 'var(--primary)'
    },
    {
      title: 'IA Predictiva',
      desc: 'Anticípate al clima y mejora tus procesos de fertilización.',
      icon: <Zap size={24} />,
      bg: 'rgba(245, 158, 11, 0.1)',
      color: 'var(--warning)'
    },
    {
      title: 'Gestión de Personal',
      desc: 'Calcula pagos y supervisa actividades en tiempo real.',
      icon: <Users size={24} />,
      bg: 'rgba(59, 130, 246, 0.1)',
      color: '#3b82f6'
    }
  ];

  const getLoopOffset = (index, activeIndex, total) => {
    let offset = index - activeIndex;
    if (offset > total / 2) offset -= total;
    if (offset < -total / 2) offset += total;
    return offset;
  };

  const getCarouselPositionClass = (offset) => {
    if (offset === 0) return 'carousel-center';
    return offset < 0 ? 'carousel-prev' : 'carousel-next';
  };

  const goToPreviousBenefit = () => {
    setActiveBenefitIndex((current) => (current === 0 ? BENEFITS.length - 1 : current - 1));
  };

  const goToNextBenefit = () => {
    setActiveBenefitIndex((current) => (current === BENEFITS.length - 1 ? 0 : current + 1));
  };

  return (
    <div className="landing-page" style={{ overflowX: 'hidden' }}>
      
      {showSuccessMsg && (
        <div style={{
          position: 'fixed',
          top: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(16, 185, 129, 0.95)',
          backdropFilter: 'blur(10px)',
          color: 'white',
          padding: '1.5rem 2.5rem',
          borderRadius: '1.5rem',
          boxShadow: '0 20px 45px rgba(0,0,0,0.3)',
          zIndex: 99999,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.75rem',
          maxWidth: '90%',
          width: '500px',
          border: '1px solid rgba(255,255,255,0.2)',
          textAlign: 'center',
          animation: 'slideDown 0.5s ease-out'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Award size={28} />
            <h3 style={{ color: 'white', margin: 0, fontSize: '1.25rem', fontWeight: '800' }}>¡Pago Procesado Exitosamente!</h3>
          </div>
          <p style={{ color: 'rgba(255,255,255,0.9)', margin: 0, fontSize: '0.95rem', lineHeight: '1.5' }}>
            Tu plan ha sido activado correctamente. **Descarga nuestra aplicación Brotify** para empezar a disfrutar de tu plan y administrar tu producción.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem', width: '100%' }}>
            <button onClick={handleDownloadOrOpenClick} className="btn btn-primary" style={{ flex: 1, background: '#ffffff', color: '#10b981', fontWeight: '700', padding: '0.6rem' }}>
              Descargar App
            </button>
            <button onClick={() => setShowSuccessMsg(false)} style={{ border: '1px solid rgba(255,255,255,0.4)', background: 'transparent', color: 'white', borderRadius: 'var(--radius-md)', padding: '0.6rem 1rem', cursor: 'pointer', fontWeight: '600' }}>
              Cerrar
            </button>
          </div>
        </div>
      )}

      <nav className="landing-nav" style={{ padding: '1rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', borderBottom: '1px solid #e2e8f0', position: 'relative', zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)', fontWeight: '700', fontSize: '1.5rem' }}>
          <img src="/brotify-logo.svg" alt="Brotify Logo" style={{ width: '32px', height: '32px' }} />
          Brotify
        </div>
        <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
          <button onClick={handleDownloadOrOpenClick} className="btn btn-primary" style={{ padding: '0.6rem 1.2rem', borderRadius: '8px' }}>
            <Download size={18} /> Descargar App
          </button>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-bg"></div>
        <div className="hero-pattern"></div>
        <div className="hero-content">
          <div className="hero-text">
            <div className="badge-agro" style={{ color: '#10b981' }}><Cpu size={16} style={{ color: '#10b981' }} /> <span style={{ color: '#10b981' }}>Plataforma de Software Inteligente</span></div>
            <h1 className="hero-title" style={{ color: '#ffffff', background: 'none', WebkitTextFillColor: 'initial', fontSize: '3.5rem', lineHeight: '1.15', fontWeight: '800', marginBottom: '1.5rem' }}>
              El control total de tu <span style={{ color: 'var(--primary)' }}>producción cafetera</span> en la palma de tu mano.
            </h1>
            <p className="hero-subtitle" style={{ margin: '0 0 2.5rem 0', maxWidth: '650px', fontSize: '1.2rem', lineHeight: '1.6', color: '#cbd5e1' }}>
              Brotify transforma datos en decisiones. Monitorea sensores IoT, gestiona trabajadores y obtén predicciones con IA diseñadas para el campo colombiano.
            </p>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <button onClick={handleDownloadOrOpenClick} className="btn btn-primary hero-cta" style={{ padding: '1rem 2rem', fontSize: '1rem', borderRadius: '12px' }}>
                <Download size={20} /> Instalar Aplicación
              </button>
              <button onClick={openOrInstallApp} className="btn btn-secondary hero-cta" style={{ padding: '1rem 2rem', fontSize: '1rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.2)', color: 'white', background: 'transparent' }}>
                Ingresar a la App
              </button>
            </div>
          </div>

          <div className="hero-visual">
            <div className="mockup-container">
              <div className="mockup-card" style={{ background: 'rgba(15, 23, 42, 0.65)', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
                <div className="mockup-header" style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px #10b981' }}></div>
                    <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: '600', letterSpacing: '0.5px' }}>IOT ONLINE</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Signal size={14} color="#10b981" />
                    <span style={{ fontSize: '0.85rem', color: '#ffffff', fontWeight: '700' }}>Finca La Esperanza</span>
                  </div>
                </div>

                <div style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.03)', borderRadius: '1rem', padding: '1rem', marginBottom: '1.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: '500' }}>Cosecha Mensual</span>
                    <span style={{ fontSize: '0.8rem', color: '#10b981', fontWeight: '700' }}>82% del Límite</span>
                  </div>
                  <div style={{ width: '100%', height: '8px', background: 'rgba(255, 255, 255, 0.1)', borderRadius: '99px', overflow: 'hidden', marginBottom: '0.25rem' }}>
                    <div style={{ width: '82%', height: '100%', background: 'linear-gradient(90deg, #10b981, #059669)', borderRadius: '99px' }}></div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b' }}>
                    <span>123 kg recolectados</span>
                    <span>Límite: 150 kg</span>
                  </div>
                </div>

                <div className="mockup-grid">
                  <div className="mockup-stat" style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.03)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <Thermometer size={16} color="#f59e0b" />
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: '500' }}>Temperatura</span>
                    </div>
                    <span style={{ fontSize: '1.4rem', fontWeight: '800', color: '#ffffff' }}>22.4°C</span>
                    <span style={{ display: 'block', fontSize: '0.7rem', color: '#10b981', fontWeight: '600', marginTop: '0.25rem' }}>Óptimo para Arábica</span>
                  </div>

                  <div className="mockup-stat" style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.03)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <Droplets size={16} color="#3b82f6" />
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: '500' }}>Humedad Suelo</span>
                    </div>
                    <span style={{ fontSize: '1.4rem', fontWeight: '800', color: '#ffffff' }}>68%</span>
                    <span style={{ display: 'block', fontSize: '0.7rem', color: '#3b82f6', fontWeight: '600', marginTop: '0.25rem' }}>Humedad Adecuada</span>
                  </div>

                  <div className="mockup-stat" style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.03)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <Scale size={16} color="#10b981" />
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: '500' }}>Pesaje Hoy</span>
                    </div>
                    <span style={{ fontSize: '1.4rem', fontWeight: '800', color: '#ffffff' }}>45.8 kg</span>
                    <span style={{ display: 'block', fontSize: '0.7rem', color: '#a855f7', fontWeight: '600', marginTop: '0.25rem' }}>+12% vs ayer</span>
                  </div>

                  <div className="mockup-stat" style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.03)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <Users size={16} color="#a855f7" />
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: '500' }}>Trabajadores</span>
                    </div>
                    <span style={{ fontSize: '1.4rem', fontWeight: '800', color: '#ffffff' }}>2 / 2</span>
                    <span style={{ display: 'block', fontSize: '0.7rem', color: '#ef4444', fontWeight: '600', marginTop: '0.25rem' }}>Límite de Demo</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sección de Beneficios */}
      <section style={{ background: '#ffffff', color: '#0f172a' }}>
        <div className="container" style={{ padding: '5rem 1rem' }}>
          <div className="text-center" style={{ marginBottom: '4rem' }}>
            <h2 style={{ fontSize: '2.5rem', marginBottom: '1rem', color: '#0f172a' }}>Optimiza tu Finca</h2>
            <p style={{ color: '#64748b', maxWidth: '600px', margin: '0 auto' }}>Tecnología de vanguardia para el productor de café moderno.</p>
          </div>
          <div className="benefits-mobile-controls">
            <button onClick={goToPreviousBenefit} aria-label="Beneficio anterior" type="button">
              <ChevronLeft size={22} />
            </button>
            <div>
              <span>{BENEFITS[activeBenefitIndex].title}</span>
              <small>{activeBenefitIndex + 1} de {BENEFITS.length}</small>
            </div>
            <button onClick={goToNextBenefit} aria-label="Beneficio siguiente" type="button">
              <ChevronRight size={22} />
            </button>
          </div>

          <div className="landing-benefits-grid grid grid-cols-3 gap-4">
            {BENEFITS.map((benefit, index) => {
              const offset = getLoopOffset(index, activeBenefitIndex, BENEFITS.length);
              return (
              <div
                key={benefit.title}
                className={`benefit-card ${getCarouselPositionClass(offset)} ${index === activeBenefitIndex ? 'benefit-card-active' : ''}`}
                onClick={() => setActiveBenefitIndex(index)}
                style={{
                  background: '#f8fafc',
                  borderColor: '#e2e8f0',
                  '--carousel-offset': offset,
                  '--carousel-shift': `${offset * 72}vw`
                }}
              >
                <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: benefit.bg, color: benefit.color, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem' }}>
                  {benefit.icon}
                </div>
                <h3 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>{benefit.title}</h3>
                <p style={{ color: '#64748b' }}>{benefit.desc}</p>
              </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sección de Planes - OSCURA */}
      <section style={{ background: '#0f172a', padding: '6rem 1rem', position: 'relative', overflow: 'hidden' }}>
        {/* Fondo decorativo sutil */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '100%', opacity: 0.03, pointerEvents: 'none', background: 'radial-gradient(circle at 50% 50%, #10b981 0%, transparent 70%)' }}></div>
        
        <div className="container" style={{ position: 'relative', zIndex: 2 }}>
          <div className="text-center" style={{ marginBottom: '5rem' }}>
            <h2 style={{ fontSize: '2.5rem', marginBottom: '1rem', color: '#ffffff', fontWeight: '800' }}>Elige el plan ideal para tu éxito</h2>
            <p style={{ color: '#94a3b8', fontSize: '1.1rem' }}>Soluciones escalables para cada etapa de tu producción cafetera.</p>
          </div>
          
          <div className="plans-mobile-controls">
            <button onClick={goToPreviousPlan} aria-label="Plan anterior" type="button">
              <ChevronLeft size={22} />
            </button>
            <div>
              <span>{PLANS[activePlanIndex].name}</span>
              <small>{activePlanIndex + 1} de {PLANS.length}</small>
            </div>
            <button onClick={goToNextPlan} aria-label="Plan siguiente" type="button">
              <ChevronRight size={22} />
            </button>
          </div>

          <div
            className="plans-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '2.5rem',
              maxWidth: '1100px',
              margin: '0 auto'
            }}
          >
            {PLANS.map((plan, index) => {
              const offset = getLoopOffset(index, activePlanIndex, PLANS.length);
              return (
              <div
                key={plan.name}
                className={`plan-card ${getCarouselPositionClass(offset)} ${index === activePlanIndex ? 'plan-card-active' : ''}`}
                onClick={() => setActivePlanIndex(index)}
                style={{ 
                '--carousel-offset': offset,
                '--carousel-shift': `${offset * 58}vw`,
                background: '#1e293b', 
                borderRadius: '2rem', 
                padding: '3rem 2.5rem', 
                boxShadow: plan.popular ? '0 25px 50px -12px rgba(16,185,129,0.25)' : '0 10px 15px -3px rgba(0,0,0,0.1)',
                border: '1px solid rgba(255,255,255,0.05)',
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                transition: 'transform 0.3s ease',
                cursor: 'default'
              }}>
                {plan.popular && (
                  <div style={{ position: 'absolute', top: '0', left: '50%', transform: 'translate(-50%, -50%)', background: 'var(--primary)', color: 'white', padding: '0.5rem 1.5rem', borderRadius: '99px', fontSize: '0.85rem', fontWeight: '800', letterSpacing: '1px' }}>
                    MÁS POPULAR
                  </div>
                )}
                
                <div style={{ marginBottom: '2rem' }}>
                  <h3 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#ffffff', marginBottom: '0.5rem' }}>{plan.name}</h3>
                  <p style={{ color: '#94a3b8', fontSize: '0.95rem', lineHeight: '1.5', minHeight: '3rem' }}>{plan.desc}</p>
                </div>

                <div style={{ marginBottom: '2.5rem', display: 'flex', alignItems: 'baseline', gap: '0.25rem' }}>
                  <span style={{ fontSize: '3rem', fontWeight: '800', color: '#ffffff' }}>{plan.price}</span>
                  {plan.period && <span style={{ color: '#94a3b8', fontSize: '1.1rem' }}>{plan.period}</span>}
                </div>

                <div style={{ flex: 1 }}>
                  <p style={{ color: '#ffffff', fontWeight: '600', fontSize: '0.875rem', marginBottom: '1.25rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>¿Qué incluye?</p>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                    {plan.features.map(f => (
                      <li key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '1rem', fontSize: '0.95rem', color: '#cbd5e1' }}>
                        <div style={{ background: 'rgba(16,185,129,0.1)', borderRadius: '50%', padding: '2px', display: 'flex' }}>
                          <Check size={16} color="#10b981" strokeWidth={3} />
                        </div>
                        {f}
                      </li>
                    ))}
                    {plan.not.map(f => (
                      <li key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '1rem', fontSize: '0.95rem', color: 'rgba(148,163,184,0.4)' }}>
                        <div style={{ border: '1px solid rgba(148,163,184,0.2)', borderRadius: '50%', padding: '2px', display: 'flex' }}>
                          <Check size={16} color="transparent" />
                        </div>
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>

                <button 
                  onClick={() => handlePlanClick(plan)}
                  style={{ 
                    width: '100%', 
                    padding: '1.25rem', 
                    borderRadius: '1rem',
                    background: plan.popular ? 'var(--primary)' : 'transparent',
                    color: plan.popular ? 'white' : '#ffffff',
                    border: plan.popular ? 'none' : '1px solid rgba(255,255,255,0.2)',
                    fontWeight: '800',
                    fontSize: '1rem',
                    marginTop: '2.5rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  {plan.btn}
                </button>
              </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer style={{ background: '#ffffff', borderTop: '1px solid #e2e8f0', padding: '3rem 1rem', textAlign: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', color: 'var(--primary)', fontWeight: '700', fontSize: '1.25rem', marginBottom: '1rem' }}>
          <img src="/brotify-logo.svg" alt="Brotify Logo" style={{ width: '28px', height: '28px' }} />
          Brotify
        </div>
        <p style={{ color: '#64748b' }}>© {new Date().getFullYear()} Brotify. Transformando el campo con tecnología.</p>
      </footer>

      {installModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 999999
        }}>
          <div style={{
            width: '90%', maxWidth: '450px', background: '#1e293b', border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '1.5rem', padding: '2rem', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
            color: '#cbd5e1', position: 'relative'
          }}>
            <button 
              onClick={() => setInstallModal(false)}
              style={{
                position: 'absolute', top: '1.25rem', right: '1.25rem', background: 'rgba(255,255,255,0.05)',
                border: 'none', color: '#94a3b8', width: '30px', height: '30px', borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
              }}
            >
              <X size={16} />
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)', marginBottom: '1.25rem' }}>
              <Download size={22} style={{ color: 'var(--primary)' }} />
              <h3 style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0, color: 'white' }}>Instalar Brotify</h3>
            </div>
            <p style={{ fontSize: '0.9rem', lineHeight: '1.6', marginBottom: '1.5rem', color: '#cbd5e1' }}>
              Para instalar la aplicación en tu dispositivo:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <span style={{ background: 'rgba(16,185,129,0.15)', color: 'var(--primary)', fontWeight: '700', borderRadius: '50%', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>1</span>
                <p style={{ margin: 0, color: '#cbd5e1' }}><strong>Android Chrome/Edge:</strong> abre el menú de tres puntos y toca <strong>Instalar app</strong> o <strong>Agregar a pantalla principal</strong>.</p>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <span style={{ background: 'rgba(16,185,129,0.15)', color: 'var(--primary)', fontWeight: '700', borderRadius: '50%', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>2</span>
                <p style={{ margin: 0, color: '#cbd5e1' }}><strong>iPhone/iPad Safari:</strong> toca Compartir y selecciona <strong>Agregar a pantalla de inicio</strong>.</p>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <span style={{ background: 'rgba(16,185,129,0.15)', color: 'var(--primary)', fontWeight: '700', borderRadius: '50%', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>3</span>
                <p style={{ margin: 0, color: '#94a3b8' }}><strong>Importante:</strong> en celular la instalación requiere abrir Brotify desde una URL segura HTTPS. Si estás usando una IP local con HTTP, el navegador no mostrará la opción de instalar.</p>
              </div>
            </div>
            <button onClick={() => setInstallModal(false)} className="btn btn-primary" style={{ width: '100%', marginTop: '2rem', padding: '0.75rem' }}>
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
