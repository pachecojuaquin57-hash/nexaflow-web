const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const defaultPool = require('./config/db');
const createAuthRouter = require('./routes/auth.routes');
const createClientesRouter = require('./routes/clientes.routes');
const createProductosRouter = require('./routes/productos.routes');
const createPedidosRouter = require('./routes/pedidos.routes');
const createFacturacionRouter = require('./routes/facturacion.routes');

function createApp(dbPool = defaultPool) {
  const app = express();

  const allowedOrigins = [
    process.env.FRONTEND_URL || 'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://127.0.0.1:3000'
  ];

  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, true);
    }
  }));
  app.use(express.json());

  // Servir interfaz web estática desde Express para despliegue unificado
  app.use(express.static(path.join(__dirname, '../../frontend')));

  // Rutas integradas de todos los módulos
  app.use('/api/auth', createAuthRouter(dbPool));
  app.use('/api/clientes', createClientesRouter(dbPool));
  app.use('/api/productos', createProductosRouter(dbPool));
  app.use('/api/pedidos', createPedidosRouter(dbPool));
  app.use('/api/facturacion', createFacturacionRouter(dbPool));

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'NexaFlow API',
      version: '1.1.0-integracion',
      database: 'MySQL (nexaflow_db)'
    });
  });

  // Manejador global de errores
  app.use((err, req, res, next) => {
    console.error('[ERROR]', err);
    res.status(500).json({
      status: 'error',
      message: 'Error interno del servidor al procesar la solicitud.'
    });
  });

  return app;
}

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`Servidor NexaFlow API escuchando en http://localhost:${PORT}`);
  });
}

module.exports = { createApp };
