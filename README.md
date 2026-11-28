# NexaFlow Web — Sistema Integral de Gestión Comercial, Inventarios y Pedidos

Aplicación web cliente-servidor desarrollada bajo arquitectura **API REST** para centralizar el catálogo de productos, administrar clientes, procesar órdenes de pedido con cálculo automático de IVA (19%) y descontar existencias en bodega en tiempo real mediante transacciones SQL.

> **Evidencia SENA ADSO:** `GA8_220501096_AA1_EV02_IVO` — Desarrollo del software con módulos integrados  
> **Rama / Versión evaluable:** `main` (`v1.0.0-integracion`)  
> **Autor:** Andrés Felipe Cabrales Vargas

---

## 1. Arquitectura y Módulos Integrados

El proyecto separa las responsabilidades en tres capas desacopladas:

* **Frontend (`frontend/`):** Interfaz web responsiva construida con **HTML5, Tailwind CSS y JavaScript (ES6+)** que consume los servicios REST mediante `fetch` con autenticación JWT.
* **Backend / API REST (`backend/`):** Servidor desarrollado en **Node.js + Express**, estructurado en rutas, controladores, configuración de base de datos y middlewares de autenticación y manejo global de errores.
* **Base de Datos (`database/`):** Esquema relacional en **MySQL 8.0** (`nexaflow_db`) con integridad referencial mediante llaves foráneas y control transaccional (`BEGIN TRANSACTION` / `COMMIT` / `ROLLBACK`).

### Módulos funcionales integrados
1. **Autenticación y Roles:** Inicio de sesión con generación y validación de tokens **JWT** (`Administrador` / `Vendedor`).
2. **Gestión de Inventario:** Control de productos por código `SKU`, precios unitarios, existencias en tiempo real y alertas de stock bajo.
3. **Clientes y Órdenes de Pedido:** Registro de ventas vinculando clientes y múltiples ítems con validación previa de disponibilidad.
4. **Facturación y Reportes:** Emisión de comprobantes y descuento atómico de inventario tras confirmar cada pedido.

---

## 2. Requisitos Previos

* **Node.js** v18.0 o superior y **npm** v9+
* **MySQL Server** v8.0 o superior (o XAMPP / Laragon / MySQL Workbench)
* **Git** para control de versiones
* Navegador web moderno (Google Chrome, Edge o Firefox)

---

## 3. Estructura del Repositorio

```text
nexaflow-web/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js                 # Pool de conexiones MySQL con variables de entorno
│   │   ├── middlewares/
│   │   │   └── auth.middleware.js    # Verificación de token JWT
│   │   ├── routes/
│   │   │   └── pedidos.routes.js     # Endpoints REST e integración transaccional
│   │   └── server.js                 # Configuración Express, CORS y rutas base
│   └── package.json                  # Dependencias y scripts del servidor
├── database/
│   └── nexaflow_db.sql               # Script DDL y datos iniciales de prueba
├── frontend/
│   └── index.html                    # Interfaz web integrada de NexaFlow Web
├── .env.example                      # Plantilla de variables de entorno
├── .gitignore                        # Exclusión de node_modules y archivos sensibles (.env)
└── README.md                         # Documentación técnica del proyecto
```

---

## 4. Configuración de Variables de Entorno

Por seguridad, las credenciales sensibles no se incluyen en el repositorio. Crea un archivo `.env` en la raíz del proyecto o dentro de `backend/` tomando como base `.env.example`:

```env
PORT=3000
FRONTEND_URL=http://localhost:5173

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_password_mysql
DB_NAME=nexaflow_db

JWT_SECRET=clave_secreta_nexaflow_2026
JWT_EXPIRES_IN=8h
```

---

## 5. Instalación y Procedimiento de Ejecución

### Paso 1: Clonar el repositorio
```bash
git clone https://github.com/tu-usuario/nexaflow-web.git
cd nexaflow-web
```

### Paso 2: Crear la base de datos en MySQL
Importa el archivo `database/nexaflow_db.sql` desde MySQL Workbench, phpMyAdmin o por consola:
```bash
mysql -u root -p < database/nexaflow_db.sql
```

### Paso 3: Instalar dependencias y ejecutar el Backend
```bash
cd backend
npm install
npm run dev
```
El servidor API quedará activo en `http://localhost:3000`.

### Paso 4: Ejecutar el Frontend
Abre `frontend/index.html` directamente en tu navegador o sírvelo con **Live Server** en el puerto `5173` (`http://localhost:5173`).

---

## 6. Endpoints Principales de la API

| Método | Endpoint | Descripción | Autenticación |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Autentica usuario y retorna token JWT | Pública |
| `GET` | `/api/productos` | Lista el catálogo activo y stock disponible | Requerida (JWT) |
| `POST` | `/api/pedidos` | Crea pedido, factura y descuenta stock en transacción SQL | Requerida (JWT) |
| `GET` | `/api/pedidos` | Consulta el historial de órdenes facturadas | Requerida (JWT) |
