// Barra lateral de navegación, adaptada de la plantilla MUI Dashboard
// (https://mui.com/material-ui/getting-started/templates/dashboard/, MIT License).
import { Box, Divider, Drawer, Link, List, ListItemButton, ListItemIcon, ListItemText, Toolbar, Typography } from '@mui/material';
import SpaceDashboardIcon from '@mui/icons-material/SpaceDashboard';
import CloudIcon from '@mui/icons-material/Cloud';

export const DRAWER_WIDTH = 240;

function Contenido() {
  return (
    <Box sx={{ width: DRAWER_WIDTH, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar sx={{ gap: 1 }}>
        <CloudIcon color="primary" />
        <Typography variant="subtitle1" fontWeight={700} noWrap>BIU Meteorológica</Typography>
      </Toolbar>
      <Divider />
      <List>
        <ListItemButton selected>
          <ListItemIcon><SpaceDashboardIcon /></ListItemIcon>
          <ListItemText primary="Panel general" />
        </ListItemButton>
      </List>
      <Box sx={{ mt: 'auto', p: 2 }}>
        <Typography variant="caption" color="text.secondary" display="block">
          Plantilla adaptada de{' '}
          <Link href="https://mui.com/material-ui/getting-started/templates/dashboard/" target="_blank" rel="noreferrer">
            MUI Dashboard
          </Link>{' '}
          (MIT License).
        </Typography>
      </Box>
    </Box>
  );
}

export default function Sidebar({ mobileOpen, onClose }) {
  return (
    <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
      {/* Drawer temporal para móvil */}
      <Drawer variant="temporary" open={mobileOpen} onClose={onClose} ModalProps={{ keepMounted: true }}
        sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' } }}>
        <Contenido />
      </Drawer>
      {/* Drawer permanente para escritorio */}
      <Drawer variant="permanent" open
        sx={{ display: { xs: 'none', md: 'block' }, '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' } }}>
        <Contenido />
      </Drawer>
    </Box>
  );
}
