// @ts-nocheck
'use client';
// =============================================================================
// poolsar v0.2.2 — web-admin: Organizaciones B2B con dark mode
// =============================================================================
import { fetchApi } from '../../../lib/fetchApi';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const PLAN_COLOR: Record<string, string> = {
  equipo:  'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  empresa: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
};

const PLAN_LIMITES: Record<string, number> = { equipo: 5, empresa: 15 };

export default function OrganizacionesPage() {
  const queryClient = useQueryClient();
  const [showForm,        setShowForm]        = useState(false);
  const [orgSeleccionada, setOrgSeleccionada] = useState<string | null>(null);
  const [conductorEmail,  setConductorEmail]  = useState('');
  const [errorAgregar,    setErrorAgregar]    = useState('');

  const [form, setForm] = useState({
    nombre: '', tipo: 'empresa',
    contactoNombre: '', contactoEmail: '', contactoTelefono: '', planTipo: 'equipo',
  });

  const { data: orgs, isLoading, error } = useQuery({
    queryKey: ['organizaciones'],
    queryFn:  () => fetchApi('/planes/organizaciones'),
  });

  const { mutate: crearOrg, isPending: creando } = useMutation({
    mutationFn: (data: typeof form) => fetchApi('/planes/organizaciones', {
      method: 'POST', body: JSON.stringify(data),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizaciones'] });
      setShowForm(false);
      setForm({ nombre: '', tipo: 'empresa', contactoNombre: '', contactoEmail: '', contactoTelefono: '', planTipo: 'equipo' });
    },
  });

  const { mutate: agregarConductor, isPending: agregando } = useMutation({
    mutationFn: ({ orgId, conductorUserId }: { orgId: string; conductorUserId: string }) =>
      fetchApi(`/planes/organizaciones/${orgId}/conductores`, {
        method: 'POST', body: JSON.stringify({ conductorUserId }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizaciones'] });
      setConductorEmail(''); setOrgSeleccionada(null); setErrorAgregar('');
    },
    onError: (err: Error) => setErrorAgregar(err.message),
  });

  const handleAgregarConductor = async (orgId: string) => {
    setErrorAgregar('');
    if (!conductorEmail.trim()) return;
    try {
      const resultado = await fetchApi<{ id: string; role: string }[]>(
        `/users/buscar?q=${encodeURIComponent(conductorEmail.trim())}&role=conductor`,
      );
      if (!resultado?.length) { setErrorAgregar('No se encontró un conductor con ese email.'); return; }
      const conductor = resultado[0];
      if (conductor.role !== 'conductor') { setErrorAgregar('El usuario encontrado no es un conductor.'); return; }
      agregarConductor({ orgId, conductorUserId: conductor.id });
    } catch { setErrorAgregar('Error buscando el conductor. Intenta nuevamente.'); }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Organizaciones B2B</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Empresas, cooperativas y universidades</p>
        </div>
        <button onClick={() => setShowForm(true)}
          className="bg-gray-900 dark:bg-gray-700 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-gray-700 dark:hover:bg-gray-600">
          + Nueva organización
        </button>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-6 space-y-4">
        {error && (
          <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 text-sm text-red-600 dark:text-red-400">
            Error cargando organizaciones. Verifica la conexión con el API.
          </div>
        )}

        {(orgs ?? []).length > 0 && (
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: 'Organizaciones activas', valor: (orgs ?? []).length, color: 'text-gray-900 dark:text-white' },
              { label: 'Conductores B2B', valor: (orgs ?? []).reduce((sum: number, o: Record<string, unknown>) => sum + ((o['organizacion_conductores'] as unknown[]) ?? []).length, 0), color: 'text-gray-900 dark:text-white' },
              { label: 'Ingresos B2B', valor: `$${(orgs ?? []).reduce((sum: number, o: Record<string, unknown>) => sum + (o['plan_tipo'] === 'equipo' ? 60 : 120), 0)}/mes`, color: 'text-emerald-600 dark:text-emerald-400' },
            ].map(({ label, valor, color }) => (
              <div key={label} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 text-center">
                <p className={`text-2xl font-bold ${color}`}>{valor}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
              </div>
            ))}
          </div>
        )}

        {isLoading ? (
          <p className="text-gray-400 dark:text-gray-500 text-center py-12">Cargando...</p>
        ) : (orgs ?? []).length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-16 text-center">
            <p className="text-lg font-medium text-gray-600 dark:text-gray-300">Sin organizaciones todavía</p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mt-2">Crea la primera para empezar con el modelo B2B.</p>
          </div>
        ) : (
          (orgs as Record<string, unknown>[]).map((org) => {
            const conductores = (org['organizacion_conductores'] as Record<string, unknown>[]) ?? [];
            const limite      = PLAN_LIMITES[String(org['plan_tipo'])] ?? 5;
            const precio      = org['plan_tipo'] === 'equipo' ? 60 : 120;

            return (
              <div key={String(org['id'])} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="p-5 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-center text-xl">
                      {org['tipo'] === 'universidad' ? '🎓' : org['tipo'] === 'cooperativa' ? '🤝' : '🏢'}
                    </div>
                    <div>
                      <p className="font-bold text-gray-900 dark:text-white">{String(org['nombre'])}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400 capitalize">{String(org['tipo'])}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="font-bold text-gray-900 dark:text-white">${precio}/mes</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500">{conductores.length}/{limite} conductores</p>
                    </div>
                    <span className={`text-xs font-semibold px-3 py-1.5 rounded-full ${PLAN_COLOR[String(org['plan_tipo'])] ?? ''}`}>
                      {String(org['plan_tipo'])}
                    </span>
                  </div>
                </div>

                <div className="border-t border-gray-100 dark:border-gray-700 px-5 py-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Conductores</p>
                    {conductores.length < limite && (
                      <button onClick={() => { setOrgSeleccionada(String(org['id'])); setErrorAgregar(''); }}
                        className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 font-medium">
                        + Agregar conductor
                      </button>
                    )}
                  </div>

                  {conductores.length === 0 ? (
                    <p className="text-xs text-gray-400 dark:text-gray-500 py-2">Sin conductores aún.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {conductores.map((oc) => {
                        const cond = oc['conductores'] as Record<string, unknown>;
                        const usr  = cond?.['users'] as Record<string, string> | null;
                        return (
                          <div key={String(oc['conductor_id'])}
                            className="flex items-center gap-2 bg-gray-50 dark:bg-gray-700 rounded-lg px-3 py-1.5">
                            <div className="w-6 h-6 bg-gray-200 dark:bg-gray-600 rounded-full flex items-center justify-center text-xs font-bold text-gray-600 dark:text-gray-300">
                              {usr?.['full_name']?.charAt(0) ?? '?'}
                            </div>
                            <span className="text-sm text-gray-700 dark:text-gray-300">{usr?.['full_name'] ?? '—'}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {orgSeleccionada === String(org['id']) && (
                    <div className="mt-3 space-y-2">
                      <div className="flex gap-2">
                        <input
                          className="flex-1 border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                          placeholder="Email del conductor" type="email"
                          value={conductorEmail} onChange={(e) => setConductorEmail(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleAgregarConductor(String(org['id']))}
                        />
                        <button onClick={() => handleAgregarConductor(String(org['id']))}
                          disabled={!conductorEmail || agregando}
                          className="bg-gray-900 dark:bg-gray-600 text-white px-3 py-2 rounded-lg text-sm font-semibold disabled:opacity-40">
                          {agregando ? '...' : 'Agregar'}
                        </button>
                        <button onClick={() => { setOrgSeleccionada(null); setErrorAgregar(''); }}
                          className="text-gray-400 hover:text-gray-600 px-2">✕</button>
                      </div>
                      {errorAgregar && <p className="text-xs text-red-500 dark:text-red-400">{errorAgregar}</p>}
                    </div>
                  )}
                </div>

                {(org['contacto_email'] || org['contacto_telefono']) && (
                  <div className="border-t border-gray-100 dark:border-gray-700 px-5 py-3 flex gap-4 text-xs text-gray-500 dark:text-gray-400">
                    {org['contacto_nombre']   && <span>👤 {String(org['contacto_nombre'])}</span>}
                    {org['contacto_email']    && <span>✉️ {String(org['contacto_email'])}</span>}
                    {org['contacto_telefono'] && <span>📞 {String(org['contacto_telefono'])}</span>}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">Nueva organización</h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            {[
              { key: 'nombre',           label: 'Nombre de la organización', required: true },
              { key: 'contactoNombre',   label: 'Nombre del contacto' },
              { key: 'contactoEmail',    label: 'Email del contacto' },
              { key: 'contactoTelefono', label: 'Teléfono del contacto' },
            ].map(({ key, label, required }) => (
              <div key={key}>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{label}</label>
                <input className="w-full border border-gray-200 dark:border-gray-600 rounded-xl px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  value={(form as Record<string, string>)[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  required={required} />
              </div>
            ))}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Tipo</label>
                <select className="w-full border border-gray-200 dark:border-gray-600 rounded-xl px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                  <option value="empresa">Empresa</option>
                  <option value="cooperativa">Cooperativa</option>
                  <option value="universidad">Universidad</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Plan</label>
                <select className="w-full border border-gray-200 dark:border-gray-600 rounded-xl px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  value={form.planTipo} onChange={(e) => setForm({ ...form, planTipo: e.target.value })}>
                  <option value="equipo">Equipo $60 (5 cond.)</option>
                  <option value="empresa">Empresa $120 (15 cond.)</option>
                </select>
              </div>
            </div>
            <button onClick={() => crearOrg(form)} disabled={!form.nombre || creando}
              className="w-full bg-gray-900 dark:bg-gray-600 text-white rounded-xl py-3 text-sm font-semibold disabled:opacity-40 hover:bg-gray-700 dark:hover:bg-gray-500">
              {creando ? 'Creando...' : 'Crear organización'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}