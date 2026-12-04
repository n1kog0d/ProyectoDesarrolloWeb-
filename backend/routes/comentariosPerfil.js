const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const ComentarioPerfil = require('../models/ComentarioPerfil');

const uploadDir = path.join(__dirname, '..', 'uploads', 'comentarios');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        const limpio = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
        cb(null, `${Date.now()}-${limpio}${ext}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 25 * 1024 * 1024, files: 6 }
});

function autenticar(req, res, next) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return res.status(401).json({ mensaje: 'Token requerido' });

    try {
        const secret = process.env.JWT_SECRET || 'secreto_hourtz';
        const decoded = jwt.verify(token, secret);
        req.usuarioJwt = decoded;
        req.miUsuarioId = String(decoded.id || decoded._id || '');
        next();
    } catch (e) {
        return res.status(401).json({ mensaje: 'Token inválido o expirado' });
    }
}

router.get('/perfil/:id/comentarios', autenticar, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.json([]);

        const comentarios = await ComentarioPerfil.find({ perfilId: id })
            .sort({ createdAt: -1 })
            .limit(100);

        res.json(comentarios);
    } catch (error) {
        console.error('Error listando comentarios:', error);
        res.status(500).json({ mensaje: 'Error al cargar comentarios' });
    }
});

router.post('/perfil/:id/comentarios', autenticar, upload.array('archivos', 6), async (req, res) => {
    try {
        const perfilId = req.params.id;
        if (!mongoose.Types.ObjectId.isValid(perfilId)) {
            return res.status(400).json({ mensaje: 'ID de perfil inválido' });
        }

        const texto = String(req.body.texto || '').trim().slice(0, 500);
        const gifUrl = String(req.body.gifUrl || '').trim();
        const files = req.files || [];

        if (!texto && !gifUrl && files.length === 0) {
            return res.status(400).json({ mensaje: 'El comentario no puede estar vacío' });
        }

        const ModeloUsuario =
            mongoose.models.Usuario ||
            mongoose.models.User ||
            Object.values(mongoose.models).find(m => m.schema?.path('usuario') || m.schema?.path('email'));

        const autorDb = ModeloUsuario
            ? await ModeloUsuario.findById(req.miUsuarioId).select('nombre usuario avatar')
            : null;

        const adjuntos = files.map(f => ({
            url: `/uploads/comentarios/${f.filename}`,
            nombreOriginal: f.originalname,
            mimeType: f.mimetype,
            tamano: f.size,
            esImagen: f.mimetype.startsWith('image/')
        }));

        const nuevo = await ComentarioPerfil.create({
            perfilId,
            autorId: req.miUsuarioId,
            autorNombre: autorDb?.nombre || req.usuarioJwt?.nombre || 'Usuario',
            autorUsuario: autorDb?.usuario || req.usuarioJwt?.usuario || 'usuario',
            autorAvatar: autorDb?.avatar || '',
            texto,
            gifUrl,
            adjuntos,
            likes: []
        });

        res.status(201).json(nuevo);
    } catch (error) {
        console.error('Error creando comentario:', error);
        res.status(500).json({ mensaje: 'Error al publicar comentario' });
    }
});

router.post('/comentarios/:id/like', autenticar, async (req, res) => {
    try {
        const com = await ComentarioPerfil.findById(req.params.id);
        if (!com) return res.status(404).json({ mensaje: 'Comentario no encontrado' });

        const yaTieneLike = com.likes.some(id => String(id) === req.miUsuarioId);
        if (yaTieneLike) {
            com.likes = com.likes.filter(id => String(id) !== req.miUsuarioId);
        } else {
            com.likes.push(req.miUsuarioId);
        }

        await com.save();
        res.json({ likes: com.likes });
    } catch (error) {
        console.error('Error en like de comentario:', error);
        res.status(500).json({ mensaje: 'Error al dar like' });
    }
});

router.delete('/comentarios/:id', autenticar, async (req, res) => {
    try {
        const com = await ComentarioPerfil.findById(req.params.id);
        if (!com) return res.status(404).json({ mensaje: 'Comentario no encontrado' });

        if (String(com.autorId) !== req.miUsuarioId && String(com.perfilId) !== req.miUsuarioId) {
            return res.status(403).json({ mensaje: 'No tienes permiso para eliminar este comentario' });
        }

        await com.deleteOne();
        res.json({ mensaje: 'Comentario eliminado' });
    } catch (error) {
        console.error('Error eliminando comentario:', error);
        res.status(500).json({ mensaje: 'Error al eliminar comentario' });
    }
});

module.exports = router;
