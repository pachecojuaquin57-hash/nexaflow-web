const express = require('express');
const cors = require('cors');
require('dotenv').config();

const pedidosRoutes = require('./routes/pedidos.routes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173'
}));
app.use(express.json());

// Rutas integradas
app.use('/api/pedidos', pedidosRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'NexaFlow API', version: '1.0.0-integracion' });
});

// Manejador global de errores
app.use((err, req, res, next) => {
  console.error('[ERROR]', err);
  res.status(500).json({
    status: 'error',
    message: 'Error interno del servidor al procesar la solicitud.'
  });
});

app.listen(PORT, () => {
  console.log(`Servidor NexaFlow API escuchando en http://localhost:${PORT}`);
});
