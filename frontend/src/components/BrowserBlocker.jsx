import React, { useState } from 'react';
import { Download, Monitor, Smartphone, Cpu, ShieldCheck } from 'lucide-react';

export default function BrowserBlocker() {
  const [showInstructions, setShowInstructions] = useState(false);

  const handleOpenApp = () => {
    window.location.href = 'web+brotify://login';
    setTimeout(() => {
      if (document.hasFocus()) {
        setShowInstructions(true);
      }
    }, 1500);
  };

  const handleBypass = () => {
    localStorage.setItem('forceApp', 'true');
    window.location.reload();
  };

  return (
    <div className="login-wrapper" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', minHeight: '100vh' }}>
      <div className="login-topo-bg"></div>
      
      <div className="login-glass-card" style={{ 
        background: 'rgba(15, 23, 42, 0.75)', 
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '1.5rem',
        padding: '2.5rem',
        width: '100%',
        maxWidth: '480px',
        textAlign: 'center',
        position: 'relative',
        zIndex: 10,
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        backdropFilter: 'blur(16px)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.5rem' }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            background: 'rgba(16, 185, 129, 0.1)',
            color: 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 20px rgba(16, 185, 129, 0.2)'
          }}>
            <Cpu size={32} />
          </div>
        </div>
        
        <h2 style={{ color: 'white', fontSize: '1.75rem', fontWeight: '800', marginBottom: '1rem', lineHeight: '1.2' }}>
          Aplicación Exclusiva de Brotify
        </h2>
        
        <p style={{ color: '#cbd5e1', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '2rem' }}>
          Para acceder al panel de control, gestionar tus trabajadores y monitorear tus sensores IoT, debes abrir Brotify desde su aplicación oficial instalada.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
          <button 
            onClick={handleOpenApp} 
            className="btn btn-primary" 
            style={{ 
              padding: '1rem', 
              fontSize: '1rem', 
              borderRadius: '12px', 
              fontWeight: '700',
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem'
            }}
          >
            <ShieldCheck size={20} />
            Abrir Brotify
          </button>
          
          <button 
            onClick={() => setShowInstructions(!showInstructions)} 
            className="btn btn-secondary" 
            style={{ 
              padding: '1rem', 
              fontSize: '1rem', 
              borderRadius: '12px', 
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.15)',
              color: 'white',
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem'
            }}
          >
            <Download size={20} />
            {showInstructions ? 'Ocultar Instrucciones' : '¿Cómo instalar la App?'}
          </button>
        </div>

        {showInstructions && (
          <div style={{ 
            background: 'rgba(255, 255, 255, 0.02)', 
            border: '1px solid rgba(255, 255, 255, 0.05)', 
            borderRadius: '1rem', 
            padding: '1.25rem', 
            textAlign: 'left',
            marginBottom: '1.5rem'
          }}>
            <h4 style={{ color: 'white', margin: '0 0 0.75rem 0', fontSize: '0.9rem', fontWeight: '700' }}>Instrucciones de Instalación</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.8rem', color: '#cbd5e1' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Monitor size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                <p style={{ margin: 0 }}><strong>Computador (Chrome/Edge):</strong> Haz clic en el ícono de instalación <Download size={12} style={{ display: 'inline', margin: '0 2px' }} /> ubicado en la barra de direcciones del navegador.</p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Smartphone size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                <p style={{ margin: 0 }}><strong>Móvil (Android/iOS):</strong> Abre el menú del navegador y selecciona <strong>"Instalar aplicación"</strong> o <strong>"Agregar a pantalla de inicio"</strong>.</p>
              </div>
            </div>
          </div>
        )}

        <div style={{ marginTop: '2rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1.25rem' }}>
          <button 
            onClick={handleBypass} 
            style={{ 
              background: 'none', 
              border: 'none', 
              color: '#64748b', 
              fontSize: '0.8rem', 
              cursor: 'pointer', 
              textDecoration: 'underline',
              transition: 'color 0.2s'
            }}
            onMouseEnter={(e) => e.target.style.color = '#94a3b8'}
            onMouseLeave={(e) => e.target.style.color = '#64748b'}
          >
            Continuar en el navegador (evaluación académica)
          </button>
        </div>
      </div>
    </div>
  );
}
