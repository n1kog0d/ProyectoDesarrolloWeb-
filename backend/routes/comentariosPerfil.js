const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const jwt = require('jsonwebtoken');
const ComentarioPerfil = require('../models/ComentarioPerfil');
const Usuario = require('../models/Usuario'); // Ajusta si tu modelo se llama User

// Asegurar carpeta de subidas
const uploadDir = path.join(__dirname, '..', 'uploads', 'comentarios');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Configuración Multer: totalmente libre (imágenes, docs, audio, zip, etc. hasta 25 MB por archivo)
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname);
        const base = path.basename(file.originalname, ext)
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .slice(0, 40);
        cb(null, `${Date.now()}_${Math.round(Math.random() * 1e6)}_${base}${ext}`);
    }
});

const upload = multer({
    storage,
    limits: {
        fileSize: 25 * 1024 * 1024, // 25 MB máximo por archivo
        files: 6                    // Hasta 6 archivos por comentario
    }
});

// Middleware de autenticación Bearer Token
function verificarToken(req, res, next) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return res.status(401).json({ mensaje: 'Token no proporcionado' });

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secreto_hourtz');
        req.userId = decoded.id || decoded._id || decoded.userId;
        next();
    } catch (err) {
        return res.status(401).json({ mensaje: 'Token inválido o expirado' });
    }
}

// 1. OBTENER COMENTARIOS DE UN PERFIL
router.get('/perfil/:perfilId/comentarios', verificarToken, async (req, res) => {
    try {
        const { perfilId } = req.params;
        const comentarios = await ComentarioPerfil.find({ perfilId })
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();

        res.json(comentarios);
    } catch (error) {
        console.error('Error al listar comentarios:', error);
        res.status(500).json({ mensaje: 'Error al obtener comentarios del perfil' });
    }
});

// 2. PUBLICAR UN NUEVO COMENTARIO (Texto <= 500 + GIF + Imágenes + Archivos)
router.post('/perfil/:perfilId/comentarios', verificarToken, upload.array('archivos', 6), async (req, res) => {
    try {
        const { perfilId } = req.params;
        const texto = String(req.body.texto || '').trim();
        const gifUrl = String(req.body.gifUrl || '').trim();
        const files = req.files || [];

        if (texto.length > 500) {
            return res.status(400).json({ mensaje: 'El comentario supera el límite de 500 caracteres.' });
        }

        if (!texto && !gifUrl && files.length === 0) {
            return res.status(400).json({ mensaje: 'Debes escribir un mensaje, elegir un GIF o adjuntar un archivo.' });
        }

        const autor = await Usuario.findById(req.userId).lean();
        if (!autor) {
            return res.status(404).json({ mensaje: 'Usuario autor no encontrado' });
        }

        const hostBase = `${req.protocol}://${req.get('host')}`;
        const adjuntos = files.map((f) => ({
            nombreOriginal: f.originalname,
            url: `${hostBase}/uploads/comentarios/${f.filename}`,
            mimeType: f.mimetype || 'application/octet-stream',
            tamano: f.size || 0,
            esImagen: (f.mimetype || '').startsWith('image/')
        }));

        const nuevoComentario = await ComentarioPerfil.create({
            perfilId,
            autorId: autor._id,
            autorNombre: autor.nombre || autor.usuario || 'Operador',
            autorUsuario: autor.usuario || 'operador',
            autorAvatar: autor.avatar || '../img/usuario-sin-foto.jpg',
            texto,
            gifUrl,
            adjuntos,
            likes: []
        });

        res.status(201).json(nuevoComentario);
    } catch (error) {
        console.error('Error al crear comentario:', error);
        res.status(500).json({ mensaje: error.message || 'Error al publicar comentario' });
    }
});

// 3. DAR / QUITAR LIKE A UN COMENTARIO
router.post('/comentarios/:comentarioId/like', verificarToken, async (req, res) => {
    try {
        const comentario = await ComentarioPerfil.findById(req.params.comentarioId);
        if (!comentario) return res.status(404).json({ mensaje: 'Comentario no encontrado' });

        const uid = String(req.userId);
        const idx = comentario.likes.findIndex((id) => String(id) === uid);

        if (idx === -1) {
            comentario.likes.push(req.userId);
        } else {
            comentario.likes.splice(idx, 1);
        }

        await comentario.save();
        res.json({ likes: comentario.likes });
    } catch (error) {
        res.status(500).json({ mensaje: 'Error al actualizar like' });
    }
});

// 4. ELIMINAR COMENTARIO (Autor o Dueño del Perfil)
router.delete('/comentarios/:comentarioId', verificarToken, async (req, res) => {
    try {
        const comentario = await ComentarioPerfil.findById(req.params.comentarioId);
        if (!comentario) return res.status(404).json({ mensaje: 'Comentario no encontrado' });

        const uid = String(req.userId);
        const esAutor = String(comentario.autorId) === uid;
        const esDuenoPerfil = String(comentario.perfilId) === uid;

        if (!esAutor && !esDuenoPerfil) {
            return res.status(403).json({ mensaje: 'No tienes permiso para eliminar este comentario' });
        }

        // Borrar archivos físicos adjuntos si existen
        for (const adj of comentario.adjuntos || []) {
            try {
                const fileName = path.basename(adj.url);
                const fullPath = path.join(uploadDir, fileName);
                if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
            } catch {}
        }

        await comentario.deleteOne();
        res.json({ ok: true, id: req.params.comentarioId });
    } catch (error) {
        res.status(500).json({ mensaje: 'Error al eliminar comentario' });
    }
});

module.exports = router;