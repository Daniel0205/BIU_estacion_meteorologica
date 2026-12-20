import { Card, CardContent, Typography } from '@mui/material';
import { LineChart } from '@mui/x-charts/LineChart';

/** Tarjeta de gráfico de línea reutilizable: se usa tanto para la evolución de
 * mediciones crudas como para los promedios diarios. */
export default function ChartCard({ title, categorias, datos, color, unidad }) {
  return (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="subtitle1" fontWeight={600} gutterBottom>{title}</Typography>
        {categorias.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
            Sin datos en el rango seleccionado
          </Typography>
        ) : (
          <LineChart
            height={260}
            xAxis={[{ scaleType: 'point', data: categorias, label: 'Fecha / hora' }]}
            yAxis={[{ label: unidad }]}
            series={[{ data: datos, color, label: unidad, connectNulls: true, showMark: categorias.length < 40 }]}
            slotProps={{ legend: { hidden: true } }}
            margin={{ left: 56, right: 20, top: 16, bottom: 40 }}
          />
        )}
      </CardContent>
    </Card>
  );
}
