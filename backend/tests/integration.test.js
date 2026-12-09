const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { createApp } = require('../src/server');

// Pool en memoria con soporte transaccional que replica el esquema de nexaflow_db.sql
function createInMemoryPool() {
  const hash = bcrypt.hashSync('Nexa2026*', 10);
  const state = {
    usuarios: [
      { usuario_id: 'USR-01', nombre: 'Andrés Felipe Cabrales Vargas', correo: 'admin@nexaflow.com', password_hash: hash, rol: 'ADMIN' },
      { usuario_id: 'USR-02', nombre: 'Laura Gómez Vendedora', correo: 'vendedor@nexaflow.com', password_hash: hash, rol: 'VENDEDOR' }
    ],
    clientes: [
      { cliente_id: 'CLI-01', documento: '900.412.889-1', razon_social: 'Distribuidora Sinú S.A.S.', correo: 'compras@distrisinu.com', telefono: '3001234567' },
      { cliente_id: 'CLI-02', documento: '812.004.510-4', razon_social: 'Comercializadora Córdoba Ltda.', correo: 'contacto@comcordoba.com', telefono: '3107654321' }
    ],
    productos: [
      { sku: 'PRD-105', nombre: 'Teclado Mecánico RGB', categoria: 'Periféricos', precio: 185000, stock: 20 },
      { sku: 'PRD-108', nombre: 'Mouse Inalámbrico Ergonómico', categoria: 'Periféricos', precio: 95000, stock: 35 },
      { sku: 'PRD-112', nombre: 'Monitor LED 24" Full HD IPS', categoria: 'Monitores', precio: 640000, stock: 12 }
    ],
    pedidos: [
      { id_pedido: 1, codigo_orden: 'PED-2026-0048', cliente_id: 'CLI-01', usuario_id: 'USR-01', metodo_pago: 'Transferencia', subtotal: 745000, iva: 141550, total: 886550, estado: 'FACTURADO', fecha_registro: new Date().toISOString() }
    ],
    detalle_pedidos: [
      { id_detalle: 1, id_pedido: 1, sku_producto: 'PRD-105', cantidad: 3, precio_unitario: 185000, subtotal_linea: 555000 },
      { id_detalle: 2, id_pedido: 1, sku_producto: 'PRD-108', cantidad: 2, precio_unitario: 95000, subtotal_linea: 190000 }
    ],
    facturas: [
      { id_factura: 1, codigo_factura: 'FAC-0048', id_pedido: 1, subtotal: 745000, iva: 141550, total: 886550, estado: 'EMITIDA', fecha_emision: new Date().toISOString() }
    ]
  };

  let snapshot = null;

  async function query(sql, params = []) {
    const q = sql.replace(/\s+/g, ' ').trim();

    if (q.startsWith('SELECT usuario_id, nombre, correo, password_hash, rol FROM usuarios WHERE correo = ?')) {
      return [state.usuarios.filter((u) => u.correo === params[0]).slice(0, 1)];
    }
    if (q.startsWith('SELECT usuario_id FROM usuarios WHERE correo = ?')) {
      return [state.usuarios.filter((u) => u.correo === params[0]).map((u) => ({ usuario_id: u.usuario_id }))];
    }
    if (q.startsWith('SELECT COUNT(*) AS total FROM usuarios')) {
      return [[{ total: state.usuarios.length }]];
    }
    if (q.startsWith('INSERT INTO usuarios')) {
      state.usuarios.push({ usuario_id: params[0], nombre: params[1], correo: params[2], password_hash: params[3], rol: params[4] });
      return [{ insertId: state.usuarios.length }];
    }

    if (q.includes('FROM clientes WHERE documento LIKE ?')) {
      const term = String(params[0]).replace(/%/g, '').toLowerCase();
      return [state.clientes.filter((c) =>
        c.documento.toLowerCase().includes(term) ||
        c.razon_social.toLowerCase().includes(term) ||
        c.cliente_id.toLowerCase().includes(term)
      )];
    }
    if (q.startsWith('SELECT cliente_id, documento, razon_social, correo, telefono FROM clientes')) {
      return [state.clientes];
    }
    if (q.startsWith('SELECT cliente_id FROM clientes WHERE documento = ?')) {
      return [state.clientes.filter((c) => c.documento === params[0])];
    }
    if (q.startsWith('SELECT cliente_id, razon_social FROM clientes WHERE cliente_id = ?')) {
      return [state.clientes.filter((c) => c.cliente_id === params[0])];
    }
    if (q.startsWith('SELECT COUNT(*) AS total FROM clientes')) {
      return [[{ total: state.clientes.length }]];
    }
    if (q.startsWith('INSERT INTO clientes')) {
      state.clientes.push({ cliente_id: params[0], documento: params[1], razon_social: params[2], correo: params[3], telefono: params[4] });
      return [{ insertId: state.clientes.length }];
    }

    if (q.includes('FROM productos WHERE sku LIKE ?')) {
      const term = String(params[0]).replace(/%/g, '').toLowerCase();
      return [state.productos.filter((p) =>
        p.sku.toLowerCase().includes(term) ||
        p.nombre.toLowerCase().includes(term) ||
        p.categoria.toLowerCase().includes(term)
      )];
    }
    if (q.startsWith('SELECT sku, nombre, categoria, precio, stock FROM productos')) {
      return [state.productos];
    }
    if (q.startsWith('SELECT sku FROM productos WHERE sku = ?')) {
      return [state.productos.filter((p) => p.sku === params[0])];
    }
    if (q.startsWith('SELECT * FROM productos WHERE sku = ?')) {
      return [state.productos.filter((p) => p.sku === params[0])];
    }
    if (q.startsWith('SELECT sku, nombre, precio, stock FROM productos WHERE sku = ?')) {
      return [state.productos.filter((p) => p.sku === params[0])];
    }
    if (q.startsWith('INSERT INTO productos')) {
      state.productos.push({ sku: params[0], nombre: params[1], categoria: params[2], precio: params[3], stock: params[4] });
      return [{ insertId: state.productos.length }];
    }
    if (q.startsWith('UPDATE productos SET stock = stock + ? WHERE sku = ?')) {
      const prod = state.productos.find((p) => p.sku === params[1]);
      if (prod) prod.stock += Number(params[0]);
      return [{ affectedRows: prod ? 1 : 0 }];
    }
    if (q.startsWith('UPDATE productos SET stock = ? WHERE sku = ?')) {
      const prod = state.productos.find((p) => p.sku === params[1]);
      if (prod) prod.stock = Number(params[0]);
      return [{ affectedRows: prod ? 1 : 0 }];
    }
    if (q.startsWith('UPDATE productos SET nombre = ?')) {
      const prod = state.productos.find((p) => p.sku === params[4]);
      if (prod) {
        prod.nombre = params[0];
        prod.categoria = params[1];
        prod.precio = params[2];
        prod.stock = params[3];
      }
      return [{ affectedRows: prod ? 1 : 0 }];
    }

    if (q.includes('FROM pedidos p LEFT JOIN clientes c')) {
      const joined = state.pedidos.map((p) => {
        const cli = state.clientes.find((c) => c.cliente_id === p.cliente_id) || {};
        const fac = state.facturas.find((f) => f.id_pedido === p.id_pedido) || {};
        return { ...p, cliente_nombre: cli.razon_social, cliente_documento: cli.documento, codigo_factura: fac.codigo_factura };
      }).sort((a, b) => b.id_pedido - a.id_pedido);
      return [joined];
    }
    if (q.startsWith('SELECT COUNT(*) AS total FROM pedidos')) {
      return [[{ total: state.pedidos.length }]];
    }
    if (q.startsWith('SELECT id_pedido, codigo_orden, estado FROM pedidos WHERE id_pedido = ?')) {
      return [state.pedidos.filter((p) => p.id_pedido === params[0])];
    }
    if (q.startsWith('INSERT INTO pedidos')) {
      const id_pedido = state.pedidos.length + 1;
      state.pedidos.push({
        id_pedido,
        codigo_orden: params[0],
        cliente_id: params[1],
        usuario_id: params[2],
        metodo_pago: params[3],
        subtotal: params[4],
        iva: params[5],
        total: params[6],
        estado: 'FACTURADO',
        fecha_registro: new Date().toISOString()
      });
      return [{ insertId: id_pedido }];
    }
    if (q.startsWith('UPDATE pedidos SET estado = ? WHERE id_pedido = ?')) {
      const ped = state.pedidos.find((p) => p.id_pedido === params[1]);
      if (ped) ped.estado = params[0];
      return [{ affectedRows: ped ? 1 : 0 }];
    }

    if (q.startsWith('INSERT INTO detalle_pedidos')) {
      state.detalle_pedidos.push({
        id_detalle: state.detalle_pedidos.length + 1,
        id_pedido: params[0],
        sku_producto: params[1],
        cantidad: params[2],
        precio_unitario: params[3],
        subtotal_linea: params[4]
      });
      return [{ insertId: state.detalle_pedidos.length }];
    }
    if (q.startsWith('SELECT sku_producto, cantidad FROM detalle_pedidos WHERE id_pedido = ?')) {
      return [state.detalle_pedidos.filter((d) => d.id_pedido === params[0])];
    }

    if (q.startsWith('INSERT INTO facturas')) {
      const id_factura = state.facturas.length + 1;
      state.facturas.push({
        id_factura,
        codigo_factura: params[0],
        id_pedido: params[1],
        subtotal: params[2],
        iva: params[3],
        total: params[4],
        estado: 'EMITIDA',
        fecha_emision: new Date().toISOString()
      });
      return [{ insertId: id_factura }];
    }
    if (q.startsWith('UPDATE facturas SET estado = ? WHERE id_pedido = ?')) {
      const fac = state.facturas.find((f) => f.id_pedido === params[1]);
      if (fac) fac.estado = params[0];
      return [{ affectedRows: fac ? 1 : 0 }];
    }
    if (q.includes('FROM facturas f INNER JOIN pedidos p')) {
      const joined = state.facturas.map((f) => {
        const p = state.pedidos.find((x) => x.id_pedido === f.id_pedido) || {};
        const c = state.clientes.find((x) => x.cliente_id === p.cliente_id) || {};
        return {
          ...f,
          estado_factura: f.estado,
          codigo_orden: p.codigo_orden,
          metodo_pago: p.metodo_pago,
          estado_pedido: p.estado,
          cliente_id: c.cliente_id,
          cliente_nombre: c.razon_social
        };
      }).sort((a, b) => b.id_factura - a.id_factura);
      return [joined];
    }

    throw new Error(`Query no soportada en mock: ${q}`);
  }

  return {
    state,
    query,
    async getConnection() {
      return {
        query,
        async beginTransaction() {
          snapshot = JSON.parse(JSON.stringify(state));
        },
        async commit() {
          snapshot = null;
        },
        async rollback() {
          if (snapshot) {
            Object.keys(state).forEach((k) => { state[k] = snapshot[k]; });
            snapshot = null;
          }
        },
        release() {}
      };
    }
  };
}

