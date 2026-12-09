const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { verifyToken, JWT_SECRET } = require('../middlewares/auth.middleware');

function createAuthRouter(pool) {
  const router = express.Router();

  // POST /api/auth/login - Autentica usuario y genera token JWT
  router.post('/login', async (req, res, next) => {
    try {
      const { correo, clave, rol } = req.body;

      if (!correo || !clave) {
        return res.status(400).json({
          status: 'error',
          message: 'Debe ingresar correo electrónico y contraseña.'
        });
      }

      const [rows] = await pool.query(
        'SELECT usuario_id, nombre, correo, password_hash, rol FROM usuarios WHERE correo = ? LIMIT 1',
        [String(correo).trim().toLowerCase()]
      );

      if (rows.length === 0) {
        return res.status(401).json({
          status: 'error',
          message: 'Credenciales inválidas: usuario no encontrado.'
        });
      }

      const user = rows[0];
      const passwordOk = await bcrypt.compare(String(clave), user.password_hash);
      if (!passwordOk) {
        return res.status(401).json({
          status: 'error',
          message: 'Credenciales inválidas: contraseña incorrecta.'
        });
      }

      if (rol && rol !== user.rol) {
        return res.status(403).json({
          status: 'error',
          message: `El usuario pertenece al rol ${user.rol}, no al rol ${rol} seleccionado.`
        });
      }

      const payload = {
        usuario_id: user.usuario_id,
        nombre: user.nombre,
        correo: user.correo,
        rol: user.rol
      };

      const token = jwt.sign(payload, JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '8h'
      });

      res.json({
        status: 'success',
        message: 'Autenticación exitosa.',
        token,
        user: payload
      });
    } catch (error) {
      next(error);
    }
  });

  // POST /api/auth/register - Registra un nuevo usuario con hash bcrypt
  router.post('/register', async (req, res, next) => {
    try {
      const { nombre, correo, clave, rol } = req.body;

      if (!nombre || !correo || !clave || String(clave).length < 8) {
        return res.status(400).json({
          status: 'error',
          message: 'Datos inválidos: nombre, correo y contraseña (mínimo 8 caracteres) son obligatorios.'
        });
      }

      const rolNormalizado = rol === 'ADMIN' ? 'ADMIN' : 'VENDEDOR';
      const correoLimpio = String(correo).trim().toLowerCase();

      const [existing] = await pool.query(
        'SELECT usuario_id FROM usuarios WHERE correo = ? LIMIT 1',
        [correoLimpio]
      );

      if (existing.length > 0) {
        return res.status(409).json({
          status: 'error',
          message: 'El correo electrónico ya se encuentra registrado.'
        });
      }

      const passwordHash = await bcrypt.hash(String(clave), 10);
      const [countRows] = await pool.query('SELECT COUNT(*) AS total FROM usuarios');
      const nextNum = Number(countRows[0].total || 0) + 1;
      const usuarioId = `USR-${String(nextNum).padStart(2, '0')}`;

      await pool.query(
        'INSERT INTO usuarios (usuario_id, nombre, correo, password_hash, rol) VALUES (?, ?, ?, ?, ?)',
        [usuarioId, String(nombre).trim(), correoLimpio, passwordHash, rolNormalizado]
      );

      res.status(201).json({
        status: 'success',
        message: 'Usuario registrado correctamente en nexaflow_db.',
        data: {
          usuario_id: usuarioId,
          nombre: String(nombre).trim(),
          correo: correoLimpio,
          rol: rolNormalizado
        }
      });
    } catch (error) {
      next(error);
    }
  });

  // GET /api/auth/me - Retorna la sesión actual validada por JWT
  router.get('/me', verifyToken, (req, res) => {
    res.json({ status: 'success', user: req.user });
  });

  return router;
}

module.exports = createAuthRouter;
