const express = require("express");
const router = express.Router();

const {
  registro,
  login,
  obtenerPerfil,
  actualizarPerfil,
  guardarPlaylists
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

router.post("/register", registro);
router.post("/login", login);

// Rutas protegidas (requieren token JWT)
router.get("/perfil", protect, obtenerPerfil);
router.put("/perfil", protect, actualizarPerfil);
router.put("/playlists", protect, guardarPlaylists);

module.exports = router;

const { registro, login, obtenerPerfil, actualizarPerfil, guardarPlaylists, buscarUsuarios, seguirUsuario } = require("../controllers/authController");

router.get("/usuarios", protect, buscarUsuarios);
router.post("/seguir/:id", protect, seguirUsuario);
