import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Container, Grid, Toolbar, Typography } from '@mui/material';
import ThermostatIcon from '@mui/icons-material/Thermostat';
import WaterDropIcon from '@mui/icons-material/WaterDrop';
import DevicesIcon from '@mui/icons-material/DeviceThermostat';
import ScheduleIcon from '@mui/icons-material/Schedule';
import Sidebar, { DRAWER_WIDTH } from './components/layout/Sidebar.jsx';
import Topbar from './components/layout/Topbar.jsx';
import StatCard from './components/StatCard.jsx';
import ChartCard from './components/ChartCard.jsx';
import FiltrosPanel from './components/FiltrosPanel.jsx';
import HistorialTable from './components/HistorialTable.jsx';
import * as api from './api.js';
import { fmtFecha, fmtFechaCorta, fmtValorUnidad, isoFecha } from './utils/formato.js';

// Intervalo de actualización automática, documentado en dashboard/README.md
// (configurable con VITE_REFRESH_MS; por defecto 30 segundos).
const INTERVALO_MS = Number(import.meta.env.VITE_REFRESH_MS) || 30_000;

const hoy = () => new Date();
const hace30Dias = () => new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

export default function App() {
  const [sensores, setSensores] = useState([]);
  const [sensor, setSensor] = useState('');
  const [desde, setDesde] = useState(isoFecha(hace30Dias()));
  const [hasta, setHasta] = useState(isoFecha(hoy()));

  const [ultima, setUltima] = useState(null);
  const [promediosDiarios, setPromediosDiarios] = useState([]);
  const [filasTabla, setFilasTabla] = useState([]);
  const [filasEvolucion, setFilasEvolucion] = useState([]);

  const [page, setPage] = useState(0);
  const [rpp, setRpp] = useState(20);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sinLecturas, setSinLecturas] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [ultimaActualizacion, setUltimaActualizacion] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Dispositivos disponibles (derivados de id_sensor en public.datos_sensor; sin credenciales).
  useEffect(() => {
    api.listarSensores()
      .then((r) => {
        setSensores(r.sensores);
        if (r.sensores.length) setSensor((actual) => actual || r.sensores[0].id_sensor);
      })
      .catch((e) => setError(e.message));
  }, []);

  const cargar = useCallback(async () => {
    if (sensor === '') return;
    setLoading(true);
    setError('');
    try {
      const desdeHora = `${desde}T00:00:00`;
      const hastaHora = `${hasta}T23:59:59`;
      const [u, prom, tabla, evolucion] = await Promise.all([
        api.ultimaLectura(sensor).catch((e) => (e.status === 404 ? null : Promise.reject(e))),
        api.promedios(sensor, desde, hasta),
        api.historial(sensor, rpp + 1, page * rpp, desdeHora, hastaHora),
        api.historialCompleto(sensor, desdeHora, hastaHora),
      ]);
      setUltima(u);
      setSinLecturas(u == null);
      setPromediosDiarios(prom);
      setFilasTabla(tabla);
      setFilasEvolucion(evolucion);
      setUltimaActualizacion(new Date());
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }, [sensor, desde, hasta, page, rpp]);

  useEffect(() => { cargar(); }, [cargar]);

  // Actualización automática con intervalo definido (ver INTERVALO_MS / VITE_REFRESH_MS).
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(cargar, INTERVALO_MS);
    return () => clearInterval(id);
  }, [autoRefresh, cargar]);

  const limpiarFiltros = () => {
    setDesde(isoFecha(hace30Dias()));
    setHasta(isoFecha(hoy()));
    setPage(0);
  };

  const diasProm = promediosDiarios.map((p) => p.fecha);
  const categoriasEvolucion = filasEvolucion.map((f) => fmtFechaCorta(f.created_at));

  return (
    <Box sx={{ display: 'flex' }}>
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <Topbar
        onMenuClick={() => setMobileOpen(true)}
        loading={loading}
        onRefresh={cargar}
        autoRefresh={autoRefresh}
        onToggleAutoRefresh={(e) => setAutoRefresh(e.target.checked)}
        intervaloSeg={Math.round(INTERVALO_MS / 1000)}
        ultimaActualizacion={ultimaActualizacion}
      />

      <Box component="main" sx={{ flexGrow: 1, width: { md: `calc(100% - ${DRAWER_WIDTH}px)` } }}>
        <Toolbar />
        <Container maxWidth="xl" sx={{ py: 3 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
              {error}
            </Alert>
          )}
          {!error && sinLecturas && (
            <Alert severity="info" sx={{ mb: 2 }}>
              No existen lecturas registradas para este dispositivo en el rango seleccionado.
            </Alert>
          )}

          <FiltrosPanel
            sensores={sensores}
            sensor={sensor}
            onSensorChange={(v) => { setSensor(v); setPage(0); }}
            desde={desde}
            hasta={hasta}
            onDesdeChange={(v) => { setDesde(v); setPage(0); }}
            onHastaChange={(v) => { setHasta(v); setPage(0); }}
            onLimpiar={limpiarFiltros}
          />

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} lg={3}>
              <StatCard title="Temperatura actual" value={fmtValorUnidad(ultima?.temp, '°C')}
                icon={<ThermostatIcon />} color="#e53935" />
            </Grid>
            <Grid item xs={12} sm={6} lg={3}>
              <StatCard title="Humedad relativa actual" value={fmtValorUnidad(ultima?.humedad, '%')}
                icon={<WaterDropIcon />} color="#1e88e5" />
            </Grid>
            <Grid item xs={12} sm={6} lg={3}>
              <StatCard title="Dispositivo" value={sensor !== '' ? sensor : '—'}
                icon={<DevicesIcon />} color="#43a047" />
            </Grid>
            <Grid item xs={12} sm={6} lg={3}>
              <StatCard title="Última lectura" value={ultima ? fmtFecha(ultima.created_at) : 'Sin datos'}
                icon={<ScheduleIcon />} color="#6d4c41" />
            </Grid>

            <Grid item xs={12} md={6}>
              <ChartCard title="Evolución de la temperatura" categorias={categoriasEvolucion}
                datos={filasEvolucion.map((f) => f.temp)} color="#e53935" unidad="°C" />
            </Grid>
            <Grid item xs={12} md={6}>
              <ChartCard title="Evolución de la humedad" categorias={categoriasEvolucion}
                datos={filasEvolucion.map((f) => f.humedad)} color="#1e88e5" unidad="%" />
            </Grid>

            <Grid item xs={12} md={4}>
              <ChartCard title="Temperatura · promedio diario" categorias={diasProm}
                datos={promediosDiarios.map((p) => p.temp_promedio)} color="#e53935" unidad="°C" />
            </Grid>
            <Grid item xs={12} md={4}>
              <ChartCard title="Humedad · promedio diario" categorias={diasProm}
                datos={promediosDiarios.map((p) => p.humedad_promedio)} color="#1e88e5" unidad="%" />
            </Grid>
            <Grid item xs={12} md={4}>
              <ChartCard title="Presión · promedio diario" categorias={diasProm}
                datos={promediosDiarios.map((p) => p.presion_promedio)} color="#8e24aa" unidad="hPa" />
            </Grid>

            <Grid item xs={12}>
              <HistorialTable filas={filasTabla} rpp={rpp} page={page}
                onPageChange={setPage} onRppChange={(v) => { setRpp(v); setPage(0); }} />
            </Grid>
          </Grid>

          <Typography variant="caption" color="text.secondary" sx={{ mt: 3, display: 'block' }}>
            Las lecturas se consultan sin autenticación (solo lectura). Registrar o modificar mediciones
            continúa requiriendo iniciar sesión y un JWT válido.
          </Typography>
        </Container>
      </Box>
    </Box>
  );
}
