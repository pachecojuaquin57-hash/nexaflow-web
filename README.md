# NexaFlow Web — Sistema Integral de Gestión Comercial, Inventarios y Pedidos

Aplicación web cliente-servidor desarrollada bajo arquitectura API REST para centralizar el catálogo de productos, administrar clientes, procesar órdenes de pedido con cálculo automático de IVA (19%) y gestionar la facturación electrónica.

> Evidencias SENA ADSO: `GA6_220501096_AA1_EV02_IV0` (Integración) y `GA6_220501096_AA2_EV02_ITC` (Estructura de BD NoSQL `nexaflow_db`)
> Rama / Versión evaluable: `main` (`v1.0.0-integracion`)
> Autor: Andrés Felipe Cabrales Vargas

---

## 1. Arquitectura y Módulos Integrados

El proyecto separa las responsabilidades en tres capas desacopladas:

* **Frontend (`frontend/`):** Interfaz web responsiva construida con HTML5, Tailwind CSS y JavaScript (ES6+) que consume los servicios REST mediante `fetch` con autenticación JWT.
* **Backend / API REST (`backend/`):** Servidor desarrollado en Node.js + Express, estructurado en rutas, controladores, configuración de base de datos y middlewares de autenticación y manejo global de errores.
* **Base de Datos (`database/`):**
  * **NoSQL en MongoDB Atlas (`database/mongodb/init_nexaflow_db.js`):** Base de datos `nexaflow_db` con cinco colecciones (`usuarios`, `clientes`, `productos`, `pedidos`, `facturas`), validación estricta `$jsonSchema`, arreglo embebido `items[]` en pedidos e índices únicos sobre identificadores de negocio.
  * **Relacional de apoyo en MySQL (`database/nexaflow_db.sql`):** Esquema relacional equivalente con integridad referencial mediante llaves foráneas y control transaccional (`BEGIN TRANSACTION` / `COMMIT` / `ROLLBACK`).

### Módulos funcionales integrados
1. **Autenticación y Roles:** Inicio de sesión con generación y validación de tokens JWT (`ADMIN` / `VENDEDOR`).
2. **Gestión de Inventario:** Control de productos por código `SKU` (`PRD-XXX`), precios unitarios, existencias en tiempo real y alertas de stock bajo.
3. **Clientes y Órdenes de Pedido:** Registro de ventas vinculando clientes (`CLI-XX`) y múltiples ítems con validación previa de disponibilidad.
4. **Facturación y Reportes:** Emisión de comprobantes únicos (`FAC-XXXX`) vinculados `1:1` con cada pedido y cálculo automático de IVA (19%).

---

## 2. Requisitos Previos

* Node.js v18.0 o superior y npm v9+
* Cuenta en MongoDB Atlas / MongoDB Compass (o MySQL Server v8.0+ para el esquema relacional de respaldo)
* Git para control de versiones
* Navegador web moderno (Google Chrome, Edge o Firefox)

---

## 3. Estructura del Repositorio

```text
nexaflow-web/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js                   # Configuración de conexión a base de datos
│   │   ├── middlewares/
│   │   │   └── auth.middleware.js      # Verificación de token JWT
│   │   ├── routes/
│   │   │   └── pedidos.routes.js       # Endpoints REST e integración transaccional
│   │   └── server.js                   # Configuración Express, CORS y rutas base
│   └── package.json                    # Dependencias y scripts del servidor
├── database/
│   ├── mongodb/
│   │   └── init_nexaflow_db.js         # Colecciones NoSQL, validadores $jsonSchema, índices únicos y seed
│   └── nexaflow_db.sql                 # Script DDL relacional de apoyo (MySQL) y datos iniciales
├── frontend/
│   └── index.html                      # Interfaz web integrada de NexaFlow Web
├── .env.example                        # Plantilla de variables de entorno
├── .gitignore                          # Exclusión de node_modules y archivos sensibles (.env)
└── README.md                           # Documentación técnica del proyecto
```

---

## 4. Configuración de Variables de Entorno

Por seguridad, las credenciales sensibles no se incluyen en el repositorio. Crea un archivo `.env` en la raíz del proyecto o dentro de `backend/` tomando como base `.env.example`:

```env
PORT=3000
FRONTEND_URL=http://localhost:5173

MONGODB_URI=mongodb+srv://<usuario>:<password>@cluster0.ofvxme0.mongodb.net/nexaflow_db

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=cambiar_por_clave_local
DB_NAME=nexaflow_db

JWT_SECRET=cambiar_por_secreto_seguro
JWT_EXPIRES_IN=8h
```

---

## 5. Instalación y Procedimiento de Ejecución

### Paso 1: Clonar el repositorio
```bash
git clone [https://github.com/pachecojuaquin57-hash/nexaflow-web.git](https://github.com/pachecojuaquin57-hash/nexaflow-web.git)
cd nexaflow-web
```

### Paso 2: Inicializar la base de datos (`nexaflow_db`)

**Opción A — MongoDB Atlas / Compass (NoSQL):**
Ejecuta el script `database/mongodb/init_nexaflow_db.js` desde `mongosh` o la consola integrada de MongoDB Compass para crear las 5 colecciones (`usuarios`, `clientes`, `productos`, `pedidos`, `facturas`), sus reglas `$jsonSchema`, índices únicos y datos iniciales de prueba.

**Opción B — MySQL (Modelo relacional de apoyo):**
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
Abre `frontend/index.html` directamente en tu navegador o sírvelo con Live Server en el puerto `5173` (`http://localhost:5173`).

---

## 6. Endpoints Principales de la API

| Método | Endpoint | Descripción | Autenticación |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Autentica usuario y retorna token JWT | Pública |
| `GET` | `/api/productos` | Lista el catálogo activo y stock disponible | Requerida (JWT) |
| `POST` | `/api/pedidos` | Crea pedido, factura y descuenta stock | Requerida (JWT) |
| `GET` | `/api/pedidos` | Consulta el historial de órdenes facturadas | Requerida (JWT) |