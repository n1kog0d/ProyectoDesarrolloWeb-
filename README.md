# Hourtz — Plataforma Web de Música (Tarea 3: Full-Stack + JWT + MongoDB)

## 1. Integrantes, Repositorio y Despliegue
- **Integrantes:** Rafael Garrido, Alberto Arriagada y Nicolás Zambrano.
- **Proyecto seleccionado:** Plataforma web de música (*Hourtz*).
- **Repositorio GitHub:** [https://github.com/n1kog0d/ProyectoDesarrolloWeb-](https://github.com/n1kog0d/ProyectoDesarrolloWeb-)
- **Elastic IP (AWS EC2):** `184.197.72.83`
- **URL Pública de la Aplicación:** [http://184.197.72.83/html/index_notLogged.html](http://184.197.72.83/html/index_notLogged.html)
  
---

## 2. Arquitectura y Estructura del Proyecto
La aplicación evoluciona de archivos estáticos (`localStorage`/`users.json`) a una arquitectura **Cliente-Servidor persistente**:
- **Frontend:** HTML5, Bootstrap 5.3, CSS personalizado, JavaScript y **Alpine.js 3.14.1** consumiendo la API mediante `fetch()` con cabecera `Authorization: Bearer <token>`.
- **Proxy Inverso & Servidor Web:** **Nginx** sirve las vistas estáticas y redirige `/api/` y `/uploads/` hacia Node.js en el puerto `5000`.
- **Backend & Procesos:** **Node.js + Express** administrado por **PM2** (`hourtz-api`), utilizando `bcryptjs` para hashing de contraseñas, `jsonwebtoken` para autenticación/autorización y `multer` para subida de archivos en el muro de perfiles.
- **Base de Datos:** **MongoDB** local en EC2 (`127.0.0.1:27017`, sin exposición pública a Internet).

```text
ProyectoDesarrolloWeb-/
├── backend/
│   ├── controllers/
│   │   └── authController.js         # Registro, login, perfiles, playlists, búsqueda y seguimiento
│   ├── middleware/
│   │   └── authMiddleware.js         # Validación de token JWT (HTTP 401 si falta o es inválido)
│   ├── models/
│   │   ├── User.js                   # Esquema de usuarios, playlists, seguidores y seguidos
│   │   └── ComentarioPerfil.js       # Esquema de comentarios, likes, GIFs y archivos adjuntos
│   ├── routes/
│   │   ├── authRoutes.js             # Rutas públicas y protegidas de autenticación y usuario
│   │   └── comentariosPerfil.js      # Rutas protegidas del muro de comentarios (SYS.WALL)
│   ├── uploads/comentarios/          # Archivos e imágenes adjuntas subidas por usuarios
│   ├── server.js                     # Servidor Express principal
│   └── .env                          # Variables de entorno (excluido del repositorio)
├── css/estilos.css                   # Estilos globales y tema Quantum/Cyber
├── html/                             # Vistas (index_notLogged, login, register, Index_logged, catalogo, playlist, perfil)
├── javascript/funciones.js           # Helpers de sesión, API_URL y persistencia del reproductor
└── Json/datos.json                   # Catálogo base de géneros y pistas de respaldo
```

3. Flujo de Autenticación JWT y Seguridad
Registro (POST /api/auth/registro): Valida los datos, cifra la contraseña con bcryptjs (nunca se almacena ni retorna en texto plano) y crea el documento en MongoDB.

Inicio de Sesión (POST /api/auth/login): Verifica el hash de la contraseña y firma un JWT con vencimiento definido usando process.env.JWT_SECRET.

Almacenamiento y Envío: El cliente guarda el token y los datos públicos del usuario en sessionStorage y envía Authorization: Bearer <token> en cada petición fetch().

Autorización en Servidor: El middleware decodifica el token y extrae el id del usuario autenticado (req.usuario), restringiendo ediciones de perfil (PUT /api/auth/perfil), modificación de playlists y eliminación de comentarios (DELETE) exclusivamente a su propietario autorizado.

4. Rutas de la API y Colecciones de MongoDB
Endpoints (Prefijo: /api/auth)
Método	Ruta	Acceso	Descripción
POST	/api/auth/registro	Pública	Crea una cuenta nueva con contraseña hasheada.
POST	/api/auth/login	Pública	Valida credenciales y retorna el JWT firmado.
GET	/api/auth/perfil	Protegida (JWT)	Obtiene los datos del usuario autenticado (sin password).
PUT	/api/auth/perfil	Protegida (JWT)	Actualiza nombre, sobreMi y avatar del usuario dueño del token.
GET	/api/auth/perfil/:id	Protegida (JWT)	Consulta el perfil público, playlists y conexiones de otro usuario.
GET	/api/auth/usuarios?q=	Protegida (JWT)	Busca usuarios registrados por nombre o arroba.
POST	/api/auth/seguir/:id	Protegida (JWT)	Alterna seguir / dejar de seguir a otro usuario.
GET/POST	/api/auth/perfil/:id/comentarios	Protegida (JWT)	Lista o publica comentarios en el muro (texto, GIFs y archivos).
POST	/api/auth/comentarios/:id/like	Protegida (JWT)	Da o quita "Me gusta" a un comentario del muro.
DELETE	/api/auth/comentarios/:id	Protegida (JWT)	Elimina un comentario (solo autor del comentario o dueño del muro).
Colecciones en MongoDB
users (User.js): Almacena _id, nombre, usuario, email, password (hash Bcrypt), sobreMi, avatar, generos, playlists (array de listas y canciones asociadas al usuario), seguidores y seguidos.

comentarioperfils (ComentarioPerfil.js): Almacena perfilId, autorId, autorNombre, autorUsuario, autorAvatar, texto (máx. 500 caracteres), gifUrl, adjuntos (metadatos y URLs en /uploads/comentarios/) y likes.

5. Variables de Entorno y Administración con PM2
Variables de entorno requeridas (backend/.env)
Fragmento de código
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/hourtz
JWT_SECRET=<clave_secreta_de_firma_jwt>
(Por seguridad, .env está en .gitignore y MongoDB escucha únicamente en 127.0.0.1).

Comandos de operación en el servidor (PM2)
Bash
# Iniciar la API
cd /var/www/html/ProyectoDesarrolloWeb-/backend
pm2 start server.js --name hourtz-api

# Ver estado y logs en tiempo real
pm2 status
pm2 logs hourtz-api

# Reiniciar o detener la API
pm2 restart hourtz-api
pm2 stop hourtz-api
6. Pruebas Reproducibles y Verificación de Requisitos
Registro e inicio de sesión (datos válidos e inválidos):

Ingresar a http://184.197.72.83/html/register.html, crear un usuario y verificar redirección/mensaje de éxito. Intentar registrar el mismo correo o dejar campos vacíos muestra alerta de error.

Iniciar sesión en html/login.html con credenciales incorrectas muestra mensaje de error sin emitir token; con credenciales válidas guarda el JWT en sessionStorage y redirige a Index_logged.html.

Rechazo de rutas internas sin JWT (HTTP 401):

Bash
curl -i [http://184.197.72.83/api/auth/perfil](http://184.197.72.83/api/auth/perfil)
# Resultado esperado: HTTP/1.1 401 Unauthorized
Rechazo de token inválido o vencido (HTTP 401):

Bash
curl -i -H "Authorization: Bearer token_falso_123" [http://184.197.72.83/api/auth/perfil](http://184.197.72.83/api/auth/perfil)
# Resultado esperado: HTTP/1.1 401 Unauthorized
Autorización entre usuarios (aislamiento de datos privados):

Al visitar el perfil de otro usuario (perfil.html?id=<otro_id>), el botón EDITAR PERFIL no está disponible y cualquier petición PUT /api/auth/perfil modifica únicamente el documento vinculado al id dentro del JWT del solicitante.

Al intentar eliminar un comentario ajeno (DELETE /api/auth/comentarios/:id), el servidor valida autorId y perfilId y responde con HTTP 403 Forbidden.

Persistencia en MongoDB tras reiniciar la API:

Editar el perfil, crear una playlist o publicar un comentario en SYS.WALL, ejecutar pm2 restart hourtz-api en EC2 y recargar el navegador (F5): todos los cambios permanecen intactos desde MongoDB.

Comunicación Frontend → Nginx → Express:

Todas las vistas se sirven desde http://184.197.72.83/html/... y las peticiones a /api/auth/... y /uploads/... son enrutadas de forma transparente por Nginx hacia Express (localhost:5000).
