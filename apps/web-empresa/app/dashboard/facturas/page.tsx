'use client';
// =============================================================================
// poolsar web-empresa — Facturas v0.3.0
// Historial de facturas electrónicas con estado y totales
// =============================================================================
import { useEffect, useState } from 'react';
import { fetchApi } from '@/lib/fetchApi';

const ESTADO_CONFIG: Record<string, { bg: string; c: string; label: string }> = {
    borrador: { bg: '#F3F4F6', c: '#6B7280', label: 'Borrador' },
    emitida: { bg: '#FEF3C7', c: '#92400E', label: 'Pendiente' },
    pagada: { bg: '#D1FAE5', c: '#065F46', label: 'Pagada' },
    anulada: { bg: '#FEE2E2', c: '#991B1B', label: 'Anulada' },
    vencida: { bg: '#FEE2E2', c: '#991B1B', label: 'Vencida' },
};

function descargarFacturaPDF(f: any) {
  const items = (f.items_factura ?? []).map((item: any) =>
    `<tr>
      <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0">${item.descripcion}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;text-align:right">${Number(item.cantidad).toFixed(2)}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;text-align:right">$${Number(item.precio_unitario).toFixed(2)}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;text-align:right">$${Number(item.subtotal).toFixed(2)}</td>
    </tr>`
  ).join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><title>Factura ${f.numero_factura ?? 'Borrador'}</title>
<style>
  body { font-family: Arial, sans-serif; font-size: 13px; color: #111; margin: 0; padding: 40px; }
  .header { display: flex; justify-content: space-between; margin-bottom: 32px; }
  .logo { font-size: 22px; font-weight: 800; }
  .logo span { color: #DC2626; }
  .badge { background: #111; color: #fff; padding: 4px 12px; border-radius: 4px; font-size: 12px; font-weight: 600; }
  .section { margin-bottom: 24px; }
  .label { font-size: 11px; color: #9CA3AF; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #F9FAFB; padding: 10px 12px; text-align: left; font-size: 11px; color: #6B7280; text-transform: uppercase; }
  th:last-child, td:last-child { text-align: right; }
  .totals { margin-top: 16px; }
  .total-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; color: #6B7280; }
  .total-final { font-weight: 700; font-size: 16px; color: #111; border-top: 2px solid #111; padding-top: 8px; margin-top: 4px; }
  .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #E5E7EB; font-size: 11px; color: #9CA3AF; text-align: center; }
</style></head>
<body>
<div class="header">
  <div>
    <div class="logo">pool<span>sar</span></div>
    <div style="font-size:11px;color:#9CA3AF;margin-top:4px">Plataforma de transporte corporativo</div>
    <div style="font-size:11px;color:#9CA3AF">empresas@poolsar.pa</div>
  </div>
  <div style="text-align:right">
    <div class="badge">${f.estado?.toUpperCase()}</div>
    <div style="font-size:20px;font-weight:700;margin-top:8px">${f.numero_factura ?? 'BORRADOR'}</div>
    <div style="font-size:12px;color:#6B7280">Emitida: ${f.fecha_emision?.slice(0,10) ?? '—'}</div>
    <div style="font-size:12px;color:#6B7280">Vence: ${f.fecha_vencimiento?.slice(0,10) ?? '—'}</div>
  </div>
</div>

<div style="display:flex;gap:40px;margin-bottom:24px">
  <div class="section" style="flex:1">
    <div class="label">Emisor</div>
    <div style="font-weight:600">poolsar S.A.</div>
    <div style="color:#6B7280">Ciudad de Panamá, Panamá</div>
  </div>
  <div class="section" style="flex:1">
    <div class="label">Receptor</div>
    <div style="font-weight:600">${f.receptor_razon_social}</div>
    <div style="color:#6B7280">RUC ${f.receptor_ruc}-${f.receptor_dv}</div>
    <div style="color:#6B7280">${f.receptor_email}</div>
    <div style="color:#6B7280">${f.receptor_direccion}</div>
    ${f.numero_orden_compra ? `<div style="color:#6B7280;margin-top:4px">OC: ${f.numero_orden_compra}</div>` : ''}
  </div>
  <div class="section">
    <div class="label">Período</div>
    <div style="font-weight:600">${f.periodo_inicio?.slice(0,7)}</div>
    <div style="color:#6B7280">${f.periodo_inicio?.slice(0,10)} al ${f.periodo_fin?.slice(0,10)}</div>
  </div>
</div>

<table>
  <thead><tr>
    <th>Descripción</th>
    <th style="text-align:right">Cant.</th>
    <th style="text-align:right">P. Unitario</th>
    <th style="text-align:right">Subtotal</th>
  </tr></thead>
  <tbody>${items}</tbody>
</table>

<div class="totals">
  <div class="total-row"><span>Subtotal</span><span>$${Number(f.subtotal).toFixed(2)}</span></div>
  <div class="total-row"><span>ITBMS (7%)</span><span>$${Number(f.itbms).toFixed(2)}</span></div>
  <div class="total-row total-final"><span>TOTAL USD</span><span>$${Number(f.total).toFixed(2)}</span></div>
</div>

${f.referencia_pago ? `<div style="margin-top:20px;padding:12px;background:#D1FAE5;border-radius:8px;font-size:12px;color:#065F46"><strong>Pago recibido</strong> · Ref: ${f.referencia_pago}${f.banco_origen ? ' · ' + f.banco_origen : ''}</div>` : ''}

<div class="footer">
  Este documento es generado por poolsar · Plataforma de transporte corporativo en Panamá<br>
  Para consultas: empresas@poolsar.pa
</div>
</body></html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `${f.numero_factura ?? 'factura'}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

async function emitirFacturaDGI(facturaId: string, token: string): Promise<any> {
  const res = await fetch(
    `${process.env['NEXT_PUBLIC_API_URL'] ?? 'http://192.168.0.12:4001/api/v1'}/empresas/facturas/${facturaId}/emitir-dgi`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as any).message ?? 'Error al emitir ante la DGI');
  }
  return res.json();
}

export default function FacturasPage() {
    const [empresa, setEmpresa] = useState<any>(null);
    const [facturas, setFacturas] = useState<any[]>([]);
    const [seleccionada, setSelec] = useState<any>(null);
    const [loading, setLoading] = useState(true);
  const [emitiendo, setEmitiendo]   = useState(false);
  const [emitidaOk, setEmitidaOk]   = useState('');

    useEffect(() => {
        async function load() {
            try {
                const emp = await fetchApi<any>('/empresas/mi-empresa');
                setEmpresa(emp);
                const f = await fetchApi<any[]>(`/empresas/${emp.id}/facturas`);
                setFacturas(f ?? []);
            } catch (e) { console.error(e); }
            finally { setLoading(false); }
        }
        load();
    }, []);

    const totalPendiente = facturas
        .filter(f => f.estado === 'emitida')
        .reduce((s, f) => s + Number(f.total), 0);

    const handleEmitir = async (facturaId: string) => {
    if (!confirm('¿Emitir esta factura ante la DGI? Esta acción no se puede deshacer.')) return;
    setEmitiendo(true);
    setEmitidaOk('');
    try {
      const token = document.cookie.split(';').find(c => c.trim().startsWith('poolsar-access-token='))?.split('=')[1] ?? '';
      const result = await emitirFacturaDGI(facturaId, token);
      setEmitidaOk(result.numero_factura ?? result.efactura?.numeroDocumento ?? 'emitida');
      // Recargar facturas
      const emp = await fetchApi<any>('/empresas/mi-empresa');
      const f = await fetchApi<any[]>(`/empresas/${emp.id}/facturas`);
      setFacturas(f ?? []);
      setSelec(null);
    } catch (e: any) {
      alert(e.message || 'Error al emitir la factura');
    } finally {
      setEmitiendo(false);
    }
  };

  if (loading) return <div style={{ padding: '32px', color: '#9CA3AF', fontSize: '14px' }}>Cargando...</div>;

    return (
        <div style={{ padding: '32px', maxWidth: '1100px' }}>

            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '28px' }}>
                <div>
                    <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#111', margin: '0 0 4px', letterSpacing: '-0.3px' }}>
                        Facturas
                    </h1>
                    <p style={{ fontSize: '13px', color: '#9CA3AF', margin: 0 }}>
                        {facturas.length} facturas · {empresa?.metodo_pago?.toUpperCase()} a {empresa?.dias_credito} días
                    </p>
                </div>
                {totalPendiente > 0 && (
                    <div style={{ background: '#FEF3C7', border: '1px solid #FDE68A', borderRadius: '10px', padding: '12px 18px' }}>
                        <p style={{ fontSize: '11px', color: '#92400E', fontWeight: 600, margin: '0 0 2px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Saldo pendiente</p>
                        <p style={{ fontSize: '20px', fontWeight: 700, color: '#92400E', margin: 0 }}>${totalPendiente.toFixed(2)}</p>
                    </div>
                )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: seleccionada ? '1fr 340px' : '1fr', gap: '16px' }}>

                {/* Tabla */}
                <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                        <thead>
                            <tr style={{ background: '#F9FAFB' }}>
                                {['Número', 'Período', 'Subtotal', 'ITBMS', 'Total', 'Vencimiento', 'Estado'].map(h => (
                                    <th key={h} style={{ textAlign: 'left', padding: '12px 16px', fontSize: '11px', fontWeight: 600, color: '#6B7280', borderBottom: '1px solid #E5E7EB', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {facturas.length === 0 ? (
                                <tr>
                                    <td colSpan={7} style={{ padding: '48px', textAlign: 'center', color: '#D1D5DB', fontSize: '14px' }}>
                                        Sin facturas aún
                                    </td>
                                </tr>
                            ) : facturas.map((f: any) => {
                                const col = ESTADO_CONFIG[f.estado] ?? ESTADO_CONFIG.borrador;
                                const isSelec = seleccionada?.id === f.id;
                                const vencida = f.estado === 'emitida' && f.fecha_vencimiento && new Date(f.fecha_vencimiento) < new Date();
                                return (
                                    <tr
                                        key={f.id}
                                        onClick={() => setSelec(isSelec ? null : f)}
                                        style={{
                                            borderBottom: '1px solid #F3F4F6',
                                            cursor: 'pointer',
                                            background: isSelec ? '#F0F9FF' : undefined,
                                        }}
                                    >
                                        <td style={{ padding: '14px 16px', fontWeight: 600, color: '#111' }}>
                                            {f.numero_factura ?? <span style={{ color: '#D1D5DB' }}>—</span>}
                                        </td>
                                        <td style={{ padding: '14px 16px', color: '#6B7280', whiteSpace: 'nowrap' }}>
                                            {f.periodo_inicio?.slice(0, 7)}
                                        </td>
                                        <td style={{ padding: '14px 16px', color: '#374151' }}>${Number(f.subtotal).toFixed(2)}</td>
                                        <td style={{ padding: '14px 16px', color: '#374151' }}>${Number(f.itbms).toFixed(2)}</td>
                                        <td style={{ padding: '14px 16px', fontWeight: 700, color: '#111' }}>${Number(f.total).toFixed(2)}</td>
                                        <td style={{ padding: '14px 16px', color: vencida ? '#EF4444' : '#6B7280', whiteSpace: 'nowrap' }}>
                                            {f.fecha_vencimiento?.slice(0, 10) ?? '—'}
                                        </td>
                                        <td style={{ padding: '14px 16px' }}>
                                            <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '100px', background: col.bg, color: col.c, whiteSpace: 'nowrap' }}>
                                                {col.label}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Detalle factura */}
                {seleccionada && (
                    <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', overflow: 'hidden', alignSelf: 'start' }}>
                        <div style={{ padding: '16px 20px', borderBottom: '1px solid #F3F4F6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <p style={{ fontSize: '14px', fontWeight: 600, color: '#111', margin: 0 }}>
                                {seleccionada.numero_factura ?? 'Borrador'}
                            </p>
                            {seleccionada.estado === 'borrador' && (
                <button onClick={() => handleEmitir(seleccionada.id)} disabled={emitiendo}
                  style={{ fontSize: '12px', padding: '4px 10px', background: '#2563EB', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', opacity: emitiendo ? 0.6 : 1 }}>
                  {emitiendo ? '...' : '⚡ Emitir DGI'}
                </button>
              )}
              <button onClick={() => descargarFacturaPDF(seleccionada)}
                style={{ fontSize: '12px', padding: '4px 10px', background: '#111', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>
                ↓ PDF
              </button>
              <button onClick={() => setSelec(null)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '16px', color: '#9CA3AF' }}>✕</button>
                        </div>

                        <div style={{ padding: '16px 20px' }}>
                            {/* Receptor */}
                            <div style={{ marginBottom: '16px', padding: '12px', background: '#F9FAFB', borderRadius: '8px', fontSize: '12px', color: '#6B7280' }}>
                                <p style={{ fontWeight: 600, color: '#111', fontSize: '13px', margin: '0 0 6px' }}>{seleccionada.receptor_razon_social}</p>
                                <p style={{ margin: '0 0 2px' }}>RUC {seleccionada.receptor_ruc}-{seleccionada.receptor_dv}</p>
                                <p style={{ margin: '0 0 2px' }}>{seleccionada.receptor_email}</p>
                                <p style={{ margin: 0 }}>{seleccionada.receptor_direccion}</p>
                            </div>

                            {/* Ítems */}
                            {(seleccionada.items_factura ?? []).length > 0 && (
                                <div style={{ marginBottom: '16px' }}>
                                    <p style={{ fontSize: '11px', fontWeight: 600, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 8px' }}>
                                        Detalle
                                    </p>
                                    {seleccionada.items_factura.map((item: any) => (
                                        <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #F3F4F6', fontSize: '12px' }}>
                                            <span style={{ color: '#374151', flex: 1, paddingRight: '8px' }}>{item.descripcion}</span>
                                            <span style={{ fontWeight: 600, color: '#111', whiteSpace: 'nowrap' }}>${Number(item.subtotal).toFixed(2)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Totales */}
                            <div style={{ fontSize: '13px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', color: '#6B7280' }}>
                                    <span>Subtotal</span>
                                    <span>${Number(seleccionada.subtotal).toFixed(2)}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', color: '#6B7280' }}>
                                    <span>ITBMS (7%)</span>
                                    <span>${Number(seleccionada.itbms).toFixed(2)}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0 0', borderTop: '1px solid #E5E7EB', fontWeight: 700, color: '#111', fontSize: '14px' }}>
                                    <span>Total</span>
                                    <span>${Number(seleccionada.total).toFixed(2)}</span>
                                </div>
                            </div>

                            {/* Datos de pago */}
                            {seleccionada.estado === 'pagada' && seleccionada.referencia_pago && (
                                <div style={{ marginTop: '16px', padding: '10px 12px', background: '#D1FAE5', borderRadius: '8px', fontSize: '12px', color: '#065F46' }}>
                                    <p style={{ fontWeight: 600, margin: '0 0 3px' }}>Pago recibido</p>
                                    <p style={{ margin: 0 }}>Ref: {seleccionada.referencia_pago}</p>
                                    {seleccionada.banco_origen && <p style={{ margin: '2px 0 0' }}>{seleccionada.banco_origen}</p>}
                                </div>
                            )}

                            {/* Orden de compra */}
                            {seleccionada.numero_orden_compra && (
                                <div style={{ marginTop: '12px', fontSize: '12px', color: '#9CA3AF' }}>
                                    OC: {seleccionada.numero_orden_compra}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}