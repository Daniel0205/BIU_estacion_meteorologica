// Utilidades de formato para mantener una presentación consistente de fechas, horas y unidades
// en tarjetas, gráficos y tabla.

export const fmtNum = (valor, decimales = 1) => (valor == null ? '—' : Number(valor).toFixed(decimales));

export const fmtValorUnidad = (valor, unidad, decimales = 1) =>
  valor == null ? 'Sin datos' : `${Number(valor).toFixed(decimales)} ${unidad}`.trim();

export const fmtFecha = (iso) =>
  iso ? new Date(iso).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'medium' }) : '—';

export const fmtFechaCorta = (iso) =>
  new Date(iso).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export const isoFecha = (fecha) => fecha.toISOString().slice(0, 10);
