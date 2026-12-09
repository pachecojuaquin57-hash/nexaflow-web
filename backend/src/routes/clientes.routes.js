const express = require('express');
const { verifyToken, requireRole } = require('../middlewares/auth.middleware');

function createClientesRouter(pool) {
  const router = express.Router();

  // GET /api/clientes - Lista o filtra clientes por NIT/C.C. o razón social
  router.get('/', verifyToken, async (req, res, next) => {
    try {
      const q = req.query.q ? String(req.query.q).trim() : '';
      let rows;
      if (q) {
        const like = `%${q}%`;
        [rows] = await pool.query(
          'SELECT cliente_id, documento, razon_social, correo, telefono FROM clientes WHERE documento LIKE ? OR razon_social LIKE ? OR cliente_id LIKE ? ORDER BY cliente_id ASC',
          [like, like, like]
        );
      } else {
        [rows] = await pool.query(
          'SELECT cliente_id, documento, razon_social, correo, telefono FROM clientes ORDER BY cliente_id ASC'
        );
      }
      res.json({ status: 'success', data: rows });
    } catch (error) {
      next(error);
    }
  });

  // POST /api/clientes - Registra un nuevo cliente (ADMIN o VENDEDOR)
  router.post('/', verifyToken, requireRole('ADMIN', 'VENDEDOR'), async (req, res, next) => {
    try {
      const { documento, razon_social, correo, telefono } = req.body;

      if (!documento || !razon_social) {
        return res.status(400).json({
          status: 'error',
          message: 'El documento (NIT/C.C.) y la razón social son obligatorios.'
        });
      }

      const [existing] = await pool.query(
        'SELECT cliente_id FROM clientes WHERE documento = ? LIMIT 1',
        [String(documento).trim()]
      );
      if (existing.length > 0) {
        return res.status(409).json({
          status: 'error',
          message: 'Ya existe un cliente registrado con ese documento/NIT.'
        });
      }

      const [countRows] = await pool.query('SELECT COUNT(*) AS total FROM clientes');
      const nextNum = Number(countRows[0].total || 0) + 1;
      const clienteId = `CLI-${String(nextNum).padStart(2, '0')}`;

      await pool.query(
        'INSERT INTO clientes (cliente_id, documento, razon_social, correo, telefono) VALUES (?, ?, ?, ?, ?)',
        [
          clienteId,
          String(documento).trim(),
          String(razon_social).trim(),
          correo ? String(correo).trim() : null,
          telefono ? String(telefono).trim() : null
        ]
      );

      res.status(201).json({
        status: 'success',
        message: 'Cliente registrado correctamente.',
        data: {
          cliente_id: clienteId,
          documento: String(documento).trim(),
          razon_social: String(razon_social).trim(),
          correo: correo ? String(correo).trim() : null,
          telefono: telefono ? String(telefono).trim() : null
        }
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = createClientesRouter;
