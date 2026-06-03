'use client';
// =============================================================================
// poolsar web-empresa — Empleados v0.3.1
// Lista + modal para agregar empleados
// =============================================================================
import { useEffect, useState } from 'react';
import { fetchApi }            from '@/lib/fetchApi';

interface Empleado { id: string; codigo_empleado?: string; departamento?: string; cargo?: string; turno?: string; activo: boolean; puede_reservar: boolean; users?: { full_name: string; email: string; avatar_url?: string; }; }

function Modal({ onClose, onSave }: { onClose: () => void; onSave: (data: any) => Promise<void> }) {
  const [form, setForm] = useState({ userId: '', codigoEmpleado: '', departamento: '', cargo: '', turno: 'diurno', puedeReservar: true });
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [emailBusqueda, setEmail] = useState('');
  const [usuarioEncontrado, setUsuario] = useState<any>(null);
  const [buscando, setBuscando] = useState(false);

  const buscarUsuario = async () => {
    if (!emailBusqueda) return;
    setBuscando(true);
    setError('');
    try {
      const data = await fetchApi<any>(`/users/buscar?email=${encodeURIComponent(emailBusqueda)}`);
      if (data && data.id) {
        setUsuario(data);
        setForm(f => ({ ...f, userId: data.id }));
      } else {
        setError('No se encontró un usuario con ese email. Debe estar registrado en poolsar.');
      }
    } catch {
      setError('No se encontró un usuario con ese email.');
    } finally {
      setBuscando(false);
    }
  };

  const handleSubmit = async () => {
    if (!form.userId) { setError('Busca y selecciona un usuario primero.'); return; }
    setLoading(true);
    setError('');
    try {
      await onSave(form);
      onClose();
    } catch (e: any) {
      setError(e.message || 'Error agregando empleado.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: '#fff', borderRadius: '14px', padding: '28px', width: '440px', maxWidth: '95vw' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <p style={{ fontSize: '16px', fontWeight: 600, color: '#111', margin: 0 }}>Agregar empleado</p>
          <button onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '18px', color: '#9CA3AF' }}>✕</button>
        </div>

        {/* Buscar usuario */}
        <div style={{ marginBottom: '16px' }}>
          <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '6px' }}>Email del empleado en poolsar</label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="email" value={emailBusqueda}
              onChange={e => { setEmail(e.target.value); setUsuario(null); setForm(f => ({ ...f, userId: '' })); }}
              onKeyDown={e => e.key === 'Enter' && buscarUsuario()}
              placeholder="empleado@empresa.com"
              style={{ flex: 1, padding: '9px 12px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none' }}
            />
            <button onClick={buscarUsuario} disabled={buscando}
              style={{ padding: '9px 14px', background: '#111', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', whiteSpace: 'nowrap' }}>
              {buscando ? '...' : 'Buscar'}
            </button>
          </div>
        </div>

        {/* Usuario encontrado */}
        {usuarioEncontrado && (
          <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '8px', padding: '10px 14px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#111', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700 }}>
              {usuarioEncontrado.full_name?.charAt(0) ?? '?'}
            </div>
            <div>
              <p style={{ fontSize: '13px', fontWeight: 600, color: '#065F46', margin: 0 }}>{usuarioEncontrado.full_name}</p>
              <p style={{ fontSize: '11px', color: '#059669', margin: 0 }}>{usuarioEncontrado.email}</p>
            </div>
          </div>
        )}

        {/* Datos del empleado */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '16px' }}>
          {[
            { label: 'Código empleado', key: 'codigoEmpleado', placeholder: 'EMP-006' },
            { label: 'Departamento',    key: 'departamento',   placeholder: 'Operaciones' },
            { label: 'Cargo',           key: 'cargo',          placeholder: 'Agente' },
          ].map(f => (
            <div key={f.key}>
              <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '4px' }}>{f.label}</label>
              <input
                value={(form as any)[f.key]}
                onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                placeholder={f.placeholder}
                style={{ width: '100%', padding: '8px 10px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }}
              />
            </div>
          ))}
          <div>
            <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '4px' }}>Turno</label>
            <select value={form.turno} onChange={e => setForm(p => ({ ...p, turno: e.target.value }))}
              style={{ width: '100%', padding: '8px 10px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none' }}>
              <option value="diurno">Diurno</option>
              <option value="nocturno">Nocturno</option>
              <option value="mixto">Mixto</option>
              <option value="rotativo">Rotativo</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
          <input type="checkbox" id="puede_reservar" checked={form.puedeReservar}
            onChange={e => setForm(p => ({ ...p, puedeReservar: e.target.checked }))} />
          <label htmlFor="puede_reservar" style={{ fontSize: '13px', color: '#374151' }}>Puede reservar rutas</label>
        </div>

        {error && <p style={{ fontSize: '12px', color: '#EF4444', marginBottom: '12px' }}>{error}</p>}

        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '9px 16px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#fff', fontSize: '13px', cursor: 'pointer', color: '#374151' }}>
            Cancelar
          </button>
          <button onClick={handleSubmit} disabled={loading || !form.userId}
            style={{ padding: '9px 16px', background: '#111', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', opacity: loading || !form.userId ? 0.5 : 1 }}>
            {loading ? 'Agregando...' : 'Agregar empleado'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function EmpleadosPage() {
  const [empresa, setEmpresa]     = useState<any>(null);
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [loading, setLoading]     = useState(true);
  const [busqueda, setBusqueda]   = useState('');
  const [showModal, setModal]     = useState(false);

  const cargar = async () => {
    try {
      const emp = await fetchApi<any>('/empresas/mi-empresa');
      setEmpresa(emp);
      const e = await fetchApi<Empleado[]>(`/empresas/${emp.id}/empleados`);
      setEmpleados(e ?? []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { cargar(); }, []);

  const handleAgregar = async (data: any) => {
    await fetchApi(`/empresas/${empresa.id}/empleados`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    await cargar();
  };

  const handleRemover = async (empleadoId: string, nombre: string) => {
    if (!confirm(`¿Remover a ${nombre} de la empresa?`)) return;
    await fetchApi(`/empresas/${empresa.id}/empleados/${empleadoId}`, { method: 'DELETE' });
    await cargar();
  };

  const filtrados = empleados.filter(e => {
    const u = e.users ?? { full_name: '', email: '' };
    const q = busqueda.toLowerCase();
    return !q || u.full_name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q) || e.departamento?.toLowerCase().includes(q);
  });

  if (loading) return <div style={{ padding: '32px', color: '#9CA3AF', fontSize: '14px' }}>Cargando...</div>;

  return (
    <div style={{ padding: '32px', maxWidth: '1100px' }}>
      {showModal && <Modal onClose={() => setModal(false)} onSave={handleAgregar} />}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#111', margin: '0 0 4px', letterSpacing: '-0.3px' }}>Empleados</h1>
          <p style={{ fontSize: '13px', color: '#9CA3AF', margin: 0 }}>{empleados.length} empleados registrados</p>
        </div>
        <button onClick={() => setModal(true)}
          style={{ padding: '9px 18px', background: '#111', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
          + Agregar empleado
        </button>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <input type="text" placeholder="Buscar por nombre, email o departamento..."
          value={busqueda} onChange={e => setBusqueda(e.target.value)}
          style={{ width: '320px', padding: '9px 14px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', color: '#111', outline: 'none' }}
        />
      </div>

      <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: '#F9FAFB' }}>
              {['Empleado', 'Email', 'Departamento', 'Turno', 'Puede reservar', 'Estado', ''].map(h => (
                <th key={h} style={{ textAlign: 'left', padding: '12px 20px', fontSize: '11px', fontWeight: 600, color: '#6B7280', borderBottom: '1px solid #E5E7EB', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 ? (
              <tr><td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: '#D1D5DB', fontSize: '14px' }}>
                {busqueda ? 'Sin resultados' : 'Sin empleados aún — agrega el primero'}
              </td></tr>
            ) : filtrados.map(emp => {
              const u = emp.users ?? { full_name: '—', email: '—' };
              return (
                <tr key={emp.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                  <td style={{ padding: '14px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: '#111', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700, flexShrink: 0 }}>
                        {u.full_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p style={{ fontWeight: 600, color: '#111', margin: 0 }}>{u.full_name}</p>
                        {emp.codigo_empleado && <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>{emp.codigo_empleado}</p>}
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '14px 20px', color: '#6B7280' }}>{u.email}</td>
                  <td style={{ padding: '14px 20px', color: '#374151' }}>{emp.departamento ?? '—'}</td>
                  <td style={{ padding: '14px 20px' }}>
                    {emp.turno ? <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '100px', background: '#EFF6FF', color: '#1D4ED8' }}>{emp.turno}</span> : <span style={{ color: '#D1D5DB' }}>—</span>}
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '100px', background: emp.puede_reservar ? '#D1FAE5' : '#FEE2E2', color: emp.puede_reservar ? '#065F46' : '#991B1B' }}>
                      {emp.puede_reservar ? 'Sí' : 'No'}
                    </span>
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '100px', background: emp.activo ? '#D1FAE5' : '#F3F4F6', color: emp.activo ? '#065F46' : '#6B7280' }}>
                      {emp.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    {emp.activo && (
                      <button onClick={() => handleRemover(emp.id, u.full_name)}
                        style={{ fontSize: '11px', color: '#EF4444', background: 'none', border: 'none', cursor: 'pointer', padding: '2px 0' }}>
                        Remover
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
