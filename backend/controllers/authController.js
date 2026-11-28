const User = require('../models/User');
const jwt = require('jsonwebtoken');

const generarToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

// POST /api/auth/register
exports.registro = async (req, res) => {
  const { nombre, usuario, email, password } = req.body;
  try {
    // Validaciones de duplicados (similar a tu lógica actual en funciones.js)
    if (await User.findOne({ email })) {
      return res.status(400).json({ mensaje: 'El correo ya está registrado.' });
    }
    if (await User.findOne({ usuario })) {
      return res.status(400).json({ mensaje: 'El nombre de usuario ya está en uso.' });
    }

    const nuevoUsuario = await User.create({ nombre, usuario, email, password });

    res.status(201).json({
      _id: nuevoUsuario._id,
      nombre: nuevoUsuario.nombre,
      usuario: nuevoUsuario.usuario,
      email: nuevoUsuario.email,
      rol: nuevoUsuario.rol,
      token: generarToken(nuevoUsuario._id)
    });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error en el servidor', error: error.message });
  }
};

// POST /api/auth/login
exports.registro = async (req, res) => {
  // ✅ CAMBIO 1: añadir "telefono" al destructuring
  const { nombre, usuario, email, password, telefono } = req.body;

  try {
    if (await User.findOne({ email })) {
      return res.status(400).json({ mensaje: "El correo ya está registrado." });
    }
    if (await User.findOne({ usuario })) {
      return res.status(400).json({ mensaje: "El nombre de usuario ya está en uso." });
    }

    // ✅ CAMBIO 2: incluir "telefono" en el User.create
    const nuevoUsuario = await User.create({
      nombre,
      usuario,
      email,
      password,
      telefono
    });

    res.status(201).json({
      _id: nuevoUsuario._id,
      nombre: nuevoUsuario.nombre,
      usuario: nuevoUsuario.usuario,
      email: nuevoUsuario.email,
      rol: nuevoUsuario.rol,
      token: generarToken(nuevoUsuario._id)
    });
  } catch (error) {
    res.status(500).json({ mensaje: "Error en el servidor", error: error.message });
  }
};
