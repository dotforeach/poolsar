'use client';
// =============================================================================
// poolsar web-empresa — Soporte B2B v0.3.0
// =============================================================================
export default function SoportePage() {
    const CONTACTOS = [
        { icon: '💬', titulo: 'WhatsApp Empresas', desc: 'Soporte directo para administradores de RRHH y operaciones.', accion: 'Abrir WhatsApp', href: 'https://wa.me/50700000000?text=Hola,%20soy%20administrador%20de%20mi%20empresa%20en%20poolsar' },
        { icon: '✉️', titulo: 'Email de soporte', desc: 'Consultas de facturación, contratos, rutas y cuentas.', accion: 'Enviar email', href: 'mailto:empresas@poolsar.pa' },
        { icon: '📞', titulo: 'Llamada directa', desc: 'Disponible de lunes a viernes, 8am a 6pm (hora Panamá).', accion: 'Llamar ahora', href: 'tel:+50700000000' },
    ];

    const FAQ = [
        { q: '¿Cómo agrego un empleado a mi empresa?', a: 'Ve a la sección Empleados y usa el botón "Agregar empleado". Solo necesitas el email del empleado registrado en poolsar.' },
        { q: '¿Cómo creo una ruta fija para mi personal?', a: 'En la sección Rutas puedes crear una ruta nueva con horario, días de operación y paradas. Luego asignas un conductor verificado.' },
        { q: '¿Cómo recibo mi factura mensual?', a: 'Las facturas se generan automáticamente al inicio de cada mes y se envían al email de facturación registrado. También puedes verlas en la sección Facturas.' },
        { q: '¿Cómo confirmo el pago de una factura?', a: 'Realiza la transferencia ACH al número de cuenta de poolsar e indica el número de factura como referencia. Nuestro equipo lo confirmará en 24 horas hábiles.' },
        { q: '¿Puedo cambiar el conductor asignado a una ruta?', a: 'Sí. Contacta a soporte con el nombre de la ruta y el nuevo conductor. El cambio se aplica desde el siguiente día hábil.' },
        { q: '¿Tienen SLA garantizado?', a: 'Sí. Todos los contratos incluyen SLA de respuesta en 4 horas hábiles para incidentes que afecten rutas activas, y 24 horas para consultas generales.' },
        { q: '¿Qué pasa si un conductor no se presenta?', a: 'Recibirás una notificación automática. poolsar asigna un conductor de reemplazo disponible o te contacta para coordinar una solución.' },
        { q: '¿Puedo solicitar rutas adicionales fuera del contrato?', a: 'Sí. Contáctanos por WhatsApp o email y coordinamos la incorporación de rutas adicionales con ajuste proporcional en la factura.' },
    ];

    return (
        <div style={{ padding: '32px', maxWidth: '1100px' }}>
            <div style={{ marginBottom: '28px' }}>
                <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#111', margin: '0 0 4px', letterSpacing: '-0.3px' }}>Soporte empresarial</h1>
                <p style={{ fontSize: '13px', color: '#9CA3AF', margin: 0 }}>Lunes a viernes · 8am a 6pm · Hora Panamá</p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', marginBottom: '28px' }}>
                {CONTACTOS.map(c => (
                    <div key={c.titulo} style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '22px' }}>
                        <div style={{ fontSize: '28px', marginBottom: '10px' }}>{c.icon}</div>
                        <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#111', marginBottom: '6px' }}>{c.titulo}</h3>
                        <p style={{ fontSize: '13px', color: '#6B7280', lineHeight: 1.6, marginBottom: '16px' }}>{c.desc}</p>
                        <a href={c.href} target="_blank" rel="noopener noreferrer"
                            style={{ display: 'block', textAlign: 'center', background: '#111', color: '#fff', borderRadius: '8px', padding: '9px', fontSize: '13px', fontWeight: 600, textDecoration: 'none' }}>
                            {c.accion}
                        </a>
                    </div>
                ))}
            </div>

            <h2 style={{ fontSize: '16px', fontWeight: 600, color: '#111', margin: '0 0 14px' }}>Preguntas frecuentes</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '24px' }}>
                {FAQ.map(f => (
                    <div key={f.q} style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '10px', padding: '18px' }}>
                        <h4 style={{ fontSize: '13px', fontWeight: 600, color: '#111', marginBottom: '6px' }}>{f.q}</h4>
                        <p style={{ fontSize: '12px', color: '#6B7280', lineHeight: 1.6, margin: 0 }}>{f.a}</p>
                    </div>
                ))}
            </div>

            <div style={{ background: '#0A0A0A', borderRadius: '12px', padding: '22px', display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
                <span style={{ fontSize: '24px', flexShrink: 0 }}>🛡️</span>
                <div>
                    <p style={{ fontSize: '14px', fontWeight: 600, color: '#fff', margin: '0 0 4px' }}>Compromiso de servicio poolsar</p>
                    <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.45)', lineHeight: 1.6, margin: 0 }}>
                        Respondemos todas las consultas empresariales en menos de 24 horas hábiles.
                        Incidentes que afecten rutas activas tienen prioridad con respuesta en 4 horas.
                        Tu operación no se detiene.
                    </p>
                </div>
            </div>
        </div>
    );
}
