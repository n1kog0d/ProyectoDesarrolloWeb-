const mongoose = require('mongoose');

const AdjuntoSchema = new mongoose.Schema({
    nombreOriginal: { type: String, required: true },
    url: { type: String, required: true },
    mimeType: { type: String, default: 'application/octet-stream' },
    tamano: { type: Number, default: 0 },
    esImagen: { type: Boolean, default: false }
}, { _id: false });

const ComentarioPerfilSchema = new mongoose.Schema({
    perfilId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Usuario',
        required: true,
        index: true
    },
    autorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Usuario',
        required: true
    },
    autorNombre: { type: String, required: true },
    autorUsuario: { type: String, required: true },
    autorAvatar: { type: String, default: '../img/usuario-sin-foto.jpg' },
    texto: {
        type: String,
        maxlength: [500, 'El comentario no puede superar los 500 caracteres'],
        default: ''
    },
    gifUrl: { type: String, default: '' },
    adjuntos: { type: [AdjuntoSchema], default: [] },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' }]
}, {
    timestamps: true
});

module.exports = mongoose.model('ComentarioPerfil', ComentarioPerfilSchema);