// Script de inicialización de la base de datos NoSQL - NexaFlow Web
// Evidencia: GA6_220501096_AA2_EV02_ITC

use('nexaflow_db');

// 1. Colección usuarios
db.createCollection('usuarios', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      title: 'Usuario',
      required: ['nombre', 'correo', 'passwordHash', 'rol', 'estado', 'fechaRegistro'],
      additionalProperties: false,
      properties: {
        _id: { bsonType: 'objectId' },
        nombre: { bsonType: 'string', minLength: 3, maxLength: 100 },
        correo: { bsonType: 'string', pattern: '^.+@.+\\..+$', maxLength: 120 },
        passwordHash: { bsonType: 'string', minLength: 20 },
        rol: { enum: ['ADMIN', 'VENDEDOR'] },
        estado: { enum: ['Activo', 'Inactivo'] },
        fechaRegistro: { bsonType: 'date' }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
});
db.usuarios.createIndex({ correo: 1 }, { unique: true, name: 'uq_usuario_correo' });

// 2. Colección clientes
db.createCollection('clientes', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      title: 'Cliente',
      required: ['codigoCliente', 'documento', 'razonSocial', 'correo', 'fechaRegistro'],
      additionalProperties: false,
      properties: {
        _id: { bsonType: 'objectId' },
        codigoCliente: { bsonType: 'string', pattern: '^CLI-[0-9]{2,6}$' },
        documento: { bsonType: 'string', minLength: 5, maxLength: 25 },
        razonSocial: { bsonType: 'string', minLength: 3, maxLength: 150 },
        correo: { bsonType: 'string', pattern: '^.+@.+\\..+$', maxLength: 120 },
        telefono: { bsonType: 'string', maxLength: 20 },
        fechaRegistro: { bsonType: 'date' }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
});
db.clientes.createIndex({ codigoCliente: 1 }, { unique: true, name: 'uq_cliente_codigo' });
db.clientes.createIndex({ documento: 1 }, { unique: true, name: 'uq_cliente_documento' });
db.clientes.createIndex({ correo: 1 }, { unique: true, name: 'uq_cliente_correo' });

// 3. Colección productos
db.createCollection('productos', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      title: 'Producto',
      required: ['sku', 'nombre', 'categoria', 'precioUnitario', 'stock'],
      additionalProperties: false,
      properties: {
        _id: { bsonType: 'objectId' },
        sku: { bsonType: 'string', pattern: '^PRD-[0-9]{3,6}$' },
        nombre: { bsonType: 'string', minLength: 3, maxLength: 120 },
        categoria: { bsonType: 'string', minLength: 3, maxLength: 60 },
        precioUnitario: { bsonType: 'decimal', minimum: 0 },
        stock: { bsonType: 'int', minimum: 0 },
        stockMinimo: { bsonType: 'int', minimum: 0 }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
});
db.productos.createIndex({ sku: 1 }, { unique: true, name: 'uq_producto_sku' });
db.productos.createIndex({ categoria: 1 }, { name: 'idx_producto_categoria' });

// 4. Colección pedidos (con detalle items[] embebido)
db.createCollection('pedidos', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      title: 'Pedido',
      required: ['numeroOrden', 'idCliente', 'idUsuario', 'fecha', 'metodoPago', 'items', 'subtotalNeto', 'iva', 'total', 'estado'],
      additionalProperties: false,
      properties: {
        _id: { bsonType: 'objectId' },
        numeroOrden: { bsonType: 'string', pattern: '^PED-[0-9]{4}-[0-9]{4}$' },
        idCliente: { bsonType: 'objectId' },
        idUsuario: { bsonType: 'objectId' },
        fecha: { bsonType: 'date' },
        metodoPago: { enum: ['Transferencia', 'Efectivo', 'Crédito 30d'] },
        items: {
          bsonType: 'array',
          minItems: 1,
          items: {
            bsonType: 'object',
            required: ['idProducto', 'sku', 'nombreProducto', 'cantidad', 'precioUnitario', 'subtotal'],
            additionalProperties: false,
            properties: {
              idProducto: { bsonType: 'objectId' },
              sku: { bsonType: 'string', pattern: '^PRD-[0-9]{3,6}$' },
              nombreProducto: { bsonType: 'string' },
              cantidad: { bsonType: 'int', minimum: 1 },
              precioUnitario: { bsonType: 'decimal', minimum: 0 },
              subtotal: { bsonType: 'decimal', minimum: 0 }
            }
          }
        },
        subtotalNeto: { bsonType: 'decimal', minimum: 0 },
        iva: { bsonType: 'decimal', minimum: 0 },
        total: { bsonType: 'decimal', minimum: 0 },
        estado: { enum: ['PENDIENTE', 'FACTURADO', 'ANULADO'] }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
});
db.pedidos.createIndex({ numeroOrden: 1 }, { unique: true, name: 'uq_pedido_numero' });
db.pedidos.createIndex({ idCliente: 1 }, { name: 'idx_pedido_cliente' });
db.pedidos.createIndex({ idUsuario: 1 }, { name: 'idx_pedido_usuario' });

