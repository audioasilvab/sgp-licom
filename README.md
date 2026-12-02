# Sistema de Gestión de Pasantías Académicas

Aplicación web para gestionar el proceso de pasantías académicas de la Universidad del Zulia, Facultad Experimental de Ciencias, Licenciatura en Computación.

El sistema implementa los cinco actores del proceso (coordinación, estudiante, empresa, tutor académico y tutor empresarial), la doble validación de postulaciones, el seguimiento de horas, las evaluaciones de los tutores y la emisión de cartas de aceptación y constancias de culminación.

## Tecnologías

- **Backend:** Node.js, Express 5
- **Base de datos:** SQLite mediante `node:sqlite` (`DatabaseSync`), sin dependencias nativas
- **Autenticación:** JWT en cookie `httpOnly`, contraseñas con bcrypt
- **Validación:** Zod
- **Seguridad:** Helmet con Content Security Policy, rate limit en autenticación, control de acceso por rol
- **Frontend:** HTML, CSS y JavaScript modular (ESM), sin frameworks
- **Pruebas:** `node:test` con flujo completo de extremo a extremo

Requiere **Node.js 22.5 o superior** por el módulo integrado `node:sqlite`.

## Instalación local

```bash
git clone <url-del-repositorio>
cd si
npm install
cp .env.example .env
npm run db:reset
npm start
```

Abre `http://localhost:3000`. El comando `npm run db:reset` elimina la base existente y carga los datos de demostración.

Para desarrollo con recarga automática:

```bash
npm run dev
```

## Variables de entorno

| Variable | Descripción | Valor por defecto |
| --- | --- | --- |
| `PORT` | Puerto del servidor HTTP | `3000` |
| `NODE_ENV` | `development`, `production` o `test` | `development` |
| `JWT_SECRET` | Clave para firmar los tokens (obligatoria en producción) | Clave de desarrollo |
| `JWT_EXPIRES_IN` | Vigencia del token | `8h` |
| `DB_FILE` | Ruta del archivo SQLite | `./data/pasantias.db` |
| `MIN_HOURS` | Horas mínimas de una pasantía | `240` |
| `MAX_WEEKLY_HOURS` | Máximo de horas semanales | `40` |
| `SEED_DEMO` | Cargar datos demo si la base está vacía | `true` |

## Cuentas de demostración

Todas las cuentas usan la contraseña **`Pasantia123*`**.

| Rol | Correo |
| --- | --- |
| Coordinador | `coordinador@pasantias.edu.ve` |
| Estudiante | `estudiante@pasantias.edu.ve` |
| Estudiante | `carlos@pasantias.edu.ve` |
| Empresa verificada | `empresa@techsoluciones.com` |
| Empresa sin verificar | `empresa@datalab.com` |
| Tutor académico | `tutor.academico@pasantias.edu.ve` |
| Tutor académico | `tutor.academico2@pasantias.edu.ve` |
| Tutor empresarial | `tutor.empresarial@techsoluciones.com` |
| Tutor empresarial | `tutor.empresarial2@techsoluciones.com` |

## Roles y flujo del proceso

1. **Empresa:** registra una oferta de pasantía. Solo las empresas verificadas pueden publicar ofertas.
2. **Coordinación:** valida la oferta y la publica, o la rechaza indicando el motivo.
3. **Estudiante:** explora las ofertas publicadas y envía una postulación con carta de motivación. Solo puede mantener una postulación activa.
4. **Empresa:** revisa candidatos y los marca como preseleccionados o rechazados.
5. **Coordinación:** aprueba la postulación preseleccionada, asigna un tutor académico y un tutor empresarial, y genera la carta de aceptación. Esta es la doble validación.
6. **Estudiante:** registra las horas realizadas. El tutor empresarial (o la coordinación) las valida o rechaza.
7. **Tutores:** registran su evaluación con calificación de 0 a 20.
8. **Coordinación:** finaliza la pasantía cuando se cumple el 100% de las horas y existen ambas evaluaciones. Se emite la constancia de culminación.

Los documentos (carta de aceptación y constancia) se pueden visualizar e imprimir desde el sistema.

## Módulos del frontend

- **Panel:** indicadores y tareas pendientes según el rol.
- **Ofertas:** registro, validación, cierre, consulta y postulación.
- **Postulaciones:** seguimiento, decisión de la empresa, aprobación y retiro.
- **Pasantías:** registro y validación de horas, evaluaciones, reasignación de tutores, cancelación y finalización.
- **Actores:** verificación de empresas, creación de tutores y activación/desactivación de cuentas.
- **Reportes:** indicadores de ofertas y pasantías, con exportación CSV.
- **Perfil:** datos personales, de empresa y gestión de tutores empresariales.

