// Cliente HTTP para los endpoints públicos de lectura. Nunca envía el encabezado
// Authorization: estas consultas no requieren JWT (ver main.py, endpoints /api/lecturas/*).

// Base configurable por entorno. Vacío => usa rutas relativas (proxy de Vite en desarrollo).
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function get(path, params = {}) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null));
  let r;
  try {
    r = await fetch(`${BASE}${path}${qs.toString() ? '?' + qs : ''}`);
  } catch {
    const e = new Error('No se pudo conectar con la API. Verifique que el backend esté en ejecución y accesible.');
    e.status = 0;
    throw e;
  }
  if (!r.ok) {
    let d = r.statusText;
    try { d = (await r.json()).detail || d; } catch { /* respuesta sin JSON */ }
    const e = new Error(typeof d === 'string' ? d : JSON.stringify(d));
    e.status = r.status;
    throw e;
  }
  return r.json();
}

export const listarSensores = () => get('/api/sensores', { limit: 200 });
export const ultimaLectura = (sensor_id) => get('/api/lecturas/ultima', { sensor_id });
export const promedios = (sensor_id, desde, hasta) => get('/api/lecturas/promedios', { sensor_id, desde, hasta });
export const historial = (sensor_id, limit, offset, desde, hasta) =>
  get('/api/lecturas', { sensor_id, limit, offset, desde, hasta });

// El backend limita "limit" a 200 por página (ver main.py). Para los gráficos de evolución
// se necesita el rango completo en orden cronológico, así que se pagina internamente hasta
// `tope` lecturas y se invierte el orden (el backend devuelve created_at.desc).
export async function historialCompleto(sensor_id, desde, hasta, tope = 1000) {
  const pagina = 200;
  let offset = 0;
  let todas = [];
  for (;;) {
    const lote = await historial(sensor_id, pagina, offset, desde, hasta);
    todas = todas.concat(lote);
    if (lote.length < pagina || todas.length >= tope) break;
    offset += pagina;
  }
  return todas.slice(0, tope).reverse();
}
