const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { verifyToken } = require('../middlewares/auth.middleware');

// Listar pedidos integrados
router.get('/', verifyToken, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM pedidos ORDER BY id_pedido DESC LIMIT 50'
    );
    res.json({ status: 'success', data: rows });
  } catch (error) {
    next(error);
  }
});

// Crear pedido y descontar inventario en transacción atómica
router.post('/', verifyToken, async (req, res, next) => {
  const { codigo_orden, cliente_id, metodo_pago, items } = req.body;

  if (!cliente_id || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      status: 'error',
      message: 'Datos incompletos: se requiere cliente_id y al menos un producto.'
    });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    let subtotal = 0;
    const inventarioActualizado = [];

    for (const item of items) {
      const [prodRows] = await connection.query(
        'SELECT sku, precio, stock FROM productos WHERE sku = ? FOR UPDATE',
        [item.sku]
      );

      if (prodRows.length === 0) {
        throw { status: 404, message: `Producto ${item.sku} no encontrado.` };
      }

      const prod = prodRows[0];
      if (prod.stock < item.cantidad) {
        throw {
          status: 400,
          message: `Stock insuficiente para completar la orden (${item.sku}: disponible ${prod.stock}).`
        };
      }

      subtotal += Number(prod.precio) * Number(item.cantidad);
      const nuevoStock = prod.stock - Number(item.cantidad);

      await connection.query(
        'UPDATE productos SET stock = ? WHERE sku = ?',
        [nuevoStock, item.sku]
      );

      inventarioActualizado.push({
        sku: item.sku,
        stock_anterior: prod.stock,
        stock_actual: nuevoStock
      });
    }

    const iva = Math.round(subtotal * 0.19);
    const total = subtotal + iva;

    const [pedidoResult] = await connection.query(
      `INSERT INTO pedidos (codigo_orden, cliente_id, usuario_id, metodo_pago, subtotal, iva, total, estado)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'FACTURADO')`,
      [codigo_orden, cliente_id, req.user.usuario_id || 'USR-01', metodo_pago, subtotal, iva, total]
    );

    const idPedido = pedidoResult.insertId;

    for (const item of items) {
      const subtotalLinea = Number(item.precio_unitario) * Number(item.cantidad);
      await connection.query(
        `INSERT INTO detalle_pedidos (id_pedido, sku_producto, cantidad, precio_unitario, subtotal_linea)
         VALUES (?, ?, ?, ?, ?)`,
        [idPedido, item.sku, item.cantidad, item.precio_unitario, subtotalLinea]
      );
    }

    await connection.commit();

    res.status(201).json({
      status: 'success',
      code: 201,
      message: 'Pedido registrado y stock actualizado mediante transacción SQL',
      data: {
        id_pedido: idPedido,
        codigo_orden,
        subtotal,
        iva_19: iva,
        total_pagado: total,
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

module.exports = router;