## API principal

Todas las rutas inician con `/api` y, salvo el inicio de sesión y el registro, requieren sesión autenticada.

| Método y ruta | Descripción |
| --- | --- |
| `GET /health` | Estado del servicio |
| `POST /auth/login` | Iniciar sesión |
| `POST /auth/register` | Registro de estudiante o empresa |
| `POST /auth/logout` | Cerrar sesión |
| `GET /auth/me` | Sesión actual |
| `GET /users` | Listar usuarios (coordinación) |
| `POST /users` | Crear tutor académico o empresarial |
| `PATCH /users/:id/active` | Activar o desactivar cuenta |
| `GET /users/profile` | Perfil del usuario |
| `PUT /users/profile` | Actualizar perfil |
| `GET /companies` | Listar empresas |
| `GET /companies/me` | Empresa del usuario autenticado |
| `POST /companies/me/tutors` | Crear tutor empresarial |
| `PATCH /companies/me/tutors/:id/active` | Activar o desactivar tutor |
| `GET /companies/:id/tutors` | Tutores de una empresa |
| `PATCH /companies/:id/verify` | Verificar empresa |
| `GET /offers` | Listar ofertas con filtros |
| `GET /offers/:id` | Detalle de oferta |
| `POST /offers` | Registrar oferta |
| `PUT /offers/:id` | Actualizar oferta |
| `PATCH /offers/:id/validate` | Publicar o rechazar oferta |
| `PATCH /offers/:id/close` | Cerrar oferta |
| `POST /offers/:id/applications` | Postularse a una oferta |
| `GET /applications` | Listar postulaciones |
| `GET /applications/:id` | Detalle de postulación |
| `PATCH /applications/:id/decision` | Decisión de la empresa |
| `PATCH /applications/:id/withdraw` | Retirar postulación |
| `POST /applications/:id/approve` | Aprobar y formalizar pasantía |
| `GET /internships` | Listar pasantías |
| `GET /internships/:id` | Detalle de pasantía |
| `GET /internships/:id/certificate` | Constancia de culminación |
| `POST /internships/:id/hours` | Registrar horas |
| `PATCH /internships/:id/hours/:logId` | Validar o rechazar horas |
| `POST /internships/:id/evaluations` | Registrar evaluación de tutor |
| `PATCH /internships/:id/finalize` | Finalizar pasantía |
| `PATCH /internships/:id/cancel` | Cancelar pasantía |
| `PATCH /internships/:id/tutors` | Reasignar tutores |
| `GET /reports/dashboard` | Indicadores del panel |
| `GET /reports/offers` | Reporte de ofertas |
| `GET /reports/internships` | Reporte de pasantías |
| `GET /reports/internships/export.csv` | Exportación CSV |

Las respuestas exitosas usan la forma `{ "data": ... }` y los errores `{ "error": { "message": "...", "details": [...] } }`.

## Pruebas

```bash
npm test
```

Las pruebas usan una base de datos temporal, ejecutan el flujo completo (oferta, postulación, aprobación, horas, evaluaciones, constancia) y verifican permisos por rol, registro público y restricciones para empresas no verificadas.

## Estructura del proyecto

```text
si/
├── public/
│   ├── app.html
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── app.js
│       ├── actions.js
│       ├── api.js
│       ├── login.js
│       ├── state.js
│       ├── ui.js
│       └── views/
├── scripts/reset-db.js
├── src/
│   ├── app.js
│   ├── server.js
│   ├── config.js
│   ├── db/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   └── utils/
├── tests/flow.test.js
├── .env.example
└── package.json
```

## Notas de seguridad y despliegue

- En producción define un `JWT_SECRET` largo y aleatorio y usa `NODE_ENV=production` para activar cookies `secure` (requiere HTTPS).
- La base de datos SQLite se guarda en `data/pasantias.db`; respáldala periódicamente.
- Para servir el sistema en una red local, inicia con `PORT=3000` y accede desde el navegador al equipo donde corre el servidor.
- No publiques el archivo `.env` ni la base de datos en el repositorio.

## Créditos

Proyecto académico de Ingeniería de Software - Proyecto I, Licenciatura en Computación, Facultad Experimental de Ciencias, Universidad del Zulia.