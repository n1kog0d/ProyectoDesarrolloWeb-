const express = require("express");
const router = express.Router();

const {
  registro, login, obtenerPerfil, actualizarPerfil, guardarPlaylists, buscarUsuarios, seguirUsuario, obtenerPerfilPorId
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

// Rutas Públicas (No requieren token)
router.post("/register", registro);
router.post("/login", login);

// Rutas Protegidas
router.get("/perfil", protect, obtenerPerfil);
router.put("/perfil", protect, actualizarPerfil);
router.put("/playlists", protect, guardarPlaylists);
router.get("/usuarios", protect, buscarUsuarios);
router.post("/seguir/:id", protect, seguirUsuario);

// IMPORTANTE: Esta ruta debe ir al final para no capturar otras rutas GET
router.get("/perfil/:id", protect, obtenerPerfilPorId);

module.exports = router;