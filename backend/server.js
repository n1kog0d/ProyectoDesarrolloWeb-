require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();

// Middlewares
app.use(cors()); // Permite peticiones desde tu frontend
app.use(express.json({ limit: "10mb" }));

// Conexión a MongoDB (usa la URI de tu instalación local o de Atlas)
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB conectado'))
  .catch(err => console.error('Error de conexión a MongoDB:', err));

// Rutas
app.use('/api/auth', require('./routes/authRoutes'));
const express = require('express');
const path = require('path'); // <--- 1. Agrega esto arriba con los demás require
const comentariosPerfilRoutes = require('./routes/comentariosPerfil'); // <--- 2. Importa la ruta nueva

const app = express();

// ... tus middlewares actuales (cors, express.json, etc.) ...

// <--- 3. Agrega estas dos líneas donde están tus otras rutas:
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api/auth', comentariosPerfilRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Servidor en puerto ${PORT}`));

