import { Button, Card, CardContent, MenuItem, Select, Stack, TextField } from '@mui/material';
import FilterAltOffIcon from '@mui/icons-material/FilterAltOff';

/** Identificación/selección del dispositivo + filtros por fecha + botón de limpiar. */
export default function FiltrosPanel({
  sensores, sensor, onSensorChange, desde, hasta, onDesdeChange, onHastaChange, onLimpiar,
}) {
  return (
    <Card variant="outlined" sx={{ mb: 3 }}>
      <CardContent>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ xs: 'stretch', md: 'center' }} useFlexGap flexWrap="wrap">
          <Select size="small" value={sensor} displayEmpty sx={{ minWidth: 220 }}
            onChange={(e) => onSensorChange(e.target.value)}>
            {sensores.length === 0 && <MenuItem value="" disabled>Sin dispositivos disponibles</MenuItem>}
            {sensores.map((s) => (
              <MenuItem key={s.id_sensor} value={s.id_sensor}>Dispositivo {s.id_sensor}</MenuItem>
            ))}
          </Select>
          <TextField size="small" type="date" label="Desde" value={desde} InputLabelProps={{ shrink: true }}
            onChange={(e) => onDesdeChange(e.target.value)} />
          <TextField size="small" type="date" label="Hasta" value={hasta} InputLabelProps={{ shrink: true }}
            onChange={(e) => onHastaChange(e.target.value)} />
          <Button size="small" startIcon={<FilterAltOffIcon />} onClick={onLimpiar}>Limpiar filtros</Button>
        </Stack>
      </CardContent>
    </Card>
  );
}
