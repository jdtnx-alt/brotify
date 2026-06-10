import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, CreditCard, Lock, Shield, Loader2, Zap } from 'lucide-react';

export default function MockCheckout() {
  const [searchParams] = useSearchParams();
  const planName = searchParams.get('plan') || 'Cafetal';
  const planPrice = searchParams.get('price') || '49900';
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expDate, setExpDate] = useState('');
  const [cvc, setCvc] = useState('');
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Formato para mostrar el precio en COP (ej: 49.900,00 COP)
  const formatPrice = (priceStr) => {
    if (!priceStr) return '$ 49.900,00';
    const strValue = String(priceStr);
    const parsed = parseInt(strValue.replace(/[^0-9]/g, ''), 10);
    const val = Number.isNaN(parsed) ? 49900 : parsed;
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 2
    }).format(val);
  };

  const handlePay = (e) => {
    e.preventDefault();
    setIsLoading(true);

    // Simula procesamiento del pago durante 1.5 segundos
    setTimeout(() => {
      setIsLoading(false);
      navigate(`/payment-success?plan=${planName}`);
    }, 1500);
  };

  const handleBack = () => {
    window.location.href = '/';
  };

  return (
    <div className="mock-checkout-page" style={{ display: 'flex', minHeight: '100vh', background: '#ffffff', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }}>
      
      {/* Left Side: Summary Panel */}
      <div style={{ 
        flex: 1, 
        background: '#f8f9fa', 
        borderRight: '1px solid #e9ecef', 
        padding: '3rem 4rem', 
        display: 'flex', 
        flexDirection: 'column', 
        justifyContent: 'space-between'
      }}>
        <div>
          <button 
            onClick={handleBack}
            style={{ 
              background: 'none', 
              border: 'none', 
              color: '#495057', 
              cursor: 'pointer', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '0.5rem', 
              fontSize: '0.9rem', 
              fontWeight: '500',
              padding: 0,
              marginBottom: '3rem'
            }}
          >
            <ArrowLeft size={16} /> Volver a Brotify
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2.5rem' }}>
            <div style={{ background: 'var(--primary)', color: 'white', padding: '0.5rem', borderRadius: '0.5rem', display: 'flex' }}>
              <Zap size={24} />
            </div>
            <div>
              <span style={{ fontSize: '0.9rem', color: '#6c757d', display: 'block', fontWeight: '500' }}>Entorno de prueba de Brotify</span>
              <span style={{ fontSize: '1.1rem', fontWeight: '700', color: '#212529' }}>Pasarela Segura Simulada</span>
            </div>
          </div>

          <span style={{ fontSize: '1rem', color: '#6c757d', fontWeight: '500' }}>Plan {planName} - Brotify</span>
          <h1 style={{ fontSize: '3rem', fontWeight: '800', color: '#1a1f36', margin: '0.5rem 0 0 0', letterSpacing: '-1px' }}>
            {formatPrice(planPrice)}
          </h1>
        </div>

        <div style={{ color: '#6c757d', fontSize: '0.85rem', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <Shield size={18} />
          <span>Garantía de simulación local. No se realizarán cargos reales a tu tarjeta.</span>
        </div>
      </div>

      {/* Right Side: Payment Form */}
      <div style={{ flex: 1, padding: '4rem 6rem', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ maxWidth: '440px', width: '100%', margin: '0 auto' }}>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#1a1f36', margin: 0 }}>Pagar con tarjeta</h2>
            <div style={{ background: '#e8f0fe', color: '#1a73e8', padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: '600' }}>
              Modo Simulador
            </div>
          </div>

          <form onSubmit={handlePay} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.875rem', fontWeight: '600', color: '#4f566b' }}>Correo electrónico</label>
              <input 
                type="email" 
                required 
                placeholder="correo@ejemplo.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                style={{ 
                  padding: '0.75rem 1rem', 
                  borderRadius: '0.375rem', 
                  border: '1px solid #d8e2ef', 
                  fontSize: '1rem',
                  outline: 'none',
                  transition: 'border-color 0.2s',
                }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.875rem', fontWeight: '600', color: '#4f566b' }}>Información de la tarjeta</label>
              <div style={{ border: '1px solid #d8e2ef', borderRadius: '0.375rem', overflow: 'hidden' }}>
                
                {/* Card Number Row */}
                <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #d8e2ef', background: '#ffffff', padding: '0.75rem 1rem' }}>
                  <CreditCard size={18} color="#a3acb9" style={{ marginRight: '0.75rem' }} />
                  <input 
                    type="text" 
                    required 
                    placeholder="4242 4242 4242 4242"
                    maxLength="19"
                    value={cardNumber}
                    onChange={e => setCardNumber(e.target.value)}
                    style={{ border: 'none', outline: 'none', fontSize: '1rem', width: '100%' }}
                  />
                </div>

                {/* Exp & CVC Row */}
                <div style={{ display: 'flex', background: '#ffffff' }}>
                  <div style={{ flex: 1, borderRight: '1px solid #d8e2ef', padding: '0.75rem 1rem' }}>
                    <input 
                      type="text" 
                      required 
                      placeholder="MM / AA"
                      maxLength="7"
                      value={expDate}
                      onChange={e => setExpDate(e.target.value)}
                      style={{ border: 'none', outline: 'none', fontSize: '1rem', width: '100%' }}
                    />
                  </div>
                  <div style={{ width: '100px', padding: '0.75rem 1rem' }}>
                    <input 
                      type="text" 
                      required 
                      placeholder="CVC"
                      maxLength="4"
                      value={cvc}
                      onChange={e => setCvc(e.target.value)}
                      style={{ border: 'none', outline: 'none', fontSize: '1rem', width: '100%' }}
                    />
                  </div>
                </div>

              </div>
              <span style={{ fontSize: '0.75rem', color: '#6c757d' }}>Puedes colocar cualquier tarjeta ficticia (ej: 4242 4242...).</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.875rem', fontWeight: '600', color: '#4f566b' }}>Nombre en la tarjeta</label>
              <input 
                type="text" 
                required 
                placeholder="Nombre completo"
                value={name}
                onChange={e => setName(e.target.value)}
                style={{ 
                  padding: '0.75rem 1rem', 
                  borderRadius: '0.375rem', 
                  border: '1px solid #d8e2ef', 
                  fontSize: '1rem',
                  outline: 'none'
                }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.875rem', fontWeight: '600', color: '#4f566b' }}>País o región</label>
              <select 
                disabled 
                style={{ 
                  padding: '0.75rem 1rem', 
                  borderRadius: '0.375rem', 
                  border: '1px solid #d8e2ef', 
                  fontSize: '1rem',
                  background: '#f8f9fa',
                  color: '#495057',
                  cursor: 'not-allowed'
                }}
              >
                <option>Colombia</option>
              </select>
            </div>

            <button 
              type="submit" 
              disabled={isLoading}
              style={{ 
                background: '#00d46a', 
                color: '#ffffff', 
                border: 'none', 
                borderRadius: '0.375rem', 
                padding: '1rem', 
                fontSize: '1rem', 
                fontWeight: '600', 
                cursor: isLoading ? 'not-allowed' : 'pointer',
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                gap: '0.75rem',
                marginTop: '1rem',
                transition: 'background-color 0.2s',
                boxShadow: '0 4px 6px rgba(50, 50, 93, 0.11), 0 1px 3px rgba(0, 0, 0, 0.08)'
              }}
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin" size={20} /> Procesando pago seguro...
                </>
              ) : (
                `Pagar ${formatPrice(planPrice)}`
              )}
            </button>
            
          </form>

          <div style={{ textAlign: 'center', marginTop: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', color: '#a3acb9', fontSize: '0.8rem' }}>
            <Lock size={12} />
            <span>Encriptación simulada SSL de 256 bits</span>
          </div>

        </div>
      </div>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin {
          animation: spin 1s linear infinite;
        }
        .mock-checkout-page input, .mock-checkout-page select {
          color: #1a1f36 !important;
          background-color: #ffffff !important;
        }
        .mock-checkout-page input::placeholder {
          color: #a3acb9 !important;
        }
      `}</style>
    </div>
  );
}
