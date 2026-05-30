// apps/web-admin/src/app/acceso-denegado/page.tsx
export default function AccesoDenegado() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F9FAFB' }}>
      <div style={{ textAlign: 'center', padding: '2rem' }}>
        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🚫</div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#111827', margin: '0 0 0.5rem' }}>
          Acceso denegado
        </h1>
        <p style={{ color: '#6B7280', marginBottom: '1.5rem' }}>
          No tienes permisos para acceder al panel de administración.
        </p>
        <a href="/login" style={{ background: '#111827', color: '#fff', padding: '0.75rem 1.5rem', borderRadius: '0.5rem', textDecoration: 'none', fontWeight: 600, fontSize: '0.9rem' }}>
          Volver al login
        </a>
      </div>
    </div>
  );
}
