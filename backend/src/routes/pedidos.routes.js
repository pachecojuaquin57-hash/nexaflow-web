const express = require('express');
const { verifyToken, requireRole } = require('../middlewares/auth.middleware');

function createPedidosRouter(pool) {
  const router = express.Router();

  // GET /api/pedidos - Listar pedidos integrados con cliente y factura
  router.get('/', verifyToken, async (req, res, next) => {
    try {
      const [rows] = await pool.query(
        `SELECT p.id_pedido, p.codigo_orden, p.cliente_id, c.razon_social AS cliente_nombre,
                c.documento AS cliente_documento, p.usuario_id, p.metodo_pago,
                p.subtotal, p.iva, p.total, p.estado, p.fecha_registro,
                f.codigo_factura
         FROM pedidos p
         LEFT JOIN clientes c ON p.cliente_id = c.cliente_id
         LEFT JOIN facturas f ON p.id_pedido = f.id_pedido
         ORDER BY p.id_pedido DESC
         LIMIT 50`
      );
      res.json({ status: 'success', data: rows });
    } catch (error) {
      next(error);
    }
  });

  // GET /api/pedidos/:id - Obtener detalle completo de un pedido
  router.get('/:id', verifyToken, async (req, res, next) => {
    try {
      const idPedido = Number(req.params.id);
      if (!Number.isInteger(idPedido) || idPedido <= 0) {
        return res.status(400).json({ status: 'error', message: 'ID de pedido inválido.' });
      }

      const [pedidos] = await pool.query(
        `SELECT p.*, c.razon_social AS cliente_nombre, f.codigo_factura
         FROM pedidos p
         LEFT JOIN clientes c ON p.cliente_id = c.cliente_id
         LEFT JOIN facturas f ON p.id_pedido = f.id_pedido
         WHERE p.id_pedido = ? LIMIT 1`,
        [idPedido]
      );

      if (pedidos.length === 0) {
        return res.status(404).json({ status: 'error', message: 'Pedido no encontrado.' });
      }

      const [detalles] = await pool.query(
        `SELECT d.*, pr.nombre AS producto_nombre
         FROM detalle_pedidos d
         LEFT JOIN productos pr ON d.sku_producto = pr.sku
         WHERE d.id_pedido = ?`,
        [idPedido]
      );

      res.json({
        status: 'success',
        data: { ...pedidos[0], items: detalles }
      });
    } catch (error) {
      next(error);
    }
  });

  // POST /api/pedidos - Crear pedido, emitir factura y descontar inventario en transacción atómica
  router.post('/', verifyToken, requireRole('ADMIN', 'VENDEDOR'), async (req, res, next) => {
    const { codigo_orden, cliente_id, metodo_pago, items } = req.body;

    if (!cliente_id || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Datos incompletos: se requiere cliente_id y al menos un producto.'
      });
    }

    // Validar que cada ítem tenga SKU válido y cantidad entera positiva
    const itemsConsolidados = new Map();
    for (const item of items) {
      const sku = item && item.sku ? String(item.sku).trim().toUpperCase() : '';
      const cantidad = Number(item?.cantidad);

      if (!sku) {
        return res.status(400).json({
          status: 'error',
          message: 'Cada producto del pedido debe incluir un SKU válido.'
        });
      }
      if (!Number.isInteger(cantidad) || cantidad <= 0) {
        return res.status(400).json({
          status: 'error',
          message: `La cantidad para el producto ${sku} debe ser un número entero positivo mayor a 0.`
        });
      }

      itemsConsolidados.set(sku, (itemsConsolidados.get(sku) || 0) + cantidad);
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Verificar existencia del cliente en nexaflow_db
      const [clienteRows] = await connection.query(
        'SELECT cliente_id, razon_social FROM clientes WHERE cliente_id = ? LIMIT 1',
        [String(cliente_id).trim()]
      );
      if (clienteRows.length === 0) {
        throw { status: 404, message: `Cliente ${cliente_id} no encontrado en el sistema.` };
      }

      let subtotal = 0;
      const detallesValidados = [];
      const inventarioActualizado = [];

      for (const [sku, cantidad] of itemsConsolidados.entries()) {
        const [prodRows] = await connection.query(
          'SELECT sku, nombre, precio, stock FROM productos WHERE sku = ? FOR UPDATE',
          [sku]
        );

        if (prodRows.length === 0) {
          throw { status: 404, message: `Producto ${sku} no encontrado.` };
        }

        const prod = prodRows[0];
        if (prod.stock < cantidad) {
          throw {
            status: 400,
            message: `Stock insuficiente para completar la orden (${sku}: disponible ${prod.stock}, solicitado ${cantidad}).`
          };
        }

        // El precio unitario se toma SIEMPRE de la base de datos (nunca del cliente)
        const precioUnitarioDb = Number(prod.precio);
        const subtotalLinea = Math.round(precioUnitarioDb * cantidad);
        subtotal += subtotalLinea;

        const nuevoStock = prod.stock - cantidad;
        await connection.query(
          'UPDATE productos SET stock = ? WHERE sku = ?',
          [nuevoStock, sku]
        );

        detallesValidados.push({
          sku,
          cantidad,
          precio_unitario: precioUnitarioDb,
          subtotal_linea: subtotalLinea
        });

        inventarioActualizado.push({
          sku,
          stock_anterior: prod.stock,
          stock_actual: nuevoStock
        });
      }

      const iva = Math.round(subtotal * 0.19);
      const total = subtotal + iva;

      const [countRows] = await connection.query('SELECT COUNT(*) AS total FROM pedidos');
      const consecutivo = 47 + Number(countRows[0].total || 0) + 1;
      const codigoOrdenFinal = codigo_orden && String(codigo_orden).trim()
        ? String(codigo_orden).trim().toUpperCase()
        : `PED-2026-${String(consecutivo).padStart(4, '0')}`;
      const codigoFacturaFinal = `FAC-${String(consecutivo).padStart(4, '0')}`;

      const metodoPagoFinal = metodo_pago && String(metodo_pago).trim()
        ? String(metodo_pago).trim()
        : 'Transferencia';

      const [pedidoResult] = await connection.query(
        `INSERT INTO pedidos (codigo_orden, cliente_id, usuario_id, metodo_pago, subtotal, iva, total, estado)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'FACTURADO')`,
        [codigoOrdenFinal, clienteRows[0].cliente_id, req.user.usuario_id || 'USR-01', metodoPagoFinal, subtotal, iva, total]
      );

      const idPedido = pedidoResult.insertId;

      for (const det of detallesValidados) {
        await connection.query(
          `INSERT INTO detalle_pedidos (id_pedido, sku_producto, cantidad, precio_unitario, subtotal_linea)
           VALUES (?, ?, ?, ?, ?)`,
          [idPedido, det.sku, det.cantidad, det.precio_unitario, det.subtotal_linea]
        );
      }

      await connection.query(
        `INSERT INTO facturas (codigo_factura, id_pedido, subtotal, iva, total, estado)
         VALUES (?, ?, ?, ?, ?, 'EMITIDA')`,
        [codigoFacturaFinal, idPedido, subtotal, iva, total]
      );

      await connection.commit();

      res.status(201).json({
        status: 'success',
        code: 201,
        message: 'Pedido registrado, factura emitida y stock actualizado mediante transacción SQL.',
        data: {
          id_pedido: idPedido,
          codigo_orden: codigoOrdenFinal,
          codigo_factura: codigoFacturaFinal,
          cliente_id: clienteRows[0].cliente_id,
          subtotal,
          iva_19: iva,
          total_pagado: total,
          detalles: detallesValidados,
          inventario_actualizado: inventarioActualizado
        }
      });
    } catch (error) {
      await connection.rollback();
      if (error.status) {
        return res.status(error.status).json({ status: 'error', message: error.message });
      }
      next(error);
    } finally {
      connection.release();
    }
  });

  // PATCH /api/pedidos/:id/anular - Anula un pedido y restaura inventario (solo ADMIN)
  router.patch('/:id/anular', verifyToken, requireRole('ADMIN'), async (req, res, next) => {
    const idPedido = Number(req.params.id);
    if (!Number.isInteger(idPedido) || idPedido <= 0) {
      return res.status(400).json({ status: 'error', message: 'ID de pedido inválido.' });
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [pedidos] = await connection.query(
        'SELECT id_pedido, codigo_orden, estado FROM pedidos WHERE id_pedido = ? FOR UPDATE',
        [idPedido]
      );
      if (pedidos.length === 0) {
        throw { status: 404, message: 'Pedido no encontrado.' };
      }
      if (pedidos[0].estado === 'ANULADO') {
        throw { status: 400, message: 'El pedido ya se encuentra anulado.' };
      }

      const [detalles] = await connection.query(
        'SELECT sku_producto, cantidad FROM detalle_pedidos WHERE id_pedido = ?',
        [idPedido]
      );

      for (const det of detalles) {
        await connection.query(
          'UPDATE productos SET stock = stock + ? WHERE sku = ?',
          [det.cantidad, det.sku_producto]
        );
      }

      await connection.query('UPDATE pedidos SET estado = ? WHERE id_pedido = ?', ['ANULADO', idPedido]);
      await connection.query('UPDATE facturas SET estado = ? WHERE id_pedido = ?', ['ANULADA', idPedido]);

      await connection.commit();
      res.json({
        status: 'success',
        message: `Pedido ${pedidos[0].codigo_orden} anulado y stock restaurado.`
      });
    } catch (error) {
      await connection.rollback();
      if (error.status) {
        return res.status(error.status).json({ status: 'error', message: error.message });
      }
      next(error);
    } finally {
      connection.release();
    }
  });

  return router;
}

module.exports = createPedidosRouter;
