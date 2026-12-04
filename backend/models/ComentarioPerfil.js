const mongoose = require('mongoose');

const comentarioPerfilSchema = new mongoose.Schema(
    {
        perfilId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
        autorId: { type: mongoose.Schema.Types.ObjectId, required: true },
        autorNombre: { type: String, default: 'Usuario' },
        autorUsuario: { type: String, default: 'invitado' },
        autorAvatar: { type: String, default: '' },
        texto: { type: String, maxlength: 500, default: '' },
        gifUrl: { type: String, default: '' },
        adjuntos: [
            {
                url: String,
                nombreOriginal: String,
                mimeType: String,
                tamano: Number,
                esImagen: Boolean
            }
        ],
        likes: [{ type: mongoose.Schema.Types.ObjectId }]
    },
    { timestamps: true }
);

module.exports = mongoose.model('ComentarioPerfil', comentarioPerfilSchema);
