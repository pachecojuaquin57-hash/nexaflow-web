-- Esquema de Base de Datos Relacional: NexaFlow Web (MySQL)
CREATE DATABASE IF NOT EXISTS nexaflow_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE nexaflow_db;

CREATE TABLE IF NOT EXISTS usuarios (
  usuario_id VARCHAR(10) PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  correo VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  rol ENUM('ADMIN', 'VENDEDOR') NOT NULL DEFAULT 'VENDEDOR',
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS clientes (
  cliente_id VARCHAR(10) PRIMARY KEY,
  documento VARCHAR(30) NOT NULL UNIQUE,
  razon_social VARCHAR(150) NOT NULL,
  correo VARCHAR(120),
  telefono VARCHAR(30)
);

CREATE TABLE IF NOT EXISTS productos (
  sku VARCHAR(15) PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  categoria VARCHAR(60) NOT NULL,
  precio DECIMAL(12,2) NOT NULL,
  stock INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pedidos (
  id_pedido INT AUTO_INCREMENT PRIMARY KEY,
  codigo_orden VARCHAR(25) NOT NULL UNIQUE,
  cliente_id VARCHAR(10) NOT NULL,
  usuario_id VARCHAR(10) NOT NULL,
  metodo_pago VARCHAR(60) NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL,
  iva DECIMAL(12,2) NOT NULL,
  total DECIMAL(12,2) NOT NULL,
  estado ENUM('PENDIENTE', 'FACTURADO', 'ANULADO') DEFAULT 'FACTURADO',
  fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (cliente_id) REFERENCES clientes(cliente_id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(usuario_id)
);

CREATE TABLE IF NOT EXISTS detalle_pedidos (
  id_detalle INT AUTO_INCREMENT PRIMARY KEY,
  id_pedido INT NOT NULL,
  sku_producto VARCHAR(15) NOT NULL,
  cantidad INT NOT NULL,
  precio_unitario DECIMAL(12,2) NOT NULL,
  subtotal_linea DECIMAL(12,2) NOT NULL,
  FOREIGN KEY (id_pedido) REFERENCES pedidos(id_pedido) ON DELETE CASCADE,
  FOREIGN KEY (sku_producto) REFERENCES productos(sku)
);

CREATE TABLE IF NOT EXISTS facturas (
  id_factura INT AUTO_INCREMENT PRIMARY KEY,
  codigo_factura VARCHAR(25) NOT NULL UNIQUE,
  id_pedido INT NOT NULL UNIQUE,
  subtotal DECIMAL(12,2) NOT NULL,
  iva DECIMAL(12,2) NOT NULL,
  total DECIMAL(12,2) NOT NULL,
  estado ENUM('EMITIDA', 'ANULADA') DEFAULT 'EMITIDA',
  fecha_emision TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_pedido) REFERENCES pedidos(id_pedido) ON DELETE CASCADE
);

-- Usuarios iniciales (contraseña para ambos: Nexa2026*)
INSERT INTO usuarios (usuario_id, nombre, correo, password_hash, rol) VALUES
('USR-01', 'Andrés Felipe Cabrales Vargas', 'admin@nexaflow.com', '$2a$10$/WQNk7921aW/CFXMkJo/wu5YkZzZ5NiiHzPYYCNsMAYlkY3c9GViG', 'ADMIN'),
('USR-02', 'Laura Gómez Vendedora', 'vendedor@nexaflow.com', '$2a$10$/WQNk7921aW/CFXMkJo/wu5YkZzZ5NiiHzPYYCNsMAYlkY3c9GViG', 'VENDEDOR')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

-- Clientes iniciales
INSERT INTO clientes (cliente_id, documento, razon_social, correo, telefono) VALUES
('CLI-01', '900.412.889-1', 'Distribuidora Sinú S.A.S.', 'compras@distrisinu.com', '3001234567'),
('CLI-02', '812.004.510-4', 'Comercializadora Córdoba Ltda.', 'contacto@comcordoba.com', '3107654321'),
('CLI-03', '1.067.892.341', 'Inversiones Montería Tech', 'gerencia@monteriatech.co', '3209876543')
ON DUPLICATE KEY UPDATE razon_social = VALUES(razon_social);

-- Productos iniciales
INSERT INTO productos (sku, nombre, categoria, precio, stock) VALUES
('PRD-105', 'Teclado Mecánico RGB', 'Periféricos', 185000.00, 20),
('PRD-108', 'Mouse Inalámbrico Ergonómico', 'Periféricos', 95000.00, 35),
('PRD-112', 'Monitor LED 24" Full HD IPS', 'Monitores', 640000.00, 12),
('PRD-119', 'Diadema USB con Cancelación de Ruido', 'Audio', 145000.00, 8)
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

-- Pedidos y facturas iniciales consistentes (PED-2026-0047 y PED-2026-0048)
INSERT INTO pedidos (id_pedido, codigo_orden, cliente_id, usuario_id, metodo_pago, subtotal, iva, total, estado) VALUES
(1, 'PED-2026-0047', 'CLI-02', 'USR-02', 'Efectivo', 640000.00, 121600.00, 761600.00, 'PENDIENTE'),
(2, 'PED-2026-0048', 'CLI-01', 'USR-01', 'Transferencia', 745000.00, 141550.00, 886550.00, 'FACTURADO')
ON DUPLICATE KEY UPDATE subtotal = VALUES(subtotal), iva = VALUES(iva), total = VALUES(total);

INSERT INTO detalle_pedidos (id_pedido, sku_producto, cantidad, precio_unitario, subtotal_linea) VALUES
(1, 'PRD-112', 1, 640000.00, 640000.00),
(2, 'PRD-105', 3, 185000.00, 555000.00),
(2, 'PRD-108', 2, 95000.00, 190000.00);

INSERT INTO facturas (id_factura, codigo_factura, id_pedido, subtotal, iva, total, estado) VALUES
(1, 'FAC-0047', 1, 640000.00, 121600.00, 761600.00, 'EMITIDA'),
(2, 'FAC-0048', 2, 745000.00, 141550.00, 886550.00, 'EMITIDA')
ON DUPLICATE KEY UPDATE subtotal = VALUES(subtotal), iva = VALUES(iva), total = VALUES(total);