// 5. Colección facturas
db.createCollection('facturas', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      title: 'Factura',
      required: ['numeroComprobante', 'idPedido', 'idCliente', 'fechaEmision', 'metodoPago', 'subtotal', 'iva', 'total', 'estado'],
      additionalProperties: false,
      properties: {
        _id: { bsonType: 'objectId' },
        numeroComprobante: { bsonType: 'string', pattern: '^FAC-[0-9]{4,6}$' },
        idPedido: { bsonType: 'objectId' },
        idCliente: { bsonType: 'objectId' },
        fechaEmision: { bsonType: 'date' },
        metodoPago: { enum: ['Transferencia', 'Efectivo', 'Crédito 30d'] },
        subtotal: { bsonType: 'decimal', minimum: 0 },
        iva: { bsonType: 'decimal', minimum: 0 },
        total: { bsonType: 'decimal', minimum: 0 },
        estado: { enum: ['FACTURADO', 'ANULADO'] }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
});
db.facturas.createIndex({ numeroComprobante: 1 }, { unique: true, name: 'uq_factura_comprobante' });
db.facturas.createIndex({ idPedido: 1 }, { unique: true, name: 'uq_factura_pedido' });
db.facturas.createIndex({ idCliente: 1 }, { name: 'idx_factura_cliente' });

// Datos iniciales de prueba (Seed)
const usrAdmin = db.usuarios.insertOne({
  nombre: 'Andrés Felipe Cabrales Vargas',
  correo: 'admin@nexaflow.com',
  passwordHash: '$2b$12$KIX9v8mQ7zR2pL5nW1xY4eO3uJ6tH8gF0dS2aZ4cV6bN8mK0lP2qW',
  rol: 'ADMIN',
  estado: 'Activo',
  fechaRegistro: new Date()
}).insertedId;

const cliSinu = db.clientes.insertOne({
  codigoCliente: 'CLI-01',
  documento: '900.412.889-1',
  razonSocial: 'Distribuidora Sinú S.A.S.',
  correo: 'compras@distrisinu.com',
  telefono: '3001234567',
  fechaRegistro: new Date()
}).insertedId;

db.clientes.insertOne({
  codigoCliente: 'CLI-02',
  documento: '812.004.510-4',
  razonSocial: 'Comercializadora Córdoba Ltda.',
  correo: 'contacto@comcordoba.com',
  telefono: '3107654321',
  fechaRegistro: new Date()
});

const prodTeclado = db.productos.insertOne({
  sku: 'PRD-105',
  nombre: 'Teclado Mecánico RGB',
  categoria: 'Periféricos',
  precioUnitario: Decimal128('185000.00'),
  stock: NumberInt(17),
  stockMinimo: NumberInt(10)
}).insertedId;

const prodMouse = db.productos.insertOne({
  sku: 'PRD-108',
  nombre: 'Mouse Inalámbrico Ergonómico',
  categoria: 'Periféricos',
  precioUnitario: Decimal128('95000.00'),
  stock: NumberInt(35),
  stockMinimo: NumberInt(10)
}).insertedId;

const ped0048 = db.pedidos.insertOne({
  numeroOrden: 'PED-2026-0048',
  idCliente: cliSinu,
  idUsuario: usrAdmin,
  fecha: new Date(),
  metodoPago: 'Transferencia',
  items: [
    {
      idProducto: prodTeclado,
      sku: 'PRD-105',
      nombreProducto: 'Teclado Mecánico RGB',
      cantidad: NumberInt(3),
      precioUnitario: Decimal128('185000.00'),
      subtotal: Decimal128('555000.00')
    },
    {
      idProducto: prodMouse,
      sku: 'PRD-108',
      nombreProducto: 'Mouse Inalámbrico Ergonómico',
      cantidad: NumberInt(2),
      precioUnitario: Decimal128('95000.00'),
      subtotal: Decimal128('190000.00')
    }
  ],
  subtotalNeto: Decimal128('745000.00'),
  iva: Decimal128('141550.00'),
  total: Decimal128('886550.00'),
  estado: 'FACTURADO'
}).insertedId;

db.facturas.insertOne({
  numeroComprobante: 'FAC-0048',
  idPedido: ped0048,
  idCliente: cliSinu,
  fechaEmision: new Date(),
  metodoPago: 'Transferencia',
  subtotal: Decimal128('745000.00'),
  iva: Decimal128('141550.00'),
  total: Decimal128('886550.00'),
  estado: 'FACTURADO'
});