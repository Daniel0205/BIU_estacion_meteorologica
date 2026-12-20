import { Box, Card, CardContent, Stack, Typography } from '@mui/material';

export default function StatCard({ title, value, icon, color }) {
  return (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" color="text.secondary">{title}</Typography>
            <Typography variant="h5" fontWeight={600} noWrap title={value}>{value}</Typography>
          </Box>
          <Box sx={{ color, bgcolor: color + '22', p: 1.5, borderRadius: 2, display: 'flex' }}>{icon}</Box>
        </Stack>
      </CardContent>
    </Card>
  );
}
