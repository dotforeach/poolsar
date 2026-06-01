'use client';
// =============================================================================
// poolsar web-empresa — Soporte
// =============================================================================
export default function SoportePage() {
    const CONTACTOS = [
        { icon: '💬', titulo: 'WhatsApp Empresas', desc: 'Soporte directo para administradores de organizaciones.', accion: 'Abrir WhatsApp', href: 'https://wa.me/50700000000?text=Hola,%20soy%20administrador%20de%20mi%20organización%20en%20poolsar' },
        { icon: '✉️', titulo: 'Email de soporte', desc: 'Escríbenos para consultas de facturación, contratos y cuentas.', accion: 'Enviar email', href: 'mailto:empresas@poolsar.dev' },
        { icon: '📞', titulo: 'Llamada directa', desc: 'Disponible de lunes a viernes, 8am a 6pm (hora Panamá).', accion: 'Llamar ahora', href: 'tel:+50700000000' },
    ];

    const FAQ = [
        { q: '¿Cómo agrego un conductor a mi organización?', a: 'Contacta a soporte con el email del conductor. Nuestro equipo lo agrega a tu plan en menos de 24 horas.' },
        { q: '¿Cómo obtengo mi factura mensual?', a: 'Las facturas se envían automáticamente al email del administrador al inicio de cada mes. También puedes solicitarla por email.' },
        { q: '¿Qué pasa si un conductor de mi organización tiene un incidente?', a: 'Recibirás una notificación automática. Puedes ver el detalle en la sección de telemetría y contactar al soporte si necesitas asistencia.' },
        { q: '¿Puedo remover un conductor de mi plan?', a: 'Sí. Contacta a soporte con el nombre del conductor y lo removemos de tu organización en el mismo día.' },
        { q: '¿Cómo hago upgrade de mi plan?', a: 'Ve a la sección de Suscripción y selecciona el plan deseado, o contáctanos directamente para coordinar el cambio.' },
        { q: '¿Tienen SLA garantizado?', a: 'Los planes Empresa y Enterprise incluyen SLA de respuesta en 4 horas hábiles para incidentes críticos.' },
    ];

    return (
        <div style={{ padding: '32px' }}>
            <div style={{ marginBottom: '32px' }}>
                <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#111827', marginBottom: '4px' }}>Soporte empresarial</h1>
                <p style={{ fontSize: '14px', color: '#6B7280' }}>Estamos aquí para ayudarte con tu organización</p>
            </div>

            {/* Canales de contacto */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '32px' }}>
                {CONTACTOS.map(c => (
                    <div key={c.titulo} style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '14px', padding: '24px' }}>
                        <div style={{ fontSize: '32px', marginBottom: '12px' }}>{c.icon}</div>
                        <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#111827', marginBottom: '8px' }}>{c.titulo}</h3>
                        <p style={{ fontSize: '14px', color: '#6B7280', lineHeight: 1.6, marginBottom: '20px' }}>{c.desc}</p>
                        <a href={c.href} target="_blank" rel="noopener noreferrer"
                            style={{ display: 'block', textAlign: 'center', background: '#111827', color: '#fff', borderRadius: '10px', padding: '10px', fontSize: '14px', fontWeight: 600, textDecoration: 'none' }}>
                            {c.accion}
                        </a>
                    </div>
                ))}
            </div>

            {/* FAQ */}
            <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#111827', marginBottom: '16px' }}>Preguntas frecuentes</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                {FAQ.map(f => (
                    <div key={f.q} style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '20px' }}>
                        <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#111827', marginBottom: '8px' }}>{f.q}</h4>
                        <p style={{ fontSize: '14px', color: '#6B7280', lineHeight: 1.6 }}>{f.a}</p>
                    </div>
                ))}
            </div>

            {/* SLA */}
            <div style={{ background: '#111827', borderRadius: '14px', padding: '24px', marginTop: '24px', display: 'flex', gap: '20px', alignItems: 'center' }}>
                <span style={{ fontSize: '32px' }}>🛡️</span>
                <div>
                    <p style={{ fontSize: '16px', fontWeight: 700, color: '#fff', marginBottom: '4px' }}>Compromiso de servicio poolsar</p>
                    <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.5)', lineHeight: 1.6 }}>
                        Nos comprometemos a responder todas las consultas empresariales en menos de 24 horas hábiles.
                        Los planes Empresa y Enterprise tienen soporte prioritario con respuesta en 4 horas para incidentes críticos.
                    </p>
                </div>
            </div>
        </div>
    );
}