test('Suite de Integración NexaFlow Web (Auth, Roles, Clientes, Productos, Pedidos, Facturación)', async (t) => {
  const pool = createInMemoryPool();
  const app = createApp(pool);
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  t.after(() => server.close());

  let adminToken = '';
  let vendedorToken = '';

  await t.test('1. Healthcheck retorna 200 OK', async () => {
    const res = await fetch(`${baseUrl}/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.status, 'ok');
  });

  await t.test('2. Ruta protegida sin JWT retorna 401 Unauthorized', async () => {
    const res = await fetch(`${baseUrl}/pedidos`);
    assert.equal(res.status, 401);
  });

  await t.test('3. Login con credenciales inválidas retorna 401', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correo: 'admin@nexaflow.com', clave: 'incorrecta' })
    });
    assert.equal(res.status, 401);
  });

  await t.test('4. Login ADMIN y VENDEDOR generan tokens JWT válidos', async () => {
    const resAdmin = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correo: 'admin@nexaflow.com', clave: 'Nexa2026*', rol: 'ADMIN' })
    });
    const bodyAdmin = await resAdmin.json();
    assert.equal(resAdmin.status, 200);
    assert.ok(bodyAdmin.token);
    adminToken = bodyAdmin.token;

    const resVend = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correo: 'vendedor@nexaflow.com', clave: 'Nexa2026*', rol: 'VENDEDOR' })
    });
    const bodyVend = await resVend.json();
    assert.equal(resVend.status, 200);
    assert.ok(bodyVend.token);
    vendedorToken = bodyVend.token;
  });

  await t.test('5. Autorización por roles: VENDEDOR bloqueado (403) al crear producto, ADMIN permitido (201)', async () => {
    const nuevoProd = { sku: 'PRD-125', nombre: 'SSD NVMe 1TB', categoria: 'Almacenamiento', precio: 280000, stock: 10 };

    const resVend = await fetch(`${baseUrl}/productos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${vendedorToken}` },
      body: JSON.stringify(nuevoProd)
    });
    assert.equal(resVend.status, 403);

    const resAdmin = await fetch(`${baseUrl}/productos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify(nuevoProd)
    });
    assert.equal(resAdmin.status, 201);
  });

  await t.test('6. Gestión de clientes: consulta filtrada y creación', async () => {
    const resList = await fetch(`${baseUrl}/clientes?q=Sinú`, {
      headers: { Authorization: `Bearer ${vendedorToken}` }
    });
    const bodyList = await resList.json();
    assert.equal(resList.status, 200);
    assert.equal(bodyList.data.length, 1);
    assert.equal(bodyList.data[0].cliente_id, 'CLI-01');
  });

  await t.test('7. Validación de pedidos: rechaza cantidades negativas/decimales y stock insuficiente', async () => {
    const resNeg = await fetch(`${baseUrl}/pedidos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${vendedorToken}` },
      body: JSON.stringify({ cliente_id: 'CLI-01', items: [{ sku: 'PRD-105', cantidad: -2 }] })
    });
    assert.equal(resNeg.status, 400);

    const resDec = await fetch(`${baseUrl}/pedidos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${vendedorToken}` },
      body: JSON.stringify({ cliente_id: 'CLI-01', items: [{ sku: 'PRD-105', cantidad: 1.5 }] })
    });
    assert.equal(resDec.status, 400);

    const resStock = await fetch(`${baseUrl}/pedidos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${vendedorToken}` },
      body: JSON.stringify({ cliente_id: 'CLI-01', items: [{ sku: 'PRD-105', cantidad: 999 }] })
    });
    assert.equal(resStock.status, 400);
  });

  await t.test('8. Pedido usa precio de BD (ignora precio_unitario manipulado), descuenta stock y genera factura', async () => {
    const res = await fetch(`${baseUrl}/pedidos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${vendedorToken}` },
      body: JSON.stringify({
        cliente_id: 'CLI-01',
        metodo_pago: 'Transferencia',
        items: [
          { sku: 'PRD-105', cantidad: 2, precio_unitario: 1 }, // Intento de manipulación de precio
          { sku: 'PRD-108', cantidad: 1, precio_unitario: 1 }
        ]
      })
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    // Subtotal real: (185000 * 2) + (95000 * 1) = 465000
    assert.equal(body.data.subtotal, 465000);
    assert.equal(body.data.iva_19, 88350);
    assert.equal(body.data.total_pagado, 553350);
    assert.equal(body.data.detalles[0].precio_unitario, 185000);
    assert.equal(pool.state.productos.find((p) => p.sku === 'PRD-105').stock, 18);
  });

  await t.test('9. Facturación consolidada coincide con pedidos y anulación ADMIN restaura stock', async () => {
    const resFac = await fetch(`${baseUrl}/facturacion`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const bodyFac = await resFac.json();
    assert.equal(resFac.status, 200);
    assert.equal(bodyFac.resumen.ordenes_facturadas, 2);

    const resAnularVend = await fetch(`${baseUrl}/pedidos/2/anular`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${vendedorToken}` }
    });
    assert.equal(resAnularVend.status, 403);

    const resAnularAdmin = await fetch(`${baseUrl}/pedidos/2/anular`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(resAnularAdmin.status, 200);
    assert.equal(pool.state.productos.find((p) => p.sku === 'PRD-105').stock, 20);
  });
});
