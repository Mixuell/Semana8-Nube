# TechStore - Sistema de Gestion de Inventario Seguro

Backend en Node.js + Express con:
- Autenticacion con JWT
- MFA por codigo de email (6 digitos, 5 minutos, maximo 3 intentos)
- RBAC para roles y usuarios
- ABAC para reglas granulares de productos
- Logging de acciones criticas

## 1) Instalacion

1. Copiar variables de entorno:
   - Duplicar `.env.example` como `.env`
   - Configurar `DATABASE_URL` de MongoDB (Compass)
2. Instalar dependencias:
   - `npm install`
3. Cargar datos semilla MongoDB:
   - `npm run seed`
4. Iniciar API:
   - `npm run dev`
5. Ejecutar pruebas automatizadas:
   - `npm test`

## 2) Credenciales demo

- Password para todos: `TechStore2026!`
- `admin@techstore.com` (Admin)
- `gerente@techstore.com` (Gerente)
- `gerente_lima@techstore.com` (Gerente Lima)
- `empleado@techstore.com` (Empleado)
- `auditor@techstore.com` (Auditor)

## 3) Flujo de Login con MFA

1. `POST /api/auth/login` con email/password
2. Recibir `mfaTicket`
3. `POST /api/auth/verify-mfa` con `mfaTicket` + `code`
4. Recibir `token` JWT de acceso

Si no configuras SMTP, el codigo MFA se imprime en consola.

## MongoDB Compass

- URI local sugerida: `mongodb://127.0.0.1:27017/techstore_db`
- Puedes pegarla en Compass para ver las colecciones:
  - `stores`, `roles`, `users`, `userroles`, `products`, `actionlogs`

## Frontend web

- Abre `http://localhost:3000`
- Flujo:
  1. Login en el bloque "1) Login"
  2. Ingresa el MFA en "2) Verificar MFA"
  3. Usa los botones del panel para probar RBAC/ABAC

Si no configuras SMTP, el codigo MFA se imprime en consola del backend.

## 4) Endpoints principales

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/verify-mfa`

### Roles (RBAC)
- `GET /api/roles` (todos)
- `POST /api/roles` (solo Admin)
- `PUT /api/roles/:id` (solo Admin)
- `DELETE /api/roles/:id` (solo Admin, bloquea si hay usuarios asignados)

### Usuarios (RBAC)
- `GET /api/users` (solo Admin)
- `POST /api/users` (solo Admin)
- `PUT /api/users/:id` (solo Admin)
- `DELETE /api/users/:id` (solo Admin)
- `POST /api/users/assign-role` (solo Admin)

### Productos (ABAC)
- `GET /api/products`
- `GET /api/products/:id`
- `POST /api/products`
- `PUT /api/products/:id`
- `DELETE /api/products/:id`

### Tiendas
- `GET /api/stores` (Admin/Auditor: todas; otros: solo su tienda)

### Reportes
- `GET /api/reports/inventory-summary` (gerente y empleado: su ubicacion; admin y auditor: global)

### Frontend por perfil
Tras MFA, la interfaz muestra solo las acciones permitidas por rol (usuarios y roles CRUD solo Admin; productos y reportes segun ABAC/RBAC descritos).

## 5) Escenarios del caso de prueba

1. **Login con MFA (gerente@techstore.com)**: credenciales correctas => requiere MFA => codigo correcto => acceso.
2. **RBAC no autorizado**: `empleado@techstore.com` intentando `POST /api/roles` => denegado.
3. **ABAC Gerente update**: `gerente_lima@techstore.com` puede actualizar precio de `Laptop HP` (misma tienda).
4. **ABAC Empleado delete**: `empleado@techstore.com` intentando `DELETE /api/products/:id` => denegado.

Estos 4 escenarios estan cubiertos por pruebas automatizadas en `tests/auth-rbac-abac.test.js`.
