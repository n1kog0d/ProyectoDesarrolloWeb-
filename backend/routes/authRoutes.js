const express = require("express");
const router = express.Router();

const {
  registro,
  login,
  obtenerPerfil,
  actualizarPerfil,
  guardarPlaylists,
  buscarUsuarios,
  seguirUsuario
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

// Rutas Públicas
router.post("/register", registro);
router.post("/login", login);

// Rutas Protegidas
router.get("/perfil", protect, obtenerPerfil);
router.put("/perfil", protect, actualizarPerfil);
router.put("/playlists", protect, guardarPlaylists);

// Rutas de Seguidores
router.get("/usuarios", protect, buscarUsuarios);
router.post("/seguir/:id", protect, seguirUsuario);

module.exports = router;

const { ..., obtenerPerfilPorId } = require("../controllers/authController");
// ...
router.get("/perfil/:id", protect, obtenerPerfilPorId);
