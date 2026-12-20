import {
  Card, CardContent, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, Typography,
} from '@mui/material';
import { fmtFecha, fmtNum } from '../utils/formato.js';

/** Tabla de mediciones históricas con paginación. Recibe hasta `rpp + 1` filas para
 * detectar si existe una página siguiente (patrón de paginación por cursor del backend). */
export default function HistorialTable({ filas, rpp, page, onPageChange, onRppChange }) {
  const hayMas = filas.length > rpp;
  const filasMostradas = filas.slice(0, rpp);
  const count = page * rpp + filasMostradas.length;

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="subtitle1" fontWeight={600} gutterBottom>Historial de mediciones</Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>ID lectura</TableCell>
                <TableCell>ID dispositivo</TableCell>
                <TableCell>Fecha y hora</TableCell>
                <TableCell align="right">Temperatura (°C)</TableCell>
                <TableCell align="right">Humedad (%)</TableCell>
                <TableCell align="right">Presión (hPa)</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filasMostradas.map((f) => (
                <TableRow key={f.id} hover>
                  <TableCell>{f.id}</TableCell>
                  <TableCell>{f.id_sensor ?? '—'}</TableCell>
                  <TableCell>{fmtFecha(f.created_at)}</TableCell>
                  <TableCell align="right">{fmtNum(f.temp)}</TableCell>
                  <TableCell align="right">{fmtNum(f.humedad)}</TableCell>
                  <TableCell align="right">{fmtNum(f.presion)}</TableCell>
                </TableRow>
              ))}
              {filasMostradas.length === 0 && (
                <TableRow><TableCell colSpan={6} align="center">Sin mediciones en el rango seleccionado</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination component="div" rowsPerPageOptions={[10, 20, 50, 100]} rowsPerPage={rpp} page={page}
          count={count}
          labelDisplayedRows={({ from, to }) => `${from}–${to}`}
          slotProps={{ actions: { nextButton: { disabled: !hayMas } } }}
          onPageChange={(_, p) => onPageChange(p)}
          onRowsPerPageChange={(e) => onRppChange(+e.target.value)} />
      </CardContent>
    </Card>
  );
}
