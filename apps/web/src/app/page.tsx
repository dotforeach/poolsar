// =============================================================================
// poolsar — Landing Page
// apps/web/src/app/page.tsx
// =============================================================================
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'poolsar — Carpooling seguro en Panamá',
  description: 'Conectamos conductores y pasajeros verificados para compartir rutas diarias en Panamá. Seguro, económico y con integración policial.',
};

export default function LandingPage() {
  return (
    <>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        :root {
          --black: #111827; --white: #ffffff;
          --gray-50: #F9FAFB; --gray-100: #F3F4F6; --gray-200: #E5E7EB;
          --gray-400: #9CA3AF; --gray-600: #4B5563; --gray-900: #111827;
          --red: #DC2626; --red-light: #FEE2E2;
          --green: #059669; --green-light: #D1FAE5;
          --blue: #2563EB; --blue-light: #EFF6FF;
          --amber: #D97706; --amber-light: #FEF3C7;
          --font: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
        }
        html { scroll-behavior: smooth; }
        body { font-family: var(--font); color: var(--gray-900); background: var(--white); line-height: 1.6; }
        nav {
          position: sticky; top: 0; z-index: 100;
          background: rgba(255,255,255,0.95); backdrop-filter: blur(8px);
          border-bottom: 1px solid var(--gray-200);
          padding: 0 5%; display: flex; align-items: center; justify-content: space-between; height: 64px;
        }
        .nav-logo { font-size: 22px; font-weight: 800; color: var(--black); letter-spacing: -0.5px; text-decoration: none; }
        .nav-logo span { color: var(--red); }
        .nav-links { display: flex; gap: 32px; list-style: none; }
        .nav-links a { text-decoration: none; color: var(--gray-600); font-size: 14px; font-weight: 500; transition: color 0.2s; }
        .nav-links a:hover { color: var(--black); }
        .nav-cta { display: flex; gap: 12px; }
        .btn { display: inline-flex; align-items: center; gap: 8px; padding: 10px 20px; border-radius: 10px; font-size: 14px; font-weight: 600; cursor: pointer; text-decoration: none; transition: all 0.2s; border: none; }
        .btn-outline { background: transparent; border: 1.5px solid var(--gray-200); color: var(--gray-900); }
        .btn-outline:hover { border-color: var(--gray-900); }
        .btn-primary { background: var(--black); color: var(--white); }
        .btn-primary:hover { background: var(--gray-600); }
        .btn-red { background: var(--red); color: var(--white); }
        .btn-red:hover { background: #B91C1C; }
        .btn-lg { padding: 14px 28px; font-size: 16px; border-radius: 12px; }
        .hero { background: var(--black); padding: 100px 5% 80px; display: grid; grid-template-columns: 1fr 1fr; gap: 60px; align-items: center; min-height: 85vh; }
        .hero-badge { display: inline-flex; align-items: center; gap: 8px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.15); border-radius: 100px; padding: 6px 14px; margin-bottom: 24px; font-size: 13px; color: rgba(255,255,255,0.7); font-weight: 500; }
        .hero-badge span { width: 6px; height: 6px; border-radius: 50%; background: #22C55E; display: inline-block; }
        .hero h1 { font-size: clamp(36px, 5vw, 60px); font-weight: 800; color: var(--white); line-height: 1.15; letter-spacing: -1px; margin-bottom: 20px; }
        .hero h1 em { font-style: normal; color: #DC2626; }
        .hero p { font-size: 18px; color: rgba(255,255,255,0.6); line-height: 1.7; margin-bottom: 36px; max-width: 480px; }
        .hero-actions { display: flex; gap: 14px; flex-wrap: wrap; }
        .hero-stats { display: flex; gap: 32px; margin-top: 48px; }
        .hero-stat strong { display: block; font-size: 28px; font-weight: 800; color: var(--white); }
        .hero-stat span { font-size: 13px; color: rgba(255,255,255,0.5); }
        .hero-visual { display: flex; flex-direction: column; gap: 16px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; padding: 28px; }
        .phone-mockup { background: rgba(255,255,255,0.08); border-radius: 14px; padding: 16px; border: 1px solid rgba(255,255,255,0.12); }
        .phone-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
        .phone-logo { font-size: 14px; font-weight: 800; color: var(--white); }
        .phone-status { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #22C55E; font-weight: 600; }
        .phone-status-dot { width: 6px; height: 6px; border-radius: 50%; background: #22C55E; }
        .ride-card { background: rgba(255,255,255,0.1); border-radius: 10px; padding: 12px; margin-bottom: 10px; border: 1px solid rgba(255,255,255,0.1); }
        .ride-route { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
        .ride-dot { width: 8px; height: 8px; border-radius: 50%; }
        .ride-dot.green { background: #22C55E; }
        .ride-dot.red { background: #DC2626; }
        .ride-line { flex: 1; height: 1px; background: rgba(255,255,255,0.2); }
        .ride-place { font-size: 12px; color: rgba(255,255,255,0.8); font-weight: 600; }
        .ride-meta { display: flex; justify-content: space-between; font-size: 11px; color: rgba(255,255,255,0.5); }
        .ride-price { color: #22C55E; font-weight: 700; font-size: 13px; }
        .sos-preview { background: rgba(220,38,38,0.15); border: 1px solid rgba(220,38,38,0.3); border-radius: 10px; padding: 12px; display: flex; align-items: center; gap: 10px; }
        .sos-btn-sm { width: 36px; height: 36px; border-radius: 50%; background: #DC2626; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 900; color: white; flex-shrink: 0; }
        .sos-text { font-size: 12px; color: rgba(255,255,255,0.7); }
        .sos-text strong { display: block; color: #FCA5A5; font-size: 13px; margin-bottom: 2px; }
        section { padding: 80px 5%; }
        .section-label { font-size: 13px; font-weight: 700; color: var(--red); letter-spacing: 1px; text-transform: uppercase; margin-bottom: 12px; }
        .section-title { font-size: clamp(28px, 4vw, 42px); font-weight: 800; color: var(--black); letter-spacing: -0.5px; line-height: 1.2; margin-bottom: 16px; }
        .section-subtitle { font-size: 17px; color: var(--gray-600); max-width: 560px; line-height: 1.7; }
        .section-header { text-align: center; margin-bottom: 60px; }
        .section-header .section-subtitle { margin: 0 auto; }
        .divider { width: 48px; height: 4px; background: var(--red); border-radius: 2px; margin-bottom: 20px; }
        .divider.center { margin: 0 auto 20px; }
        .how { background: var(--gray-50); }
        .steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 24px; }
        .step { background: var(--white); border: 1px solid var(--gray-200); border-radius: 16px; padding: 28px; position: relative; }
        .step-num { width: 36px; height: 36px; border-radius: 10px; background: var(--black); color: var(--white); display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800; margin-bottom: 16px; }
        .step h3 { font-size: 16px; font-weight: 700; color: var(--black); margin-bottom: 8px; }
        .step p { font-size: 14px; color: var(--gray-600); line-height: 1.6; }
        .features-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
        .feature-card { background: var(--white); border: 1px solid var(--gray-200); border-radius: 16px; padding: 28px; }
        .feature-icon { width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; margin-bottom: 16px; font-size: 22px; }
        .feature-icon.black { background: var(--black); }
        .feature-icon.red { background: var(--red-light); }
        .feature-icon.green { background: var(--green-light); }
        .feature-icon.blue { background: var(--blue-light); }
        .feature-icon.amber { background: var(--amber-light); }
        .feature-card h3 { font-size: 16px; font-weight: 700; margin-bottom: 8px; color: var(--black); }
        .feature-card p { font-size: 14px; color: var(--gray-600); line-height: 1.6; }
        .roles { background: var(--black); }
        .roles .section-title { color: var(--white); }
        .roles .section-subtitle { color: rgba(255,255,255,0.5); }
        .roles-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
        .role-card { border-radius: 16px; padding: 32px; border: 1px solid rgba(255,255,255,0.1); }
        .role-card.conductor { background: rgba(255,255,255,0.05); }
        .role-card.pasajero { background: rgba(220,38,38,0.1); border-color: rgba(220,38,38,0.2); }
        .role-card h3 { font-size: 22px; font-weight: 800; color: var(--white); margin-bottom: 8px; }
        .role-card p { font-size: 14px; color: rgba(255,255,255,0.5); margin-bottom: 24px; }
        .role-benefits { list-style: none; display: flex; flex-direction: column; gap: 10px; margin-bottom: 28px; }
        .role-benefits li { display: flex; align-items: flex-start; gap: 10px; font-size: 14px; color: rgba(255,255,255,0.7); }
        .role-benefits li::before { content: '✓'; color: #22C55E; font-weight: 700; flex-shrink: 0; margin-top: 1px; }
        .security { background: var(--gray-50); }
        .security-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; align-items: center; }
        .security-list { display: flex; flex-direction: column; gap: 20px; }
        .security-item { display: flex; gap: 16px; align-items: flex-start; }
        .security-item-icon { width: 44px; height: 44px; border-radius: 12px; background: var(--black); display: flex; align-items: center; justify-content: center; font-size: 20px; flex-shrink: 0; }
        .security-item h4 { font-size: 15px; font-weight: 700; color: var(--black); margin-bottom: 4px; }
        .security-item p { font-size: 13px; color: var(--gray-600); line-height: 1.5; }
        .sos-showcase { background: var(--black); border-radius: 20px; padding: 36px; text-align: center; }
        .sos-big-btn { width: 120px; height: 120px; border-radius: 60px; background: var(--red); display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; font-size: 28px; font-weight: 900; color: white; box-shadow: 0 0 0 16px rgba(220,38,38,0.15), 0 0 0 32px rgba(220,38,38,0.08); }
        .sos-showcase h3 { font-size: 20px; font-weight: 800; color: var(--white); margin-bottom: 8px; }
        .sos-showcase p { font-size: 14px; color: rgba(255,255,255,0.5); line-height: 1.6; }
        .plans-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
        .plan-card { border: 1.5px solid var(--gray-200); border-radius: 16px; padding: 28px; background: var(--white); position: relative; }
        .plan-card.featured { border-color: var(--black); border-width: 2px; }
        .plan-badge { position: absolute; top: -12px; left: 50%; transform: translateX(-50%); background: var(--black); color: var(--white); font-size: 11px; font-weight: 700; padding: 4px 14px; border-radius: 100px; white-space: nowrap; }
        .plan-name { font-size: 14px; font-weight: 700; color: var(--gray-600); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; }
        .plan-price { font-size: 42px; font-weight: 800; color: var(--black); line-height: 1; margin-bottom: 4px; }
        .plan-price span { font-size: 16px; font-weight: 500; color: var(--gray-400); }
        .plan-rides { font-size: 13px; color: var(--gray-600); margin-bottom: 24px; }
        .plan-features { list-style: none; display: flex; flex-direction: column; gap: 10px; margin-bottom: 28px; }
        .plan-features li { font-size: 14px; color: var(--gray-600); display: flex; align-items: center; gap: 8px; }
        .plan-features li::before { content: '✓'; color: var(--green); font-weight: 700; }
        .stats { background: var(--black); padding: 60px 5%; }
        .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
        .stat-card { text-align: center; padding: 28px; border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; }
        .stat-card strong { display: block; font-size: 40px; font-weight: 800; color: var(--white); line-height: 1; margin-bottom: 8px; }
        .stat-card span { font-size: 13px; color: rgba(255,255,255,0.4); }
        .testimonials-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
        .testimonial { background: var(--gray-50); border: 1px solid var(--gray-200); border-radius: 16px; padding: 24px; }
        .testimonial-stars { color: #F59E0B; font-size: 14px; margin-bottom: 12px; }
        .testimonial p { font-size: 14px; color: var(--gray-600); line-height: 1.7; margin-bottom: 16px; font-style: italic; }
        .testimonial-author { display: flex; align-items: center; gap: 10px; }
        .testimonial-avatar { width: 36px; height: 36px; border-radius: 50%; background: var(--black); color: var(--white); display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 700; flex-shrink: 0; }
        .testimonial-name { font-size: 13px; font-weight: 700; color: var(--black); }
        .testimonial-role { font-size: 12px; color: var(--gray-400); }
        .b2b { background: var(--gray-50); }
        .b2b-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; align-items: center; }
        .b2b-plans { display: flex; flex-direction: column; gap: 16px; }
        .b2b-plan { background: var(--white); border: 1px solid var(--gray-200); border-radius: 14px; padding: 20px; display: flex; justify-content: space-between; align-items: center; }
        .b2b-plan h4 { font-size: 16px; font-weight: 700; color: var(--black); margin-bottom: 4px; }
        .b2b-plan p { font-size: 13px; color: var(--gray-400); }
        .b2b-price { font-size: 22px; font-weight: 800; color: var(--black); text-align: right; }
        .b2b-price small { display: block; font-size: 11px; font-weight: 500; color: var(--gray-400); }
        .legal { background: var(--white); }
        .legal-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
        .legal-card { border: 1px solid var(--gray-200); border-radius: 14px; padding: 24px; }
        .legal-card h3 { font-size: 16px; font-weight: 700; color: var(--black); margin-bottom: 12px; }
        .legal-card ul { list-style: none; display: flex; flex-direction: column; gap: 8px; }
        .legal-card ul li { font-size: 13px; color: var(--gray-600); line-height: 1.5; padding-left: 14px; position: relative; }
        .legal-card ul li::before { content: '·'; position: absolute; left: 0; color: var(--gray-400); }
        .faq { background: var(--gray-50); }
        .faq-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .faq-item { background: var(--white); border: 1px solid var(--gray-200); border-radius: 14px; padding: 20px; }
        .faq-item h4 { font-size: 15px; font-weight: 700; color: var(--black); margin-bottom: 8px; }
        .faq-item p { font-size: 14px; color: var(--gray-600); line-height: 1.6; }
        .cta-final { background: var(--black); text-align: center; padding: 100px 5%; }
        .cta-final h2 { font-size: clamp(32px, 5vw, 52px); font-weight: 800; color: var(--white); letter-spacing: -1px; margin-bottom: 16px; }
        .cta-final p { font-size: 18px; color: rgba(255,255,255,0.5); margin-bottom: 40px; }
        .cta-actions { display: flex; gap: 16px; justify-content: center; flex-wrap: wrap; }
        footer { background: #0A0A0A; padding: 60px 5% 32px; }
        .footer-grid { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 40px; margin-bottom: 48px; }
        .footer-brand p { font-size: 14px; color: rgba(255,255,255,0.4); line-height: 1.7; margin-top: 12px; max-width: 280px; }
        .footer-col h4 { font-size: 13px; font-weight: 700; color: rgba(255,255,255,0.5); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 16px; }
        .footer-col ul { list-style: none; display: flex; flex-direction: column; gap: 10px; }
        .footer-col ul li a { font-size: 14px; color: rgba(255,255,255,0.4); text-decoration: none; }
        .footer-bottom { border-top: 1px solid rgba(255,255,255,0.08); padding-top: 24px; display: flex; justify-content: space-between; align-items: center; }
        .footer-bottom p { font-size: 13px; color: rgba(255,255,255,0.3); }
        .footer-badges { display: flex; gap: 12px; }
        .footer-badge { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 6px 12px; font-size: 12px; color: rgba(255,255,255,0.4); }
        .tag { display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 100px; font-size: 12px; font-weight: 600; }
        .tag.green { background: var(--green-light); color: #065F46; }
        .tag.red { background: var(--red-light); color: #991B1B; }
        .tag.blue { background: var(--blue-light); color: #1E40AF; }
        @media (max-width: 768px) {
          .hero { grid-template-columns: 1fr; padding: 60px 5%; }
          .hero-visual { display: none; }
          .roles-grid, .security-grid, .b2b-grid { grid-template-columns: 1fr; }
          .plans-grid, .stats-grid { grid-template-columns: 1fr 1fr; }
          .testimonials-grid, .legal-grid, .faq-grid { grid-template-columns: 1fr; }
          .footer-grid { grid-template-columns: 1fr 1fr; }
          nav .nav-links { display: none; }
        }
      `}</style>

      {/* NAV */}
      <nav>
        <a href="#" className="nav-logo">pool<span>sar</span></a>
        <ul className="nav-links">
          <li><a href="#como-funciona">Cómo funciona</a></li>
          <li><a href="#seguridad">Seguridad</a></li>
          <li><a href="#planes">Planes</a></li>
          <li><a href="#empresas">Empresas</a></li>
          <li><a href="#legal">Legal</a></li>
        </ul>
        <div className="nav-cta">
          <a href="#" className="btn btn-outline">Iniciar sesión</a>
          <a href="#" className="btn btn-primary">Descargar app</a>
        </div>
      </nav>

      {/* HERO */}
      <section className="hero">
        <div>
          <div className="hero-badge"><span></span>Disponible en Ciudad de Panamá</div>
          <h1>El carpooling <em>seguro</em> que Panamá necesitaba</h1>
          <p>Conectamos conductores y pasajeros verificados para compartir rutas diarias. Ahorra dinero, reduce el tráfico y viaja con personas de confianza.</p>
          <div className="hero-actions">
            <a href="#" className="btn btn-red btn-lg">Soy conductor</a>
            <a href="#" className="btn btn-outline btn-lg" style={{color:'white', borderColor:'rgba(255,255,255,0.2)'}}>Soy pasajero</a>
          </div>
          <div className="hero-stats">
            <div className="hero-stat"><strong>100%</strong><span>Conductores verificados</span></div>
            <div className="hero-stat"><strong>SOS</strong><span>Botón de pánico 24/7</span></div>
            <div className="hero-stat"><strong>$0</strong><span>Comisión al pasajero</span></div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="phone-mockup">
            <div className="phone-header">
              <span className="phone-logo">poolsar</span>
              <span className="phone-status"><span className="phone-status-dot"></span>En línea</span>
            </div>
            <div className="ride-card">
              <div className="ride-route">
                <span className="ride-dot green"></span>
                <span className="ride-place">Albrook Mall</span>
                <div className="ride-line"></div>
                <span className="ride-place">Miraflores</span>
                <span className="ride-dot red"></span>
              </div>
              <div className="ride-meta"><span>Mañana · 7:30 AM</span><span className="ride-price">$2.50</span></div>
            </div>
            <div className="ride-card">
              <div className="ride-route">
                <span className="ride-dot green"></span>
                <span className="ride-place">Tocumen</span>
                <div className="ride-line"></div>
                <span className="ride-place">Bella Vista</span>
                <span className="ride-dot red"></span>
              </div>
              <div className="ride-meta"><span>Hoy · 6:00 PM</span><span className="ride-price">$3.00</span></div>
            </div>
          </div>
          <div className="sos-preview">
            <div className="sos-btn-sm">SOS</div>
            <div className="sos-text">
              <strong>Botón de pánico activo</strong>
              Policía notificada · GPS compartiendo en tiempo real
            </div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <div className="stats">
        <div className="stats-grid">
          <div className="stat-card"><strong>+500</strong><span>Usuarios en beta</span></div>
          <div className="stat-card"><strong>3</strong><span>Planes disponibles</span></div>
          <div className="stat-card"><strong>24/7</strong><span>Monitoreo policial SOS</span></div>
          <div className="stat-card"><strong>0%</strong><span>Comisión para pasajeros</span></div>
        </div>
      </div>

      {/* COMO FUNCIONA */}
      <section className="how" id="como-funciona">
        <div className="section-header">
          <div className="section-label">Proceso simple</div>
          <div className="divider center"></div>
          <h2 className="section-title">¿Cómo funciona poolsar?</h2>
          <p className="section-subtitle">Desde la verificación hasta el viaje, todo está diseñado para ser seguro y sencillo.</p>
        </div>
        <div className="steps">
          {[
            { n: '1', title: 'Crea tu cuenta', desc: 'Regístrate con tu email. El proceso toma menos de 2 minutos desde la app.' },
            { n: '2', title: 'Verifica tu identidad', desc: 'Sube tu cédula, licencia o pasaporte. Nuestro equipo revisa en 24 horas.' },
            { n: '3', title: 'Publica o busca rides', desc: 'Conductores publican su ruta y horario. Pasajeros buscan y reservan.' },
            { n: '4', title: 'Viaja seguro', desc: 'GPS activo, botón SOS y calificaciones mutuas en cada viaje.' },
          ].map(s => (
            <div key={s.n} className="step">
              <div className="step-num">{s.n}</div>
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section>
        <div className="section-header">
          <div className="section-label">Funcionalidades</div>
          <div className="divider center"></div>
          <h2 className="section-title">Todo lo que necesitas para un viaje perfecto</h2>
          <p className="section-subtitle">Diseñado desde cero para el contexto panameño.</p>
        </div>
        <div className="features-grid">
          {[
            { icon: '🗺️', cls: 'black', title: 'Mapa en tiempo real', desc: 'Visualiza rutas, puntos de encuentro y la ubicación del conductor durante el viaje.' },
            { icon: '🆘', cls: 'red',   title: 'Botón SOS de pánico', desc: 'Mantén presionado 3 segundos para activar. Notifica inmediatamente a la Policía Nacional.' },
            { icon: '✅', cls: 'green', title: 'Verificación KYC completa', desc: 'Todos los conductores pasan por verificación de identidad con foto de cédula y selfie.' },
            { icon: '📊', cls: 'blue',  title: 'Score de manejo', desc: 'Telemetría inteligente que analiza frenadas, aceleraciones y velocidad.' },
            { icon: '💳', cls: 'amber', title: 'Pago con Yappy', desc: 'Integración nativa con Yappy, el método de pago más popular en Panamá.' },
            { icon: '⭐', cls: 'black', title: 'Calificaciones mutuas', desc: 'Conductores y pasajeros se califican después de cada viaje.' },
            { icon: '👨‍👩‍👧', cls: 'green', title: 'Contactos de emergencia', desc: 'Agrega hasta 3 contactos que reciben SMS automático con tu ubicación al activar el SOS.' },
            { icon: '🏢', cls: 'blue',  title: 'Carpooling empresarial', desc: 'Planes B2B para empresas, cooperativas y universidades.' },
            { icon: '🔔', cls: 'amber', title: 'Notificaciones push', desc: 'Recibe alertas de nuevos rides, confirmaciones y actualizaciones de verificación.' },
          ].map(f => (
            <div key={f.title} className="feature-card">
              <div className={`feature-icon ${f.cls}`}>{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ROLES */}
      <section className="roles">
        <div className="section-header">
          <div className="section-label" style={{color:'#DC2626'}}>Para conductores y pasajeros</div>
          <div className="divider center"></div>
          <h2 className="section-title">Elige tu rol en poolsar</h2>
          <p className="section-subtitle">Tanto si tienes carro como si buscas ride, poolsar tiene algo para ti.</p>
        </div>
        <div className="roles-grid">
          <div className="role-card conductor">
            <h3>🚗 Soy conductor</h3>
            <p>Monetiza tu viaje diario y ayuda a otros a llegar a tiempo</p>
            <ul className="role-benefits">
              <li>Recupera el costo de gasolina de tu ruta diaria</li>
              <li>Tú decides la hora, ruta y precio del ride</li>
              <li>Score de manejo que valida tu estilo de conducción</li>
              <li>Vehículo verificado y asegurado antes de publicar</li>
              <li>Dashboard de ganancias y estadísticas mensuales</li>
              <li>Afiliación a organizaciones y cooperativas</li>
            </ul>
            <a href="#planes" className="btn btn-primary">Ver planes de conductor</a>
          </div>
          <div className="role-card pasajero">
            <h3>🙋 Soy pasajero</h3>
            <p>Llega a tu destino cómodo, seguro y sin pagar una fortuna</p>
            <ul className="role-benefits">
              <li>Tarifas hasta 70% más baratas que un taxi</li>
              <li>Conductores 100% verificados con identidad confirmada</li>
              <li>GPS activo durante todo el viaje</li>
              <li>Botón SOS disponible en todo momento</li>
              <li>Historial completo de tus viajes</li>
              <li>Sin comisiones adicionales, pagas solo el ride</li>
            </ul>
            <a href="#" className="btn btn-red">Descargar app gratis</a>
          </div>
        </div>
      </section>

      {/* SEGURIDAD */}
      <section className="security" id="seguridad">
        <div className="section-header">
          <div className="section-label">Seguridad primero</div>
          <div className="divider center"></div>
          <h2 className="section-title">Tu seguridad es nuestra prioridad</h2>
          <p className="section-subtitle">poolsar fue diseñado con seguridad como base, no como función adicional.</p>
        </div>
        <div className="security-grid">
          <div className="security-list">
            {[
              { icon: '🪪', title: 'Verificación de identidad KYC', desc: 'Todos los conductores envían cédula, licencia y selfie. Un equipo humano verifica cada documento en 24 horas.' },
              { icon: '📍', title: 'GPS compartido en tiempo real', desc: 'Durante cada viaje, la ubicación del conductor es visible. Los contactos de emergencia pueden ser notificados.' },
              { icon: '🚔', title: 'Integración con Policía Nacional', desc: 'El dashboard de policía recibe alertas SOS en tiempo real con nombre, placa y coordenadas exactas.' },
              { icon: '📊', title: 'Telemetría de manejo', desc: 'Score de conducción basado en frenadas, aceleraciones y excesos de velocidad.' },
              { icon: '🔒', title: 'Datos cifrados y privados', desc: 'Toda la información personal se almacena cifrada. Las fotos de documentos solo son accesibles por verificadores.' },
            ].map(i => (
              <div key={i.title} className="security-item">
                <div className="security-item-icon">{i.icon}</div>
                <div><h4>{i.title}</h4><p>{i.desc}</p></div>
              </div>
            ))}
          </div>
          <div className="sos-showcase">
            <div className="sos-big-btn">SOS</div>
            <h3>Botón de pánico integrado</h3>
            <p>Disponible en todo momento desde la app. Al activarse, notifica automáticamente a la Policía Nacional con ubicación GPS en tiempo real y datos del vehículo.</p>
            <div style={{display:'flex', gap:'10px', justifyContent:'center', marginTop:'20px', flexWrap:'wrap'}}>
              <span className="tag green">✓ Policía notificada</span>
              <span className="tag red">● GPS activo</span>
              <span className="tag blue">📞 Contactos alertados</span>
            </div>
          </div>
        </div>
      </section>

      {/* PLANES */}
      <section id="planes">
        <div className="section-header">
          <div className="section-label">Planes para conductores</div>
          <div className="divider center"></div>
          <h2 className="section-title">Elige el plan que mejor se adapte a ti</h2>
          <p className="section-subtitle">Planes mensuales sin contratos ni sorpresas. Los pasajeros siempre usan poolsar gratis.</p>
        </div>
        <div className="plans-grid">
          <div className="plan-card">
            <div className="plan-name">Free</div>
            <div className="plan-price">$0<span>/mes</span></div>
            <div className="plan-rides">10 rides mensuales incluidos</div>
            <ul className="plan-features">
              <li>Rides adicionales a $0.50 c/u</li><li>Botón SOS incluido</li>
              <li>Verificación de identidad</li><li>Calificaciones y reviews</li>
              <li>Soporte por email</li>
            </ul>
            <a href="#" className="btn btn-outline" style={{width:'100%', justifyContent:'center'}}>Comenzar gratis</a>
          </div>
          <div className="plan-card featured">
            <div className="plan-badge">Más popular</div>
            <div className="plan-name">Básico</div>
            <div className="plan-price">$30<span>/mes</span></div>
            <div className="plan-rides">60 rides mensuales incluidos</div>
            <ul className="plan-features">
              <li>Rides adicionales a $0.40 c/u</li><li>Dashboard de ganancias</li>
              <li>Score de telemetría</li><li>Soporte prioritario</li>
              <li>Badge de conductor verificado</li>
            </ul>
            <a href="#" className="btn btn-primary" style={{width:'100%', justifyContent:'center'}}>Elegir Básico</a>
          </div>
          <div className="plan-card">
            <div className="plan-name">Pro</div>
            <div className="plan-price">$60<span>/mes</span></div>
            <div className="plan-rides">150 rides mensuales incluidos</div>
            <ul className="plan-features">
              <li>Rides adicionales a $0.30 c/u</li><li>Prioridad en búsquedas</li>
              <li>Reportes avanzados</li><li>Afiliación a organizaciones B2B</li>
              <li>Soporte 24/7 por WhatsApp</li>
            </ul>
            <a href="#" className="btn btn-primary" style={{width:'100%', justifyContent:'center'}}>Elegir Pro</a>
          </div>
        </div>
        <p style={{textAlign:'center', marginTop:'24px', fontSize:'13px', color:'var(--gray-400)'}}>Los pasajeros usan poolsar completamente gratis. Sin comisiones, sin suscripciones.</p>
      </section>

      {/* B2B */}
      <section className="b2b" id="empresas">
        <div className="section-header">
          <div className="section-label">Para organizaciones</div>
          <div className="divider center"></div>
          <h2 className="section-title">poolsar para empresas y cooperativas</h2>
          <p className="section-subtitle">Solución de movilidad corporativa para empresas, universidades y cooperativas de Panamá.</p>
        </div>
        <div className="b2b-grid">
          <div>
            <h3 style={{fontSize:'22px', fontWeight:800, marginBottom:'16px'}}>Gestión centralizada de conductores</h3>
            <p style={{fontSize:'16px', color:'var(--gray-600)', marginBottom:'24px', lineHeight:1.7}}>Administra todos los conductores de tu organización desde un panel único. Control total sobre quién opera bajo tu nombre.</p>
            <ul style={{listStyle:'none', display:'flex', flexDirection:'column', gap:'12px', marginBottom:'32px'}}>
              {['Panel administrativo web con métricas en tiempo real','Verificación centralizada de todos tus conductores','Reportes de incidentes y telemetría por conductor','Factura mensual unificada por organización','SLA de soporte empresarial garantizado'].map(b => (
                <li key={b} style={{display:'flex', gap:'10px', fontSize:'14px', color:'var(--gray-600)'}}><span style={{color:'var(--green)', fontWeight:700}}>✓</span>{b}</li>
              ))}
            </ul>
            <a href="#" className="btn btn-primary btn-lg">Contactar ventas empresariales</a>
          </div>
          <div className="b2b-plans">
            {[
              { name: 'Plan Equipo', desc: 'Hasta 5 conductores', price: '$60', featured: false },
              { name: 'Plan Empresa', desc: 'Hasta 15 conductores', price: '$120', featured: true },
              { name: 'Plan Enterprise', desc: 'Conductores ilimitados', price: 'Personalizado', featured: false },
            ].map(p => (
              <div key={p.name} className="b2b-plan" style={p.featured ? {borderColor:'var(--black)', borderWidth:'2px'} : {}}>
                <div><h4>{p.name}</h4><p>{p.desc}</p></div>
                <div className="b2b-price">{p.price}<small>/mes</small></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section>
        <div className="section-header">
          <div className="section-label">Comunidad</div>
          <div className="divider center"></div>
          <h2 className="section-title">Lo que dicen nuestros usuarios</h2>
        </div>
        <div className="testimonials-grid">
          {[
            { init: 'KP', name: 'Karla Pineda', role: 'Pasajera · USMA', text: '"Llevo 3 meses usando poolsar para ir a la universidad. Ahorro casi $80 al mes comparado con Uber y siempre llego a tiempo."' },
            { init: 'CM', name: 'Carlos Méndez', role: 'Conductor · Plan Pro', text: '"Como conductor, recupero el costo del combustible cada semana. La verificación me da confianza de que los pasajeros son personas reales."' },
            { init: 'MA', name: 'María Alvarado', role: 'Pasajera · San Francisco', text: '"La integración con la Policía Nacional me da mucha tranquilidad. Uso el carpooling todos los días con confianza."' },
          ].map(t => (
            <div key={t.name} className="testimonial">
              <div className="testimonial-stars">★★★★★</div>
              <p>{t.text}</p>
              <div className="testimonial-author">
                <div className="testimonial-avatar">{t.init}</div>
                <div><div className="testimonial-name">{t.name}</div><div className="testimonial-role">{t.role}</div></div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* LEGAL */}
      <section className="legal" id="legal">
        <div className="section-header">
          <div className="section-label">Transparencia legal</div>
          <div className="divider center"></div>
          <h2 className="section-title">Información legal y privacidad</h2>
          <p className="section-subtitle">poolsar opera con total transparencia y cumplimiento legal en la República de Panamá.</p>
        </div>
        <div className="legal-grid">
          <div className="legal-card">
            <h3>📋 Términos y condiciones</h3>
            <ul>
              {['poolsar es una plataforma de intermediación, no una empresa de transporte','Los conductores son personas independientes que comparten su vehículo','El precio por ride es acordado entre conductor y pasajero','poolsar puede suspender cuentas que violen las normas de la comunidad','Las disputas se resuelven según la ley panameña vigente'].map(i => <li key={i}>{i}</li>)}
            </ul>
          </div>
          <div className="legal-card">
            <h3>🔒 Política de privacidad</h3>
            <ul>
              {['Recopilamos nombre, email, teléfono y documentos de identidad','La ubicación GPS se usa solo durante rides activos y SOS','Los documentos KYC se almacenan cifrados y de forma segura','No vendemos ni compartimos datos personales con terceros','Cumplimos con la Ley 81 de Protección de Datos de Panamá'].map(i => <li key={i}>{i}</li>)}
            </ul>
          </div>
          <div className="legal-card">
            <h3>⚖️ Responsabilidades</h3>
            <ul>
              {['Los conductores son responsables del estado mecánico de su vehículo','SOAT y revisión técnica vigente son requisitos obligatorios','poolsar no es responsable por accidentes durante los rides','Los usuarios son responsables de la veracidad de sus documentos','poolsar puede modificar tarifas con 30 días de aviso previo'].map(i => <li key={i}>{i}</li>)}
            </ul>
          </div>
        </div>
        <div style={{background:'var(--gray-50)', border:'1px solid var(--gray-200)', borderRadius:'14px', padding:'24px', marginTop:'20px', display:'flex', alignItems:'flex-start', gap:'16px'}}>
          <span style={{fontSize:'24px', flexShrink:0}}>⚠️</span>
          <div>
            <h4 style={{fontSize:'15px', fontWeight:700, marginBottom:'6px'}}>Aviso importante</h4>
            <p style={{fontSize:'14px', color:'var(--gray-600)', lineHeight:1.6}}>poolsar es una plataforma de carpooling, no un servicio de taxi ni transporte público. Los conductores comparten sus viajes cotidianos y reciben una compensación por los gastos del trayecto. Esta actividad está regulada bajo la legislación de movilidad compartida de la República de Panamá. RUC en proceso de registro.</p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="faq">
        <div className="section-header">
          <div className="section-label">Preguntas frecuentes</div>
          <div className="divider center"></div>
          <h2 className="section-title">Resolvemos tus dudas</h2>
        </div>
        <div className="faq-grid">
          {[
            { q: '¿Es gratis para pasajeros?', a: 'Sí, completamente gratis. Los pasajeros solo pagan el precio del ride acordado con el conductor. Sin comisiones, sin suscripciones.' },
            { q: '¿Cómo se verifica a los conductores?', a: 'Cada conductor envía cédula, licencia de conducir y una selfie sosteniendo el documento. Un equipo humano verifica en 24 horas.' },
            { q: '¿Qué pasa si activo el SOS por error?', a: 'Puedes cancelar la alerta dentro de los primeros 10 segundos. Si ya fue enviada, deberás confirmar con la Policía que fue una falsa alarma.' },
            { q: '¿Puedo usar poolsar si no tengo carro?', a: 'Absolutamente. Como pasajero puedes buscar rides disponibles en tu zona y reservar con conductores verificados.' },
            { q: '¿Cómo se realizan los pagos?', a: 'Los pagos se realizan a través de Yappy, la billetera digital más usada en Panamá. Próximamente tarjetas de crédito/débito.' },
            { q: '¿Puedo afiliarme como empresa?', a: 'Sí. Ofrecemos planes B2B para empresas, cooperativas y universidades con gestión centralizada y facturación corporativa.' },
            { q: '¿Qué documentos necesita mi vehículo?', a: 'SOAT vigente y revisión técnica aprobada. Ambos deben estar al día para publicar rides.' },
            { q: '¿Está disponible fuera de Ciudad de Panamá?', a: 'Actualmente estamos en fase beta en Ciudad de Panamá. La expansión al interior está planeada para el segundo semestre de 2026.' },
          ].map(f => (
            <div key={f.q} className="faq-item"><h4>{f.q}</h4><p>{f.a}</p></div>
          ))}
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="cta-final">
        <h2>Únete a la movilidad inteligente de Panamá</h2>
        <p>Descarga poolsar y empieza a compartir rutas con personas verificadas hoy.</p>
        <div className="cta-actions">
          <a href="#" className="btn btn-red btn-lg">Soy conductor — descargar</a>
          <a href="#" className="btn btn-outline btn-lg" style={{color:'white', borderColor:'rgba(255,255,255,0.2)'}}>Soy pasajero — descargar</a>
        </div>
        <p style={{marginTop:'24px', fontSize:'13px', color:'rgba(255,255,255,0.3)'}}>Disponible en Android · iOS próximamente</p>
      </section>

      {/* FOOTER */}
      <footer>
        <div className="footer-grid">
          <div className="footer-brand">
            <a href="#" className="nav-logo" style={{fontSize:'24px'}}>pool<span>sar</span></a>
            <p>Plataforma de carpooling verificado para Panamá. Conectamos conductores y pasajeros de forma segura, económica y sostenible.</p>
          </div>
          <div className="footer-col">
            <h4>Producto</h4>
            <ul>
              <li><a href="#como-funciona">Cómo funciona</a></li>
              <li><a href="#seguridad">Seguridad</a></li>
              <li><a href="#planes">Planes</a></li>
              <li><a href="#empresas">Empresas B2B</a></li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Legal</h4>
            <ul>
              <li><a href="#legal">Términos de uso</a></li>
              <li><a href="#legal">Política de privacidad</a></li>
              <li><a href="#">Eliminar cuenta</a></li>
              <li><a href="#">Reportar problema</a></li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Contacto</h4>
            <ul>
              <li><a href="mailto:hola@poolsar.dev">hola@poolsar.dev</a></li>
              <li><a href="#">Soporte WhatsApp</a></li>
              <li><a href="#">Ventas empresariales</a></li>
              <li><a href="#">Instagram</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>© 2026 poolsar · República de Panamá · Todos los derechos reservados</p>
          <div className="footer-badges">
            <div className="footer-badge">🇵🇦 Hecho en Panamá</div>
            <div className="footer-badge">🔒 Datos cifrados</div>
            <div className="footer-badge">✓ KYC verificado</div>
          </div>
        </div>
      </footer>
    </>
  );
}