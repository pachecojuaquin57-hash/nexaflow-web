const express = require('express');
const { verifyToken } = require('../middlewares/auth.middleware');

function createFacturacionRouter(pool) {
  const router = express.Router();

  // GET /api/facturacion - Consulta facturas consolidadas y métricas reales
  router.get('/', verifyToken, async (req, res, next) => {
    try {
      const [rows] = await pool.query(
        `SELECT f.id_factura, f.codigo_factura, f.id_pedido, f.subtotal, f.iva, f.total,
                f.estado AS estado_factura, f.fecha_emision,
                p.codigo_orden, p.metodo_pago, p.estado AS estado_pedido,
                c.cliente_id, c.razon_social AS cliente_nombre
         FROM facturas f
         INNER JOIN pedidos p ON f.id_pedido = p.id_pedido
         INNER JOIN clientes c ON p.cliente_id = c.cliente_id
         ORDER BY f.id_factura DESC`
      );

      let ventasConsolidadas = 0;
      let ivaGenerado = 0;
      let ordenesFacturadas = 0;

      for (const row of rows) {
        if (row.estado_pedido !== 'ANULADO') {
          ventasConsolidadas += Number(row.total);
          ivaGenerado += Number(row.iva);
        }
        if (row.estado_pedido === 'FACTURADO') {
          ordenesFacturadas += 1;
        }
      }

      const ultimoComprobante = rows.length > 0 ? rows[0].codigo_factura : 'N/A';

      res.json({
        status: 'success',
        resumen: {
          ventas_consolidadas: ventasConsolidadas,
          ordenes_facturadas: ordenesFacturadas,
          iva_generado: ivaGenerado,
          ultimo_comprobante: ultimoComprobante
        },
        data: rows
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = createFacturacionRouter;
