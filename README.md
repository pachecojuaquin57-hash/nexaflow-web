# NexaFlow Web — Sistema Integral de Gestión Comercial, Inventarios y Pedidos

Aplicación web cliente-servidor desarrollada bajo arquitectura API REST para centralizar el catálogo de productos, administrar clientes, procesar órdenes de pedido con cálculo automático de IVA (19%) y gestionar la facturación consolidada.

> Evidencia SENA ADSO: `GA8_220501096_AA1_EV02_IVO` (Desarrollo del software con módulos integrados)
> Rama / Versión evaluable: `main` (`v1.1.0-integracion`)
> Autor: Andrés Felipe Cabrales Vargas

---

## 1. Arquitectura y Módulos Integrados

El proyecto separa las responsabilidades en tres capas desacopladas:

* **Frontend (`frontend/`):** Interfaz web responsiva (HTML5, CSS3 `estilos.css`, JavaScript ES6+) conectada mediante `fetch` (`frontend/js/api.js`) a la API REST con gestión de sesión JWT y control visual por roles (`ADMIN` / `VENDEDOR`).
* **Backend / API REST (`backend/`):** Servidor Node.js + Express estructurado modularmente en configuración (`config/db.js`), middlewares de autenticación y roles (`middlewares/auth.middleware.js`), enrutadores (`routes/*.routes.js`), manejo global de errores y pruebas de integración (`tests/integration.test.js`).
* **Base de Datos (`database/`):**
  * **Motor Activo Relacional en MySQL (`database/nexaflow_db.sql`):** Base de datos `nexaflow_db` gestionada con `mysql2/promise`, compuesta por las tablas `usuarios`, `clientes`, `productos`, `pedidos`, `detalle_pedidos` y `facturas`, con integridad referencial y transacciones SQL (`BEGIN TRANSACTION` / `COMMIT` / `ROLLBACK`).
  * **Artefacto de Modelado NoSQL de Referencia (`database/mongodb/init_nexaflow_db.js`):** Script de diseño documental correspondiente a la evidencia `GA6_220501096_AA2_EV02_ITC` (no se utiliza como motor activo en tiempo de ejecución de esta API).

### Módulos funcionales integrados
1. **Autenticación y Autorización por Roles (`auth.routes.js`):** Login con verificación `bcryptjs`, emisión de JWT y control diferenciado `ADMIN` / `VENDEDOR`.
2. **Gestión de Clientes (`clientes.routes.js`):** Consulta general, filtrado por NIT/C.C. o razón social y registro de terceros.
3. **Gestión de Inventario (`productos.routes.js`):** Catálogo por SKU (`PRD-XXX`), alertas de stock bajo y administración (creación/actualización/eliminación) exclusiva para `ADMIN`.
4. **Órdenes de Pedido (`pedidos.routes.js`):** Validación de cantidades enteras positivas, cálculo de precios y subtotal exclusivamente desde la base de datos, descuento atómico de stock, IVA 19% y anulación con restauración de inventario (`ADMIN`).
5. **Facturación y Reportes (`facturacion.routes.js`):** Emisión automática `1:1` de comprobantes (`FAC-XXXX`) y consulta de métricas consolidadas.

---

## 2. Requisitos Previos

* Node.js v18.0 o superior y npm v9+
* MySQL Server v8.0+ (o MariaDB compatible)
* Git y navegador web moderno

---

## 3. Configuración y Ejecución

### Paso 1: Base de datos MySQL
```bash
mysql -u root -p < database/nexaflow_db.sql
```
Usuarios de prueba incluidos (contraseña: `Nexa2026*`):
* **Administrador (`ADMIN`):** `admin@nexaflow.com`
* **Vendedor (`VENDEDOR`):** `vendedor@nexaflow.com`

### Paso 2: Variables de entorno
Copia `.env.example` a `.env` dentro de `backend/` (o en la raíz) y ajusta tus credenciales locales de MySQL y `JWT_SECRET`.

### Paso 3: Instalar dependencias, probar y ejecutar el Backend
```bash
cd backend
npm install
npm test      # Ejecuta la suite de pruebas de integración (node --test)
npm run dev   # Inicia el servidor en http://localhost:3000
```

### Paso 4: Abrir el Frontend
Abre `http://localhost:3000` en tu navegador (el servidor Express sirve `frontend/` directamente) o sírvelo con Live Server en `http://localhost:5173`.

---

## 4. Endpoints de la API y Matriz de Roles

| Método | Endpoint | Descripción | Roles Permitidos |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Estado del servidor y base de datos | Público |
| `POST` | `/api/auth/login` | Autenticación y generación de JWT | Público |
| `POST` | `/api/auth/register` | Registro de usuario con hash bcrypt | Público |
| `GET` | `/api/auth/me` | Datos del usuario autenticado | `ADMIN`, `VENDEDOR` |
| `GET` | `/api/clientes` | Lista y búsqueda de clientes (`?q=`) | `ADMIN`, `VENDEDOR` |
| `POST` | `/api/clientes` | Registro de nuevo cliente | `ADMIN`, `VENDEDOR` |
| `GET` | `/api/productos` | Catálogo y existencias (`?q=`) | `ADMIN`, `VENDEDOR` |
| `POST` | `/api/productos` | Crear producto en catálogo | Solo `ADMIN` |
| `PUT` | `/api/productos/:sku` | Actualizar producto/stock | Solo `ADMIN` |
| `DELETE` | `/api/productos/:sku` | Eliminar producto sin pedidos | Solo `ADMIN` |
| `GET` | `/api/pedidos` | Historial de órdenes integradas | `ADMIN`, `VENDEDOR` |
| `POST` | `/api/pedidos` | Crear pedido, factura y descontar stock | `ADMIN`, `VENDEDOR` |
| `PATCH` | `/api/pedidos/:id/anular` | Anular pedido y restaurar stock | Solo `ADMIN` |
| `GET` | `/api/facturacion` | Facturas y métricas consolidadas | `ADMIN`, `VENDEDOR` |