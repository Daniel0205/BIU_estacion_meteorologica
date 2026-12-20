import React from 'react';
import { createRoot } from 'react-dom/client';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import App from './App.jsx';

const theme = createTheme({ palette: { mode: 'light', background: { default: '#f5f7fb' } }, shape: { borderRadius: 10 } });

createRoot(document.getElementById('root')).render(
  <ThemeProvider theme={theme}><CssBaseline /><App /></ThemeProvider>
);
