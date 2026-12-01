const User = require('../models/User');
const jwt = require('jsonwebtoken');

// Generar un Token JWT
const generarToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

// POST /api/auth/register
exports.registro = async (req, res) => {
  const { nombre, usuario, email, password, telefono } = req.body;

  try {
    if (await User.findOne({ email })) {
      return res.status(400).json({ mensaje: 'El correo ya está registrado.' });
    }
    if (await User.findOne({ usuario })) {
      return res.status(400).json({ mensaje: 'El nombre de usuario ya está en uso.' });
    }

    const nuevoUsuario = await User.create({
      nombre, usuario, email, password, telefono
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
    res.status(500).json({ mensaje: 'Error en el servidor', error: error.message });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  const { identificador, password } = req.body;
  const idLower = String(identificador || '').trim().toLowerCase();

  try {
    const usuario = await User.findOne({
      $or: [{ email: idLower }, { usuario: idLower }]
    });

    if (!usuario || !(await usuario.compararPassword(password))) {
      return res.status(401).json({ mensaje: 'Credenciales inválidas.' });
    }

    res.json({
      _id: usuario._id,
      nombre: usuario.nombre,
      usuario: usuario.usuario,
      email: usuario.email,
      rol: usuario.rol,
      token: generarToken(usuario._id)
    });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error en el servidor', error: error.message });
  }
};

// GET /api/auth/perfil
exports.obtenerPerfil = async (req, res) => {
  try {
    const usuario = await User.findById(req.user.id).select('-password');
    if (!usuario) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    res.json(usuario);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener perfil', error: error.message });
  }
};

// PUT /api/auth/perfil
exports.actualizarPerfil = async (req, res) => {
  const camposPermitidos = [
    'nombre', 'telefono', 'sobreMi', 'avatar',
    'generos', 'artistas_favoritos', 'mas_escuchadas'
  ];
  const cambios = {};
  camposPermitidos.forEach(c => {
    if (req.body[c] !== undefined) cambios[c] = req.body[c];
  });

  try {
    const usuario = await User.findByIdAndUpdate(req.user.id, cambios, {
      new: true, runValidators: true
    }).select('-password');
    res.json(usuario);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al actualizar perfil', error: error.message });
  }
};

// PUT /api/auth/playlists
exports.guardarPlaylists = async (req, res) => {
  try {
    const usuario = await User.findByIdAndUpdate(
      req.user.id,
      { playlists: req.body.playlists || [] },
      { new: true }
    ).select('-password');
    res.json(usuario);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al guardar playlists', error: error.message });
  }
};

// GET /api/auth/usuarios (Buscar usuarios para seguir)
exports.buscarUsuarios = async (req, res) => {
  const { q } = req.query;
  if (!q) return res.json([]);
  try {
    const usuarios = await User.find({
      $or: [
        { nombre: { $regex: q, $options: 'i' } },
        { usuario: { $regex: q, $options: 'i' } }
      ],
      _id: { $ne: req.user.id } // No buscarse a sí mismo
    }).select('nombre usuario avatar seguidores').limit(5);
    
    res.json(usuarios);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al buscar usuarios' });
  }
};

// POST /api/auth/seguir/:id
exports.seguirUsuario = async (req, res) => {
  try {
    const idASeguir = req.params.id;
    const idActual = req.user.id;

    if (idASeguir === idActual) return res.status(400).json({ mensaje: 'No puedes seguirte a ti mismo' });

    const usuarioActual = await User.findById(idActual);
    const usuarioDestino = await User.findById(idASeguir);

    if (!usuarioDestino) return res.status(404).json({ mensaje: 'Usuario no encontrado' });

    const yaLoSigue = usuarioActual.seguidos.includes(idASeguir);

    if (yaLoSigue) {
      usuarioActual.seguidos.pull(idASeguir);
      usuarioDestino.seguidores.pull(idActual);
    } else {
      usuarioActual.seguidos.push(idASeguir);
      usuarioDestino.seguidores.push(idActual);
    }

    await usuarioActual.save();
    await usuarioDestino.save();

    res.json({ siguiendo: !yaLoSigue });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al seguir', error: error.message });
  }
};

// GET /api/auth/perfil/:id
exports.obtenerPerfilPorId = async (req, res) => {
  try {
    // Buscamos al usuario por el ID que viene en la URL
    const usuario = await User.findById(req.params.id)
      .select('-password')
      .populate('seguidores', 'nombre usuario avatar')
      .populate('seguidos', 'nombre usuario avatar');

    if (!usuario) return res.status(404).json({ mensaje: 'Usuario no encontrado' });

    res.json(usuario);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener perfil público', error: error.message });
  }
};
