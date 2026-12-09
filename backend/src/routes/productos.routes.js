const express = require('express');
const { verifyToken, requireRole } = require('../middlewares/auth.middleware');

function createProductosRouter(pool) {
  const router = express.Router();

  // GET /api/productos - Lista el catálogo y existencias en tiempo real
  router.get('/', verifyToken, async (req, res, next) => {
    try {
      const q = req.query.q ? String(req.query.q).trim() : '';
      let rows;
      if (q) {
        const like = `%${q}%`;
        [rows] = await pool.query(
          'SELECT sku, nombre, categoria, precio, stock FROM productos WHERE sku LIKE ? OR nombre LIKE ? OR categoria LIKE ? ORDER BY sku ASC',
          [like, like, like]
        );
      } else {
        [rows] = await pool.query(
          'SELECT sku, nombre, categoria, precio, stock FROM productos ORDER BY sku ASC'
        );
      }
      res.json({ status: 'success', data: rows });
    } catch (error) {
      next(error);
    }
  });

  // POST /api/productos - Crea un producto en el inventario (solo ADMIN)
  router.post('/', verifyToken, requireRole('ADMIN'), async (req, res, next) => {
    try {
      const { sku, nombre, categoria, precio, stock } = req.body;
      const precioNum = Number(precio);
      const stockNum = Number(stock);

      if (!sku || !nombre || !categoria || !Number.isFinite(precioNum) || precioNum <= 0 || !Number.isInteger(stockNum) || stockNum < 0) {
        return res.status(400).json({
          status: 'error',
          message: 'Datos inválidos: sku, nombre, categoría, precio mayor a 0 y stock entero >= 0 son obligatorios.'
        });
      }

      const skuClean = String(sku).trim().toUpperCase();
      const [existing] = await pool.query('SELECT sku FROM productos WHERE sku = ? LIMIT 1', [skuClean]);
      if (existing.length > 0) {
        return res.status(409).json({
          status: 'error',
          message: `El producto con SKU ${skuClean} ya existe.`
        });
      }

      await pool.query(
        'INSERT INTO productos (sku, nombre, categoria, precio, stock) VALUES (?, ?, ?, ?, ?)',
        [skuClean, String(nombre).trim(), String(categoria).trim(), precioNum, stockNum]
      );

      res.status(201).json({
        status: 'success',
        message: 'Producto agregado al inventario.',
        data: { sku: skuClean, nombre: String(nombre).trim(), categoria: String(categoria).trim(), precio: precioNum, stock: stockNum }
      });
    } catch (error) {
      next(error);
    }
  });

  // PUT /api/productos/:sku - Actualiza precio o stock de un producto (solo ADMIN)
  router.put('/:sku', verifyToken, requireRole('ADMIN'), async (req, res, next) => {
    try {
      const skuClean = String(req.params.sku).trim().toUpperCase();
      const { nombre, categoria, precio, stock } = req.body;

      const [existing] = await pool.query('SELECT * FROM productos WHERE sku = ? LIMIT 1', [skuClean]);
      if (existing.length === 0) {
        return res.status(404).json({ status: 'error', message: `Producto ${skuClean} no encontrado.` });
      }

      const current = existing[0];
      const nuevoPrecio = precio !== undefined ? Number(precio) : Number(current.precio);
      const nuevoStock = stock !== undefined ? Number(stock) : Number(current.stock);

      if (!Number.isFinite(nuevoPrecio) || nuevoPrecio <= 0 || !Number.isInteger(nuevoStock) || nuevoStock < 0) {
        return res.status(400).json({
          status: 'error',
          message: 'Precio debe ser mayor a 0 y stock debe ser un entero >= 0.'
        });
      }

      await pool.query(
        'UPDATE productos SET nombre = ?, categoria = ?, precio = ?, stock = ? WHERE sku = ?',
        [
          nombre ? String(nombre).trim() : current.nombre,
          categoria ? String(categoria).trim() : current.categoria,
          nuevoPrecio,
          nuevoStock,
          skuClean
        ]
      );

      res.json({
        status: 'success',
        message: 'Producto actualizado correctamente.',
        data: {
          sku: skuClean,
          nombre: nombre ? String(nombre).trim() : current.nombre,
          categoria: categoria ? String(categoria).trim() : current.categoria,
          precio: nuevoPrecio,
          stock: nuevoStock
        }
      });
    } catch (error) {
      next(error);
    }
  });

  // DELETE /api/productos/:sku - Elimina un producto sin órdenes asociadas (solo ADMIN)
  router.delete('/:sku', verifyToken, requireRole('ADMIN'), async (req, res, next) => {
    try {
      const skuClean = String(req.params.sku).trim().toUpperCase();
      const [existing] = await pool.query('SELECT sku FROM productos WHERE sku = ? LIMIT 1', [skuClean]);
      if (existing.length === 0) {
        return res.status(404).json({ status: 'error', message: `Producto ${skuClean} no encontrado.` });
      }

      const [refs] = await pool.query('SELECT id_detalle FROM detalle_pedidos WHERE sku_producto = ? LIMIT 1', [skuClean]);
      if (refs.length > 0) {
        return res.status(409).json({
          status: 'error',
          message: `No se puede eliminar ${skuClean} porque tiene pedidos asociados.`
        });
      }

      await pool.query('DELETE FROM productos WHERE sku = ?', [skuClean]);
      res.json({ status: 'success', message: `Producto ${skuClean} eliminado.` });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = createProductosRouter;
