// Barra superior con actualización manual y automática (adaptada de la plantilla MUI Dashboard).
import { AppBar, CircularProgress, FormControlLabel, IconButton, Switch, Toolbar, Tooltip, Typography } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import RefreshIcon from '@mui/icons-material/Refresh';
import { DRAWER_WIDTH } from './Sidebar.jsx';

export default function Topbar({ onMenuClick, loading, onRefresh, autoRefresh, onToggleAutoRefresh, intervaloSeg, ultimaActualizacion }) {
  return (
    <AppBar position="fixed" color="inherit" elevation={0}
      sx={{
        borderBottom: 1, borderColor: 'divider',
        width: { md: `calc(100% - ${DRAWER_WIDTH}px)` }, ml: { md: `${DRAWER_WIDTH}px` },
      }}>
      <Toolbar sx={{ gap: 1 }}>
        <IconButton edge="start" onClick={onMenuClick} sx={{ display: { md: 'none' }, mr: 1 }} aria-label="Abrir menú">
          <MenuIcon />
        </IconButton>
        <Typography variant="h6" sx={{ flexGrow: 1 }} noWrap>
          Estación Meteorológica · Broward International University (BIU University)
        </Typography>
        {loading && <CircularProgress size={22} sx={{ mr: 1 }} />}
        <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' }, mr: 1 }}>
          {ultimaActualizacion ? `Actualizado ${ultimaActualizacion.toLocaleTimeString('es-CO')}` : ''}
        </Typography>
        <FormControlLabel
          sx={{ mr: 0 }}
          control={<Switch size="small" checked={autoRefresh} onChange={onToggleAutoRefresh} />}
          label={<Typography variant="caption" noWrap>Auto ({intervaloSeg}s)</Typography>}
        />
        <Tooltip title="Actualizar ahora">
          <IconButton onClick={onRefresh} aria-label="Actualizar"><RefreshIcon /></IconButton>
        </Tooltip>
      </Toolbar>
    </AppBar>
  );
}
