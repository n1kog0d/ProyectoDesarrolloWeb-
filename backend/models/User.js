const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true },
  usuario: { type: String, required: true, unique: true, trim: true, lowercase: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  password: { type: String, required: true },
  telefono: { type: String, default: '' },
  rol: { type: String, default: 'user' },
  avatar: { type: String, default: '../img/usuario-sin-foto.jpg' },
  seguidores: { type: Number, default: 0 },
  seguidos: { type: Number, default: 0 },
  sobreMi: { type: String, default: '' },
  generos: { type: [String], default: [] },
  artistas_favoritos: { type: [String], default: [] },
  mas_escuchadas: { type: [String], default: [] },
  playlists: { type: Array, default: [] }
}, { timestamps: true });

// Middleware: Hashea la contraseña automáticamente antes de guardar
UserSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Método para comparar contraseñas en el login
UserSchema.methods.compararPassword = async function(password) {
  return await bcrypt.compare(password, this.password);
};

module.exports = mongoose.model('User', UserSchema);
