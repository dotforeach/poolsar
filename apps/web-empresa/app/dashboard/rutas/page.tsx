'use client';
// =============================================================================
// poolsar web-empresa — Rutas v0.3.1
// Lista + modal para crear rutas + gestión de paradas
// =============================================================================
import { useEffect, useState } from 'react';
import { fetchApi }            from '@/lib/fetchApi';

const DIAS_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function ModalRuta({ onClose, onSave }: { onClose: () => void; onSave: (data: any) => Promise<void> }) {
  const [form, setForm] = useState({
    nombre: '', codigo: '', horaSalida: '21:00',
    diasSemana: [1,2,3,4,5], capacidadMaxima: 8,
    duracionEstimadaMin: 45, descripcion: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const toggleDia = (d: number) => setForm(f => ({
    ...f,
    diasSemana: f.diasSemana.includes(d) ? f.diasSemana.filter(x => x !== d) : [...f.diasSemana, d].sort()
  }));

  const handleSubmit = async () => {
    if (!form.nombre) { setError('El nombre es requerido.'); return; }
    if (form.diasSemana.length === 0) { setError('Selecciona al menos un día.'); return; }
    setLoading(true);
    setError('');
    try {
      await onSave(form);
      onClose();
    } catch (e: any) {
      setError(e.message || 'Error creando ruta.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: '#fff', borderRadius: '14px', padding: '28px', width: '480px', maxWidth: '95vw' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <p style={{ fontSize: '16px', fontWeight: 600, color: '#111', margin: 0 }}>Nueva ruta</p>
          <button onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '18px', color: '#9CA3AF' }}>✕</button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '4px' }}>Nombre de la ruta *</label>
            <input value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
              placeholder="Ej: San Miguelito → Sede Central"
              style={{ width: '100%', padding: '9px 12px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '4px' }}>Código interno</label>
            <input value={form.codigo} onChange={e => setForm(f => ({ ...f, codigo: e.target.value }))}
              placeholder="RT-004"
              style={{ width: '100%', padding: '9px 12px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '4px' }}>Hora de salida *</label>
            <input type="time" value={form.horaSalida} onChange={e => setForm(f => ({ ...f, horaSalida: e.target.value }))}
              style={{ width: '100%', padding: '9px 12px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '4px' }}>Capacidad máx.</label>
            <input type="number" value={form.capacidadMaxima} min={1} max={50}
              onChange={e => setForm(f => ({ ...f, capacidadMaxima: Number(e.target.value) }))}
              style={{ width: '100%', padding: '9px 12px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
          </div>
          <div>
            <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '4px' }}>Duración estimada (min)</label>
            <input type="number" value={form.duracionEstimadaMin} min={5}
              onChange={e => setForm(f => ({ ...f, duracionEstimadaMin: Number(e.target.value) }))}
              style={{ width: '100%', padding: '9px 12px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
          </div>
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '8px' }}>Días de operación *</label>
          <div style={{ display: 'flex', gap: '6px' }}>
            {DIAS_LABELS.map((d, i) => (
              <button key={i} onClick={() => toggleDia(i)}
                style={{
                  width: '36px', height: '36px', borderRadius: '8px', border: '1px solid',
                  borderColor: form.diasSemana.includes(i) ? '#111' : '#E5E7EB',
                  background: form.diasSemana.includes(i) ? '#111' : '#fff',
                  color: form.diasSemana.includes(i) ? '#fff' : '#6B7280',
                  fontSize: '11px', fontWeight: 600, cursor: 'pointer',
                }}>
                {d}
              </button>
            ))}
          </div>
        </div>

        {error && <p style={{ fontSize: '12px', color: '#EF4444', marginBottom: '12px' }}>{error}</p>}

        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '9px 16px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#fff', fontSize: '13px', cursor: 'pointer', color: '#374151' }}>
            Cancelar
          </button>
          <button onClick={handleSubmit} disabled={loading}
            style={{ padding: '9px 16px', background: '#111', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', opacity: loading ? 0.5 : 1 }}>
            {loading ? 'Creando...' : 'Crear ruta'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ModalParada({ rutaId, orden, onClose, onSave }: { rutaId: string; orden: number; onClose: () => void; onSave: (data: any) => Promise<void> }) {
  const [form, setForm] = useState({ orden, nombre: '', direccion: '', lat: '', lng: '', referencia: '', esOrigen: orden === 1, esDestino: false, tiempoDesdeAnteriorMin: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const handleSubmit = async () => {
    if (!form.nombre || !form.direccion || !form.lat || !form.lng) { setError('Nombre, dirección, lat y lng son requeridos.'); return; }
    setLoading(true);
    try {
      await onSave({ ...form, lat: Number(form.lat), lng: Number(form.lng) });
      onClose();
    } catch (e: any) {
      setError(e.message || 'Error agregando parada.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}>
      <div style={{ background: '#fff', borderRadius: '14px', padding: '28px', width: '440px', maxWidth: '95vw' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <p style={{ fontSize: '16px', fontWeight: 600, color: '#111', margin: 0 }}>Parada #{orden}</p>
          <button onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '18px', color: '#9CA3AF' }}>✕</button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
          {[
            { label: 'Nombre *', key: 'nombre', placeholder: 'Metro San Miguelito' },
            { label: 'Dirección *', key: 'direccion', placeholder: 'Estación Metro San Miguelito, Panamá' },
            { label: 'Referencia', key: 'referencia', placeholder: 'Frente a la entrada principal' },
          ].map(f => (
            <div key={f.key}>
              <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '4px' }}>{f.label}</label>
              <input value={(form as any)[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                placeholder={f.placeholder}
                style={{ width: '100%', padding: '8px 10px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
            </div>
          ))}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '4px' }}>Latitud *</label>
              <input value={form.lat} onChange={e => setForm(p => ({ ...p, lat: e.target.value }))}
                placeholder="9.0530"
                style={{ width: '100%', padding: '8px 10px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '4px' }}>Longitud *</label>
              <input value={form.lng} onChange={e => setForm(p => ({ ...p, lng: e.target.value }))}
                placeholder="-79.4742"
                style={{ width: '100%', padding: '8px 10px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '4px' }}>+min anterior</label>
              <input type="number" value={form.tiempoDesdeAnteriorMin} min={0}
                onChange={e => setForm(p => ({ ...p, tiempoDesdeAnteriorMin: Number(e.target.value) }))}
                style={{ width: '100%', padding: '8px 10px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: '16px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#374151', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.esOrigen} onChange={e => setForm(p => ({ ...p, esOrigen: e.target.checked }))} />
              Es origen
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#374151', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.esDestino} onChange={e => setForm(p => ({ ...p, esDestino: e.target.checked }))} />
              Es destino
            </label>
          </div>
        </div>

        {error && <p style={{ fontSize: '12px', color: '#EF4444', marginBottom: '12px' }}>{error}</p>}

        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '9px 16px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#fff', fontSize: '13px', cursor: 'pointer', color: '#374151' }}>Cancelar</button>
          <button onClick={handleSubmit} disabled={loading}
            style={{ padding: '9px 16px', background: '#111', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', opacity: loading ? 0.5 : 1 }}>
            {loading ? 'Guardando...' : 'Agregar parada'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ModalAsignarConductor({ ruta, onClose, onSave }: { ruta: any; onClose: () => void; onSave: (conductorId: string, vehiculoId: string) => Promise<void> }) {
  const [conductores, setConductores] = useState<any[]>([]);
  const [conductorId, setConductorId] = useState(ruta.conductor_id ?? '');
  const [vehiculoId, setVehiculoId]   = useState(ruta.vehiculo_id ?? '');
  const [loading, setLoading]         = useState(true);
  const [saving, setSaving]           = useState(false);
  const [error, setError]             = useState('');

  useEffect(() => {
    fetchApi<any[]>('/empresas/conductores-disponibles')
      .then(data => { setConductores(data ?? []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const conductorSeleccionado = conductores.find(c => c.id === conductorId);
  const vehiculosDelConductor = conductorSeleccionado?.vehiculos?.filter((v: any) => v.activo) ?? [];

  const handleSave = async () => {
    if (!conductorId) { setError('Selecciona un conductor.'); return; }
    if (!vehiculoId)  { setError('Selecciona un vehículo.'); return; }
    setSaving(true);
    try {
      await onSave(conductorId, vehiculoId);
      onClose();
    } catch (e: any) {
      setError(e.message || 'Error asignando conductor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: '#fff', borderRadius: '14px', padding: '28px', width: '440px', maxWidth: '95vw' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div>
            <p style={{ fontSize: '16px', fontWeight: 600, color: '#111', margin: '0 0 2px' }}>Asignar conductor</p>
            <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>{ruta.nombre}</p>
          </div>
          <button onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '18px', color: '#9CA3AF' }}>✕</button>
        </div>

        {loading ? (
          <p style={{ fontSize: '13px', color: '#9CA3AF', textAlign: 'center', padding: '20px 0' }}>Cargando conductores...</p>
        ) : conductores.length === 0 ? (
          <p style={{ fontSize: '13px', color: '#9CA3AF', textAlign: 'center', padding: '20px 0' }}>
            No hay conductores verificados disponibles. Los conductores deben tener licencia aprobada y antecedentes verificados.
          </p>
        ) : (
          <>
            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '8px' }}>Conductor</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '200px', overflowY: 'auto' }}>
                {conductores.map((c: any) => {
                  const u = c.users ?? {};
                  const sel = conductorId === c.id;
                  return (
                    <div key={c.id} onClick={() => { setConductorId(c.id); setVehiculoId(''); }}
                      style={{ padding: '10px 12px', border: `1px solid ${sel ? '#111' : '#E5E7EB'}`, borderRadius: '8px', cursor: 'pointer', background: sel ? '#F9FAFB' : '#fff', display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#111', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700, flexShrink: 0 }}>
                        {u.full_name?.charAt(0) ?? '?'}
                      </div>
                      <div>
                        <p style={{ fontSize: '13px', fontWeight: 600, color: '#111', margin: 0 }}>{u.full_name}</p>
                        <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>{u.phone ?? '—'}</p>
                      </div>
                      {sel && <span style={{ marginLeft: 'auto', fontSize: '12px', color: '#059669' }}>✓</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            {conductorId && vehiculosDelConductor.length > 0 && (
              <div style={{ marginBottom: '16px' }}>
                <label style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: '8px' }}>Vehículo</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {vehiculosDelConductor.map((v: any) => {
                    const sel = vehiculoId === v.id;
                    return (
                      <div key={v.id} onClick={() => setVehiculoId(v.id)}
                        style={{ padding: '10px 12px', border: `1px solid ${sel ? '#111' : '#E5E7EB'}`, borderRadius: '8px', cursor: 'pointer', background: sel ? '#F9FAFB' : '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <p style={{ fontSize: '13px', fontWeight: 600, color: '#111', margin: 0 }}>{v.marca} {v.modelo}</p>
                          <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>{v.placa}</p>
                        </div>
                        {sel && <span style={{ fontSize: '12px', color: '#059669' }}>✓</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {error && <p style={{ fontSize: '12px', color: '#EF4444', marginBottom: '12px' }}>{error}</p>}

        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '9px 16px', border: '1px solid #E5E7EB', borderRadius: '8px', background: '#fff', fontSize: '13px', cursor: 'pointer', color: '#374151' }}>Cancelar</button>
          <button onClick={handleSave} disabled={saving || !conductorId || !vehiculoId}
            style={{ padding: '9px 16px', background: '#111', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', opacity: saving || !conductorId || !vehiculoId ? 0.5 : 1 }}>
            {saving ? 'Asignando...' : 'Asignar'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function RutasPage() {
  const [empresa, setEmpresa]         = useState<any>(null);
  const [rutas, setRutas]             = useState<any[]>([]);
  const [rutaSeleccionada, setRuta]   = useState<any>(null);
  const [loading, setLoading]         = useState(true);
  const [showModalRuta, setModalRuta] = useState(false);
  const [showModalParada, setModalParada] = useState(false);
  const [showModalConductor, setModalConductor] = useState(false);

  const handleAsignarConductor = async (conductorId: string, vehiculoId: string) => {
    await fetchApi(`/empresas/${empresa.id}/rutas/${rutaSeleccionada.id}/conductor`, {
      method: 'PATCH',
      body: JSON.stringify({ conductorId, vehiculoId }),
    });
    await cargar();
    const detalle = await fetchApi<any>(`/empresas/${empresa.id}/rutas/${rutaSeleccionada.id}`);
    setRuta(detalle);
  };

  const cargar = async () => {
    try {
      const emp = await fetchApi<any>('/empresas/mi-empresa');
      setEmpresa(emp);
      const r = await fetchApi<any[]>(`/empresas/${emp.id}/rutas?soloActivas=false`);
      setRutas(r ?? []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { cargar(); }, []);

  const verDetalle = async (ruta: any) => {
    try {
      const detalle = await fetchApi<any>(`/empresas/${empresa.id}/rutas/${ruta.id}`);
      setRuta(detalle);
    } catch { setRuta(ruta); }
  };

  const handleCrearRuta = async (data: any) => {
    await fetchApi(`/empresas/${empresa.id}/rutas`, { method: 'POST', body: JSON.stringify(data) });
    await cargar();
  };

  const handleAgregarParada = async (data: any) => {
    await fetchApi(`/empresas/${empresa.id}/rutas/${rutaSeleccionada.id}/paradas`, { method: 'POST', body: JSON.stringify(data) });
    const detalle = await fetchApi<any>(`/empresas/${empresa.id}/rutas/${rutaSeleccionada.id}`);
    setRuta(detalle);
  };

  const handleCambiarEstado = async (rutaId: string, nuevoEstado: string) => {
    try {
      await fetchApi(`/empresas/${empresa.id}/rutas/${rutaId}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      await cargar();
      if (rutaSeleccionada?.id === rutaId) setRuta(null);
    } catch (e) { console.error(e); }
  };

  const handleEliminarParada = async (paradaId: string) => {
    if (!confirm('¿Eliminar esta parada?')) return;
    try {
      await fetchApi(`/empresas/${empresa.id}/rutas/${rutaSeleccionada.id}/paradas/${paradaId}`, { method: 'DELETE' });
      const detalle = await fetchApi<any>(`/empresas/${empresa.id}/rutas/${rutaSeleccionada.id}`);
      setRuta(detalle);
    } catch (e) { console.error(e); }
  };

  const siguienteOrden = () => (rutaSeleccionada?.paradas_ruta?.length ?? 0) + 1;

  if (loading) return <div style={{ padding: '32px', color: '#9CA3AF', fontSize: '14px' }}>Cargando...</div>;

  return (
    <div style={{ padding: '32px', maxWidth: '1100px' }}>
      {showModalRuta && <ModalRuta onClose={() => setModalRuta(false)} onSave={handleCrearRuta} />}
      {showModalConductor && rutaSeleccionada && (
        <ModalAsignarConductor ruta={rutaSeleccionada} onClose={() => setModalConductor(false)} onSave={handleAsignarConductor} />
      )}
      {showModalParada && rutaSeleccionada && (
        <ModalParada rutaId={rutaSeleccionada.id} orden={siguienteOrden()} onClose={() => setModalParada(false)} onSave={handleAgregarParada} />
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#111', margin: '0 0 4px', letterSpacing: '-0.3px' }}>Rutas fijas</h1>
          <p style={{ fontSize: '13px', color: '#9CA3AF', margin: 0 }}>{rutas.filter(r => r.estado === 'activa').length} activas de {rutas.length} totales</p>
        </div>
        <button onClick={() => setModalRuta(true)}
          style={{ padding: '9px 18px', background: '#111', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
          + Nueva ruta
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: rutaSeleccionada ? '1fr 360px' : '1fr', gap: '16px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {rutas.length === 0 ? (
            <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '48px', textAlign: 'center', color: '#D1D5DB', fontSize: '14px' }}>
              Sin rutas — crea la primera con el botón de arriba
            </div>
          ) : rutas.map(r => {
            const conductor = r.conductores?.users;
            const vehiculo  = r.vehiculos;
            const seleccionada = rutaSeleccionada?.id === r.id;
            return (
              <div key={r.id} onClick={() => verDetalle(r)}
                style={{ background: '#fff', border: `1px solid ${seleccionada ? '#111' : '#E5E7EB'}`, borderRadius: '12px', padding: '18px 20px', cursor: 'pointer', transition: 'border-color 0.12s' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                  <div>
                    <p style={{ fontSize: '14px', fontWeight: 600, color: '#111', margin: '0 0 3px' }}>{r.nombre}</p>
                    {r.codigo && <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>{r.codigo}</p>}
                  </div>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '100px', background: r.estado === 'activa' ? '#D1FAE5' : r.estado === 'pausada' ? '#FEF3C7' : '#F3F4F6', color: r.estado === 'activa' ? '#065F46' : r.estado === 'pausada' ? '#92400E' : '#6B7280' }}>
                      {r.estado}
                    </span>
                    <button onClick={e => { e.stopPropagation(); handleCambiarEstado(r.id, r.estado === 'activa' ? 'pausada' : 'activa'); }}
                      style={{ fontSize: '11px', padding: '2px 8px', border: '1px solid #E5E7EB', borderRadius: '6px', background: '#fff', cursor: 'pointer', color: '#6B7280' }}>
                      {r.estado === 'activa' ? 'Pausar' : 'Activar'}
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '20px', fontSize: '12px', color: '#6B7280' }}>
                  <span>⏰ {r.hora_salida?.slice(0, 5)}</span>
                  <span>👥 {r.capacidad_maxima} pasajeros</span>
                  <span>{r.dias_semana?.map((d: number) => DIAS_LABELS[d]).join(' · ')}</span>
                </div>
                {(conductor || vehiculo) && (
                  <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #F3F4F6', display: 'flex', gap: '16px', fontSize: '12px', color: '#9CA3AF' }}>
                    {conductor && <span>🚗 {conductor.full_name}</span>}
                    {vehiculo  && <span>{vehiculo.marca} {vehiculo.modelo} · {vehiculo.placa}</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {rutaSeleccionada && (
          <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', overflow: 'hidden', alignSelf: 'start' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #F3F4F6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <p style={{ fontSize: '14px', fontWeight: 600, color: '#111', margin: 0 }}>Paradas</p>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button onClick={() => setModalConductor(true)}
                  style={{ fontSize: '12px', padding: '4px 10px', background: '#2563EB', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>
                  🚗 Conductor
                </button>
                <button onClick={() => setModalParada(true)}
                  style={{ fontSize: '12px', padding: '4px 10px', background: '#111', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>
                  + Parada
                </button>
                <button onClick={() => setRuta(null)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '16px', color: '#9CA3AF' }}>✕</button>
              </div>
            </div>

            <div style={{ padding: '16px 20px' }}>
              <div style={{ marginBottom: '16px', padding: '12px', background: '#F9FAFB', borderRadius: '8px' }}>
                <p style={{ fontSize: '13px', fontWeight: 600, color: '#111', margin: '0 0 6px' }}>{rutaSeleccionada.nombre}</p>
                <div style={{ fontSize: '12px', color: '#6B7280', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <span>Salida: {rutaSeleccionada.hora_salida?.slice(0, 5)}</span>
                  <span>Días: {rutaSeleccionada.dias_semana?.map((d: number) => DIAS_LABELS[d]).join(', ')}</span>
                  {rutaSeleccionada.duracion_estimada_min && <span>Duración: {rutaSeleccionada.duracion_estimada_min} min</span>}
                </div>
              </div>

              {(rutaSeleccionada.paradas_ruta ?? []).length === 0 ? (
                <p style={{ fontSize: '13px', color: '#D1D5DB', textAlign: 'center', padding: '20px 0' }}>Sin paradas — agrega la primera</p>
              ) : (
                <div>
                  {[...(rutaSeleccionada.paradas_ruta ?? [])].sort((a: any, b: any) => a.orden - b.orden).map((p: any, i: number, arr: any[]) => (
                    <div key={p.id} style={{ display: 'flex', gap: '12px', marginBottom: '0' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                        <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: p.es_origen ? '#111' : p.es_destino ? '#EF4444' : '#E5E7EB', color: p.es_origen || p.es_destino ? '#fff' : '#6B7280', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700 }}>
                          {p.orden}
                        </div>
                        {i < arr.length - 1 && <div style={{ width: '1px', height: '28px', background: '#E5E7EB', margin: '2px 0' }} />}
                      </div>
                      <div style={{ paddingBottom: i < arr.length - 1 ? '8px' : '0', flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <p style={{ fontSize: '13px', fontWeight: 600, color: '#111', margin: '0 0 2px' }}>{p.nombre}</p>
                          <button onClick={() => handleEliminarParada(p.id)}
                            style={{ fontSize: '11px', color: '#EF4444', background: 'none', border: 'none', cursor: 'pointer', padding: '0', flexShrink: 0 }}>
                            ✕
                          </button>
                        </div>
                        <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>{p.direccion}</p>
                        {p.tiempo_desde_anterior_min > 0 && <p style={{ fontSize: '11px', color: '#D1D5DB', margin: '2px 0 0' }}>+{p.tiempo_desde_anterior_min} min</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
