const API_URL = 'http://184.197.72.83/api/auth';

/* =========================================================================
   1. CURSOR PERSONALIZADO GLOBAL (ACELERADO POR GPU — SIN DUPLICADOS)
   ========================================================================= */
(function initQuantumCursor() {
    const dot = document.querySelector('.quantum-cursor-dot');
    const aura = document.querySelector('.quantum-cursor-aura');
    if (!dot || !aura) return;

    let mouseX = -100;
    let mouseY = -100;
    let auraX = -100;
    let auraY = -100;
    let visible = false;

    window.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        if (!visible) {
            visible = true;
            dot.style.opacity = '1';
            aura.style.opacity = '1';
        }
        dot.style.transform = `translate3d(${mouseX - 4}px, ${mouseY - 4}px, 0)`;
    }, { passive: true });

    document.addEventListener('mouseleave', () => {
        visible = false;
        dot.style.opacity = '0';
        aura.style.opacity = '0';
    });

    const animateAura = () => {
        auraX += (mouseX - auraX) * 0.2;
        auraY += (mouseY - auraY) * 0.2;
        aura.style.transform = `translate3d(${auraX - 20}px, ${auraY - 20}px, 0)`;
        requestAnimationFrame(animateAura);
    };
    requestAnimationFrame(animateAura);

    const interactiveSelector = [
        'a',
        'button',
        'input',
        'textarea',
        'select',
        '[role="button"]',
        '.playlist-item',
        '.song-row',
        '.cyber-card',
        '.winamp-player',
        '.quantum-mini-player'
    ].join(', ');

    document.addEventListener('mouseover', (e) => {
        if (e.target.closest(interactiveSelector)) {
            aura.classList.add('hovering');
        }
    });

    document.addEventListener('mouseout', (e) => {
        if (e.target.closest(interactiveSelector)) {
            aura.classList.remove('hovering');
        }
    });
})();

/* =========================================================================
   2. UTILIDADES DE VALIDACIÓN Y SESIÓN
   ========================================================================= */
function normalizarEmail(email) {
    return (email || '').trim().toLowerCase();
}

function emailValido(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function guardarSesion(data, token) {
    const authToken = token || data?.token;
    if (authToken) {
        sessionStorage.setItem('token', authToken);
    }

    const rawUser = (data?.usuario && typeof data.usuario === 'object')
        ? data.usuario
        : data;

    if (rawUser && typeof rawUser === 'object') {
        const usuarioNormalizado = {
            ...rawUser,
            id: rawUser.id || rawUser._id
        };
        delete usuarioNormalizado.token;
        sessionStorage.setItem('usuarioActivo', JSON.stringify(usuarioNormalizado));
    }
}

/* =========================================================================
   3. GESTIÓN DE SESIÓN Y NAVBAR EN VISTAS PÚBLICAS / HÍBRIDAS
   ========================================================================= */
document.addEventListener('DOMContentLoaded', () => {
    actualizarNavbar();
});

function actualizarNavbar() {
    const token = sessionStorage.getItem('token');
    const usuarioStr = sessionStorage.getItem('usuarioActivo');
    const usuario = usuarioStr ? JSON.parse(usuarioStr) : null;

    const navLogin = document.getElementById('navItemLogin');
    const navRegister = document.getElementById('navItemRegister');
    const navLogout = document.getElementById('navItemLogout');
    const userName = document.getElementById('userName');
    const brandHome = document.getElementById('brandHomeLink');
    const navHome = document.getElementById('navItemHome');

    if (token && usuario) {
        if (navLogin) navLogin.classList.add('d-none');
        if (navRegister) navRegister.classList.add('d-none');
        if (navLogout) navLogout.classList.remove('d-none');
        if (userName) userName.textContent = usuario.nombre || 'Perfil';
        if (brandHome) brandHome.setAttribute('href', 'Index_logged.html');
        if (navHome) navHome.setAttribute('href', 'Index_logged.html');
    } else {
        if (navLogin) navLogin.classList.remove('d-none');
        if (navRegister) navRegister.classList.remove('d-none');
        if (navLogout) navLogout.classList.add('d-none');
        if (brandHome) brandHome.setAttribute('href', 'index_notLogged.html');
        if (navHome) navHome.setAttribute('href', 'index_notLogged.html');
    }
}

function actualizarNavbarSesion() {
    actualizarNavbar();
}

function obtenerHeadersAuth() {
    const token = sessionStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
}

/* =========================================================================
   4. CIERRE DE SESIÓN
   ========================================================================= */
function cerrarSesion(event) {
    if (event) event.preventDefault();
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('usuarioActivo');
    sessionStorage.removeItem('hourtz_player_state_v1');
    window.location.replace('index_notLogged.html');
}

/* =========================================================================
   5. SINCRONIZACIÓN DE PERFIL, PLAYLISTS Y USUARIOS CON EL BACKEND
   ========================================================================= */
async function obtenerUsuarioCompleto() {
    const token = sessionStorage.getItem('token');
    const localStr = sessionStorage.getItem('usuarioActivo');
    const localUser = localStr ? JSON.parse(localStr) : null;

    if (!token) return localUser;

    try {
        const res = await fetch(`${API_URL}/perfil`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            const data = await res.json();
            const usuario = (data?.usuario && typeof data.usuario === 'object') ? data.usuario : data;
            sessionStorage.setItem('usuarioActivo', JSON.stringify(usuario));
            return usuario;
        }
        if (res.status === 401) {
            cerrarSesion();
            return null;
        }
    } catch (e) {
        console.error('Error al obtener perfil completo:', e);
    }
    return localUser;
}

async function guardarPerfilUsuario(datos) {
    const token = sessionStorage.getItem('token');
    if (!token) return { ok: false, mensaje: 'Sesión no válida.' };

    try {
        const res = await fetch(`${API_URL}/perfil`, {
            method: 'PUT',
            headers: obtenerHeadersAuth(),
            body: JSON.stringify(datos)
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok) {
            const usuario = (data?.usuario && typeof data.usuario === 'object') ? data.usuario : data;
            sessionStorage.setItem('usuarioActivo', JSON.stringify(usuario));
            return { ok: true, usuario };
        }
        return { ok: false, mensaje: data.mensaje || 'No se pudo actualizar el perfil.' };
    } catch (e) {
        console.error('Error en guardarPerfilUsuario:', e);
        return { ok: false, mensaje: 'Error de red al guardar el perfil.' };
    }
}

async function guardarPlaylistsUsuario(playlists) {
    const token = sessionStorage.getItem('token');
    if (!token) return { ok: false, mensaje: 'Sesión no válida.' };

    try {
        const res = await fetch(`${API_URL}/playlists`, {
            method: 'PUT',
            headers: obtenerHeadersAuth(),
            body: JSON.stringify({ playlists })
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok) {
            const localStr = sessionStorage.getItem('usuarioActivo');
            if (localStr) {
                const localUser = JSON.parse(localStr);
                localUser.playlists = playlists;
                sessionStorage.setItem('usuarioActivo', JSON.stringify(localUser));
            }
            return { ok: true, playlists };
        }
        return { ok: false, mensaje: data.mensaje || 'No se pudieron guardar las playlists.' };
    } catch (e) {
        console.error('Error en guardarPlaylistsUsuario:', e);
        return { ok: false, mensaje: 'Error de red al guardar las playlists.' };
    }
}

/* =========================================================================
   6. LOGIN
   ========================================================================= */
async function mostrarAlertalogin(event) {
    if (event) event.preventDefault();

    const emailInput = document.getElementById("email");
    const passInput =
        document.getElementById("password") ||
        document.querySelector('#login input[type="password"]') ||
        document.querySelector('input[type="password"]');

    if (!emailInput || !passInput) {
        alert("No se encontraron los campos del formulario.");
        return;
    }

    const identificador = normalizarEmail(emailInput.value);
    const password = passInput.value;

    if (!identificador || !password) {
        alert("Completa el correo/usuario y la contraseña.");
        return;
    }

    try {
        const res = await fetch(`${API_URL}/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ identificador, password })
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            alert(data.mensaje || "Credenciales inválidas.");
            return;
        }

        guardarSesion(data, data.token);
        actualizarNavbar();

        const toastHTML = document.getElementById("alertaExitologin");
        if (toastHTML) new bootstrap.Toast(toastHTML).show();

        setTimeout(() => {
            window.location.href = "Index_logged.html";
        }, 1200);

    } catch (error) {
        console.error("Error de login:", error);
        alert("No se pudo conectar con el servidor.");
    }
}

/* =========================================================================
   7. REGISTRO
   ========================================================================= */
async function mostrarAlertaregister(event) {
    if (event) event.preventDefault();

    const nombre = document.getElementById("nombre")?.value.trim();
    const usuario = document.getElementById("user")?.value.trim();
    const email = normalizarEmail(document.getElementById("email")?.value);
    const telefono = document.getElementById("telefono")?.value.trim() || "";
    const pass = document.getElementById("contraseña")?.value;
    const passC = document.getElementById("contraseñaC")?.value;

    if (!nombre || !usuario || !email || !pass || !passC) {
        alert("Faltan campos obligatorios.");
        return;
    }

    if (nombre.length < 3) {
        alert("El nombre debe tener al menos 3 caracteres.");
        return;
    }

    if (usuario.length < 3) {
        alert("El nombre de usuario debe tener al menos 3 caracteres.");
        return;
    }

    if (!emailValido(email)) {
        alert("El correo no tiene un formato válido.");
        return;
    }

    if (pass.length < 8) {
        alert("La contraseña debe tener al menos 8 caracteres.");
        return;
    }

    if (pass !== passC) {
        alert("Las contraseñas no coinciden.");
        return;
    }

    try {
        const res = await fetch(`${API_URL}/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nombre, usuario, email, password: pass, telefono })
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            alert(data.mensaje || "No se pudo completar el registro.");
            return;
        }

        guardarSesion(data, data.token);
        actualizarNavbar();

        const toastHTML = document.getElementById("alertaExitoregister");
        if (toastHTML) new bootstrap.Toast(toastHTML).show();

        setTimeout(() => {
            window.location.href = "Index_logged.html";
        }, 1200);

    } catch (error) {
        console.error("Error de registro:", error);
        alert("No se pudo conectar con el servidor.");
    }
}
/* =========================================================================
   8. PERSISTENCIA DEL REPRODUCTOR GLOBAL (CROSS-PAGE) — v5
   ========================================================================= */
const PLAYER_STORAGE_KEY = 'hourtz_player_state_v1';

function _savePlayerState(player) {
    if (!player || !player.audio) return;
    if (player.__leaving) return;
    try {
        sessionStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify({
            cola: Array.isArray(player.cola) ? player.cola : [],
            indiceActual: typeof player.indiceActual === 'number' ? player.indiceActual : -1,
            tiempoActual: player.audio.currentTime || 0,
            volumen: typeof player.volumen === 'number' ? player.volumen : 25,
            reproduciendo: !player.audio.paused
        }));
    } catch {}
}

function _loadPlayerState() {
    try {
        const raw = sessionStorage.getItem(PLAYER_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch { return null; }
}

function _waitCanPlay(audio, timeoutMs = 6000) {
    return new Promise((resolve) => {
        if (!audio) return resolve(false);
        if (audio.readyState >= 3) return resolve(true);
        let done = false;
        const finish = (ok) => { if (done) return; done = true; cleanup(); resolve(ok); };
        const onCanPlay = () => finish(true);
        const onError = () => finish(false);
        const timer = setTimeout(() => finish(false), timeoutMs);
        const cleanup = () => {
            clearTimeout(timer);
            audio.removeEventListener('canplay', onCanPlay);
            audio.removeEventListener('error', onError);
        };
        audio.addEventListener('canplay', onCanPlay, { once: true });
        audio.addEventListener('error', onError, { once: true });
    });
}

async function setupPlayerPersistence(player) {
    if (!player || !player.audio) return;
    if (player.__persistenceSetup) return;
    player.__persistenceSetup = true;
    window.__hourtzPlayer = player;

    // ---------- 1) RESTAURAR ESTADO ----------
    const state = _loadPlayerState();
    if (state && Array.isArray(state.cola) && state.cola.length > 0
        && state.indiceActual >= 0 && state.cola[state.indiceActual]?.audio) {

        player.cola = state.cola;
        player.indiceActual = state.indiceActual;
        player.volumen = typeof state.volumen === 'number' ? state.volumen : 25;
        player.volumenPrevio = player.volumen;
        player.audio.volume = player.volumen / 100;

        player.audio.src = state.cola[state.indiceActual].audio;
        const ok = await _waitCanPlay(player.audio);

        if (ok) {
            const dur = player.audio.duration;
            if (isFinite(dur) && dur > 0 && state.tiempoActual > 0) {
                try { player.audio.currentTime = Math.min(state.tiempoActual, dur - 0.15); } catch {}
            }
            if (typeof player.duracion !== 'undefined') {
                player.duracion = isFinite(dur) ? dur : 0;
            }
            if (state.reproduciendo) {
                try {
                    await player.audio.play();
                    player.reproduciendo = true;
                } catch {
                    // Autoplay bloqueado → reintentar en el próximo click
                    player._pendingResume = true;
                }
            }
        } else {
            player._pendingResume = !!state.reproduciendo;
        }
    }

    // ---------- 2) SINCRONIZAR DURACIÓN ----------
    const syncDuration = () => {
        if (typeof player.duracion !== 'undefined') {
            player.duracion = isFinite(player.audio.duration) ? player.audio.duration : 0;
        }
    };
    player.audio.addEventListener('loadedmetadata', syncDuration);
    player.audio.addEventListener('durationchange', syncDuration);

    // ---------- 3) GUARDADO PERIÓDICO ----------
    let lastSave = 0;
    player.audio.addEventListener('timeupdate', () => {
        if (player.__leaving) return;
        const now = Date.now();
        if (now - lastSave < 1200) return;
        lastSave = now;
        _savePlayerState(player);
    });
    player.audio.addEventListener('pause', () => {
        if (player.__leaving) return;
        _savePlayerState(player);
    });
    player.audio.addEventListener('ended', () => _savePlayerState(player));

    // ---------- 4) AL SALIR: snapshot + PAUSA inmediata ----------
    // Pausar AHORA es lo que evita que el audio viejo se solape con el nuevo.
    // "shouldPlay" respeta la intención del usuario (si estaba en _pendingResume,
    // significa que quería escuchar → guardamos reproduciendo:true).
    const onLeave = () => {
        if (!player.audio) return;
        player.__leaving = true;
        const shouldPlay = !player.audio.paused || player._pendingResume;
        try {
            sessionStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify({
                cola: Array.isArray(player.cola) ? player.cola : [],
                indiceActual: typeof player.indiceActual === 'number' ? player.indiceActual : -1,
                tiempoActual: player.audio.currentTime || 0,
                volumen: typeof player.volumen === 'number' ? player.volumen : 25,
                reproduciendo: shouldPlay
            }));
        } catch {}
        try { player.audio.pause(); } catch {}
    };
    window.addEventListener('pagehide', onLeave);
    window.addEventListener('beforeunload', onLeave);

    // ---------- 5) AL VOLVER (bfcache) ----------
    window.addEventListener('pageshow', (e) => {
        player.__leaving = false;
        if (e.persisted) {
            const st = _loadPlayerState();
            if (st?.reproduciendo && player.audio?.paused) {
                player._pendingResume = true;
            }
        }
    });

    // ---------- 6) REINTENTO EN CLICK (ignora links de navegación) ----------
    document.addEventListener('click', async (e) => {
        if (!player._pendingResume || !player.audio?.paused) return;
        // Si el click es sobre un link, dejamos que la navegación siga
        // (el pagehide se encargará de guardar reproduciendo:true).
        if (e.target.closest('a[href]')) return;

        const track = player.cola[player.indiceActual];
        if (!track?.audio) return;
        if (player.audio.readyState < 3 || !isFinite(player.audio.duration) || player.audio.duration <= 0) {
            player.audio.src = track.audio;
            player.audio.load();
        }
        const ok = await _waitCanPlay(player.audio);
        if (!ok) return;
        const st = _loadPlayerState();
        if (st && st.tiempoActual > 0 && isFinite(player.audio.duration)) {
            try { player.audio.currentTime = Math.min(st.tiempoActual, player.audio.duration - 0.15); } catch {}
        }
        try {
            await player.audio.play();
            player._pendingResume = false;
            player.reproduciendo = true;
        } catch {}
    });

    // ---------- 7) HELPER PLAY SEGURO ----------
    window.__hourtzSafePlay = async function(audio, track) {
        if (!audio) return;
        if (!audio.src && track?.audio) {
            audio.src = track.audio;
            audio.load();
        }
        if (audio.readyState < 3) {
            const ok = await _waitCanPlay(audio);
            if (!ok) return;
        }
        try { await audio.play(); } catch (e) { console.error('[Player] play:', e); }
    };
}

/* ==========================================================================
   MOTOR 3D THREE.JS — ESFERA FFT DINÁMICA, LETRAS EN VIVO & AGUJERO NEGRO
   ========================================================================== */
(function () {
    let THREE_MOD = null;

    async function cargarThree() {
        if (THREE_MOD) return THREE_MOD;
        THREE_MOD = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
        return THREE_MOD;
    }

    // Estilos del contenedor, esfera, interruptor [3D | LETRA] y panel de letras sincronizadas
    if (!document.getElementById('hourtz-three-styles')) {
        const st = document.createElement('style');
        st.id = 'hourtz-three-styles';
        st.textContent = `
            .visualizer-container {
                height: 300px !important;
                cursor: crosshair;
                position: relative;
                overflow: hidden;
            }
            .offcanvas-cover {
                width: 104px !important;
                height: 104px !important;
                box-shadow: 0 0 24px rgba(0, 240, 255, 0.28), inset 0 0 12px rgba(0, 0, 0, 0.85) !important;
                border: 1px solid rgba(0, 240, 255, 0.38) !important;
                transition: opacity 0.35s ease, transform 0.35s ease !important;
            }
            .visualizer-container.lyrics-active {
                cursor: default;
            }
            .visualizer-container.lyrics-active .offcanvas-cover {
                opacity: 0.12 !important;
                transform: scale(0.9) !important;
            }
            #threeAudioVisualizer {
                transition: opacity 0.35s ease;
            }
            .visualizer-container.lyrics-active #threeAudioVisualizer {
                opacity: 0.06 !important;
            }

            /* Interruptor superior [ 3D | LETRA ] */
            .hourtz-vis-switch {
                position: absolute;
                top: 10px;
                right: 12px;
                z-index: 15;
                display: inline-flex;
                background: rgba(5, 8, 15, 0.85);
                border: 1px solid rgba(0, 240, 255, 0.34);
                border-radius: 999px;
                padding: 2px;
                backdrop-filter: blur(8px);
                box-shadow: 0 0 14px rgba(0, 240, 255, 0.14);
            }
            .hourtz-vis-switch button {
                background: transparent;
                border: none;
                color: rgba(226, 232, 240, 0.62);
                font-family: monospace;
                font-size: 0.68rem;
                letter-spacing: 0.08em;
                padding: 4px 10px;
                border-radius: 999px;
                cursor: pointer;
                transition: all 0.22s ease;
            }
            .hourtz-vis-switch button:hover {
                color: #ffffff;
            }
            .hourtz-vis-switch button.active {
                background: rgba(0, 240, 255, 0.18);
                color: #00f0ff;
                text-shadow: 0 0 8px rgba(0, 240, 255, 0.65);
                box-shadow: inset 0 0 8px rgba(0, 240, 255, 0.25);
            }

            /* Panel de Letras en Tiempo Real */
            #hourtzLyricsPanel {
                position: absolute;
                inset: 38px 10px 8px 10px;
                z-index: 12;
                display: flex;
                flex-direction: column;
                opacity: 0;
                pointer-events: none;
                transform: translateY(6px);
                transition: opacity 0.3s ease, transform 0.3s ease;
            }
            .visualizer-container.lyrics-active #hourtzLyricsPanel {
                opacity: 1;
                pointer-events: auto;
                transform: translateY(0);
            }
            .hourtz-lyrics-meta {
                text-align: center;
                font-family: monospace;
                font-size: 0.62rem;
                letter-spacing: 0.1em;
                color: rgba(0, 240, 255, 0.72);
                margin-bottom: 4px;
                text-transform: uppercase;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                padding: 0 8px;
            }
            .hourtz-lyrics-scroll {
                flex: 1;
                overflow-y: auto;
                padding: 58px 14px 72px 14px;
                text-align: center;
                scrollbar-width: none;
                mask-image: linear-gradient(to bottom, transparent 0%, #000 18%, #000 82%, transparent 100%);
                -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 18%, #000 82%, transparent 100%);
            }
            .hourtz-lyrics-scroll::-webkit-scrollbar {
                display: none;
            }
            .hourtz-lyric-line {
                font-size: 0.88rem;
                line-height: 1.55;
                color: rgba(226, 232, 240, 0.36);
                margin: 7px 0;
                padding: 3px 8px;
                border-radius: 6px;
                transition: color 0.25s ease, transform 0.25s ease, text-shadow 0.25s ease;
                cursor: pointer;
                user-select: none;
            }
            .hourtz-lyric-line:hover {
                color: rgba(226, 232, 240, 0.8);
            }
            .hourtz-lyric-line.past {
                color: rgba(148, 163, 184, 0.28);
            }
            .hourtz-lyric-line.active {
                color: #00f0ff;
                font-weight: 600;
                transform: scale(1.05);
                text-shadow: 0 0 14px rgba(0, 240, 255, 0.65);
            }
            .hourtz-lyric-line.plain {
                color: rgba(226, 232, 240, 0.84);
                cursor: default;
                font-size: 0.84rem;
            }
            .hourtz-lyrics-empty {
                margin-top: 44px;
                font-family: monospace;
                font-size: 0.74rem;
                color: rgba(148, 163, 184, 0.78);
                letter-spacing: 0.06em;
            }
        `;
        document.head.appendChild(st);
    }

    // Habilitar CORS automáticamente en streams externos para leer frecuencias FFT reales
    const origSrcDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
    if (origSrcDesc && origSrcDesc.set && !HTMLMediaElement.prototype._hourtzCorsHooked) {
        HTMLMediaElement.prototype._hourtzCorsHooked = true;
        Object.defineProperty(HTMLMediaElement.prototype, 'src', {
            get() {
                return origSrcDesc.get.call(this);
            },
            set(val) {
                if (val && typeof val === 'string' && /^https?:\/\//i.test(val) && !this._noCorsFallback) {
                    this.crossOrigin = 'anonymous';
                } else if (this._noCorsFallback) {
                    this.removeAttribute('crossorigin');
                }
                return origSrcDesc.set.call(this, val);
            },
            configurable: true
        });

        window.addEventListener('error', (ev) => {
            const el = ev.target;
            if (el && el.tagName === 'AUDIO' && el.crossOrigin === 'anonymous' && !el._noCorsFallback) {
                const failedSrc = el.currentSrc || el.src;
                el._noCorsFallback = true;
                el.removeAttribute('crossorigin');
                if (failedSrc) {
                    el.src = failedSrc;
                    el.load();
                    el.play().catch(() => {});
                }
            }
        }, true);
    }

    function crearTexturaParticula(THREE) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(255, 255, 255, 1)');
        g.addColorStop(0.32, 'rgba(180, 248, 255, 0.85)');
        g.addColorStop(0.7, 'rgba(0, 240, 255, 0.18)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 64);
        return new THREE.CanvasTexture(c);
    }

    function obtenerEstadoReproductor() {
        try {
            if (window.Alpine && typeof window.Alpine.$data === 'function') {
                const bodyData = window.Alpine.$data(document.body);
                if (bodyData && (bodyData.cancionActual || 'audio' in bodyData || 'reproduciendo' in bodyData)) {
                    return bodyData;
                }
                const scopes = document.querySelectorAll('[x-data]');
                for (const el of scopes) {
                    const d = window.Alpine.$data(el);
                    if (d && (d.cancionActual || 'audio' in d || 'reproduciendo' in d)) {
                        return d;
                    }
                }
            }
        } catch (_) {}
        return window.__hourtzPlayer || null;
    }

    /* ----------------------------------------------------------------------
       1. SISTEMA DE LETRAS SINCRONIZADAS EN TIEMPO REAL (MULTI-FALLBACK)
       ---------------------------------------------------------------------- */
    window.HourtzLyricsManager = {
        mode: '3d', // '3d' | 'lyrics'
        cache: new Map(),
        currentKey: '',
        lines: [],
        isSynced: false,
        activeIndex: -1,
        containerEl: null,
        panelEl: null,
        scrollEl: null,
        metaEl: null,
        btn3d: null,
        btnLyrics: null,
        watcherId: null,

        mount(container) {
            if (!container) return;
            this.containerEl = container;

            if (!container.querySelector('.hourtz-vis-switch')) {
                const sw = document.createElement('div');
                sw.className = 'hourtz-vis-switch';
                sw.innerHTML = `
                    <button type="button" data-mode="3d" class="active">3D</button>
                    <button type="button" data-mode="lyrics">LETRA</button>
                `;
                container.appendChild(sw);

                this.btn3d = sw.querySelector('[data-mode="3d"]');
                this.btnLyrics = sw.querySelector('[data-mode="lyrics"]');

                this.btn3d.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.setMode('3d');
                });
                this.btnLyrics.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.setMode('lyrics');
                });
            }

            if (!document.getElementById('hourtzLyricsPanel')) {
                const panel = document.createElement('div');
                panel.id = 'hourtzLyricsPanel';
                panel.innerHTML = `
                    <div class="hourtz-lyrics-meta">LYRICS_SYNC // STANDBY</div>
                    <div class="hourtz-lyrics-scroll">
                        <div class="hourtz-lyrics-empty">REPRODUCE UNA PISTA PARA CARGAR LA LETRA</div>
                    </div>
                `;
                container.appendChild(panel);
                this.panelEl = panel;
                this.metaEl = panel.querySelector('.hourtz-lyrics-meta');
                this.scrollEl = panel.querySelector('.hourtz-lyrics-scroll');
            }

            this.startWatcher();
        },

        setMode(newMode) {
            this.mode = newMode;
            if (!this.containerEl) return;

            if (newMode === 'lyrics') {
                this.containerEl.classList.add('lyrics-active');
                this.btn3d?.classList.remove('active');
                this.btnLyrics?.classList.add('active');
                window.HourtzThreePlayer?.stop();
                this.checkTrackAndLoad(true);
            } else {
                this.containerEl.classList.remove('lyrics-active');
                this.btnLyrics?.classList.remove('active');
                this.btn3d?.classList.add('active');
                window.HourtzThreePlayer?.start();
            }
        },

        getTrackMetadata() {
            const state = obtenerEstadoReproductor();
            const track = state?.cancionActual;

            let title = track?.titulo || track?.title || track?.nombre || track?.name || '';
            let artist = track?.artista || track?.artist || track?.autor || track?.user?.name || '';

            // Respaldo: leer desde los elementos visibles dentro del offcanvas si Alpine usa otra estructura
            if (!title) {
                const offcanvas = document.getElementById('reproductorLateral');
                if (offcanvas) {
                    const titleNode = offcanvas.querySelector('[x-text*="titulo"], [x-text*="title"], h5, h6');
                    const artistNode = offcanvas.querySelector('[x-text*="artista"], [x-text*="artist"]');
                    if (titleNode) title = titleNode.textContent.trim();
                    if (artistNode) artist = artistNode.textContent.trim();
                }
            }

            const duration = (state?.audio && Number.isFinite(state.audio.duration))
                ? state.audio.duration
                : (track?.duration || 0);

            return { title: String(title || '').trim(), artist: String(artist || '').trim(), duration };
        },

        cleanMetadata(text) {
            return String(text || '')
                // Quitar etiquetas entre paréntesis o corchetes: (Slowed), [Official Audio], (Sub Español), etc.
                .replace(/\(([^)]*(official|lyric|letra|audio|video|visualizer|explicit|clean|remaster|slowed|reverb|sped|nightcore|remix|bass|8d|hq|hd|sub|traduc|live|acoustic|edit|version)[^)]*)\)/gi, '')
                .replace(/\[([^\]]*(official|lyric|letra|audio|video|visualizer|explicit|clean|remaster|slowed|reverb|sped|nightcore|remix|bass|8d|hq|hd|sub|traduc|live|acoustic|edit|version)[^\]]*)\]/gi, '')
                // Quitar colaboraciones (ft. X, feat. Y)
                .replace(/[\(\[]?\b(ft\.|feat\.|featuring|prod\. by)\b.*$/gi, '')
                // Quitar sufijos sueltos tras guión tipo "Canción - Slowed + Reverb"
                .replace(/\s+[-–—]\s*(slowed|reverb|sped up|nightcore|remix|lyrics|letra|official|audio|video|sub español).*$/gi, '')
                .replace(/[|•]/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
        },

        parseArtistAndTitle(artistRaw, titleRaw) {
            const cleanArtist = this.cleanMetadata(artistRaw);
            const cleanTitle = this.cleanMetadata(titleRaw);

            // Muchos uploads en Audius ponen "Artista Real - Nombre Canción" dentro del título
            const dashMatch = cleanTitle.match(/^(.+?)\s+[-–—]\s+(.+)$/);
            if (dashMatch) {
                return {
                    extractedArtist: dashMatch[1].trim(),
                    extractedTitle: dashMatch[2].trim(),
                    uploaderArtist: cleanArtist,
                    rawCleanTitle: cleanTitle
                };
            }

            return {
                extractedArtist: '',
                extractedTitle: cleanTitle,
                uploaderArtist: cleanArtist,
                rawCleanTitle: cleanTitle
            };
        },

        parseLRC(lrcText) {
            const rows = String(lrcText || '').split(/\r?\n/);
            const parsed = [];
            const timeRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

            for (const row of rows) {
                const matches = [...row.matchAll(timeRegex)];
                if (!matches.length) continue;
                const lyricText = row.replace(timeRegex, '').trim();
                for (const m of matches) {
                    const mins = parseInt(m[1], 10) || 0;
                    const secs = parseInt(m[2], 10) || 0;
                    const msRaw = m[3] || '0';
                    const ms = parseInt(msRaw.padEnd(3, '0').slice(0, 3), 10) || 0;
                    parsed.push({
                        time: mins * 60 + secs + ms / 1000,
                        text: lyricText || '♪'
                    });
                }
            }
            return parsed.sort((a, b) => a.time - b.time);
        },

        pickBestMatch(candidates, targetDuration) {
            if (!Array.isArray(candidates) || candidates.length === 0) return null;

            const valid = candidates.filter((item) => item && (item.syncedLyrics || item.plainLyrics));
            if (valid.length === 0) return null;

            // Puntuar dando prioridad a letras sincronizadas y duración cercana al audio real
            const scored = valid.map((item) => {
                let score = item.syncedLyrics ? 100 : 40;
                if (targetDuration > 10 && item.duration) {
                    const diff = Math.abs(item.duration - targetDuration);
                    if (diff <= 4) score += 50;
                    else if (diff <= 10) score += 25;
                    else if (diff > 35) score -= 35;
                }
                return { item, score };
            });

            scored.sort((a, b) => b.score - a.score);
            return scored[0].item;
        },

        async queryLrclib(url, targetDuration) {
            try {
                const res = await fetch(url);
                if (!res.ok) return null;
                const data = await res.json();
                if (Array.isArray(data)) return this.pickBestMatch(data, targetDuration);
                if (data && (data.syncedLyrics || data.plainLyrics)) return data;
            } catch (_) {}
            return null;
        },

        async fetchLyrics(artistRaw, titleRaw, duration = 0) {
            const parsed = this.parseArtistAndTitle(artistRaw, titleRaw);
            const titleQuery = parsed.extractedTitle;
            const primaryArtist = parsed.extractedArtist || parsed.uploaderArtist;
            const key = `${artistRaw.toLowerCase()}::${titleRaw.toLowerCase()}`;

            if (!titleQuery) {
                this.renderEmpty('SIN METADATOS DE PISTA');
                return;
            }

            if (this.cache.has(key)) {
                this.applyLyricsData(this.cache.get(key));
                return;
            }

            const displayLabel = primaryArtist ? `${primaryArtist} - ${titleQuery}` : titleQuery;
            if (this.metaEl) this.metaEl.textContent = `BUSCANDO // ${displayLabel}`;
            if (this.scrollEl) {
                this.scrollEl.innerHTML = `<div class="hourtz-lyrics-empty">ESCANEANDO LETRA PARA:<br><span style="color:#00f0ff">${this.escapeHTML(displayLabel)}</span></div>`;
            }

            try {
                let record = null;

                // 1. Si el título traía "Artista - Canción", buscar con ese artista extraído
                if (parsed.extractedArtist) {
                    record = await this.queryLrclib(
                        `https://lrclib.net/api/search?artist_name=${encodeURIComponent(parsed.extractedArtist)}&track_name=${encodeURIComponent(titleQuery)}`,
                        duration
                    );
                }

                // 2. Buscar con el artista de Audius + título limpio
                if (!record && parsed.uploaderArtist) {
                    record = await this.queryLrclib(
                        `https://lrclib.net/api/search?artist_name=${encodeURIComponent(parsed.uploaderArtist)}&track_name=${encodeURIComponent(titleQuery)}`,
                        duration
                    );
                }

                // 3. Buscar SOLO por título limpio (clave cuando el uploader en Audius es un canal/usuario genérico)
                if (!record) {
                    record = await this.queryLrclib(
                        `https://lrclib.net/api/search?track_name=${encodeURIComponent(titleQuery)}`,
                        duration
                    );
                }

                // 4. Búsqueda libre por palabras clave si el título era compuesto
                if (!record && parsed.rawCleanTitle !== titleQuery) {
                    record = await this.queryLrclib(
                        `https://lrclib.net/api/search?q=${encodeURIComponent(parsed.rawCleanTitle)}`,
                        duration
                    );
                }

                // 5. Respaldo secundario en lyrics.ovh (letra plana) si LRCLIB no la tiene
                let fallbackPlain = '';
                if (!record && primaryArtist) {
                    try {
                        const resOvh = await fetch(`https://api.lyrics.ovh/v1/${encodeURIComponent(primaryArtist)}/${encodeURIComponent(titleQuery)}`);
                        if (resOvh.ok) {
                            const ovhData = await resOvh.json();
                            if (ovhData?.lyrics) fallbackPlain = ovhData.lyrics;
                        }
                    } catch (_) {}
                }

                const result = {
                    label: displayLabel,
                    synced: record?.syncedLyrics ? this.parseLRC(record.syncedLyrics) : [],
                    plain: record?.plainLyrics || fallbackPlain || ''
                };

                this.cache.set(key, result);
                if (this.currentKey === key) {
                    this.applyLyricsData(result);
                }
            } catch (_) {
                this.renderEmpty('ERROR DE RED AL CONSULTAR LETRAS');
            }
        },

        applyLyricsData(data) {
            this.activeIndex = -1;
            const tag = data.label ? ` // ${data.label}` : '';

            if (data.synced && data.synced.length > 0) {
                this.isSynced = true;
                this.lines = data.synced;
                if (this.metaEl) this.metaEl.textContent = `SYNCED_LRC${tag}`;
                this.scrollEl.innerHTML = this.lines
                    .map((line, idx) => `<div class="hourtz-lyric-line" data-idx="${idx}" data-time="${line.time}">${this.escapeHTML(line.text)}</div>`)
                    .join('');

                this.scrollEl.querySelectorAll('.hourtz-lyric-line').forEach((el) => {
                    el.addEventListener('click', () => {
                        const t = parseFloat(el.dataset.time);
                        const state = obtenerEstadoReproductor();
                        if (state?.audio && !Number.isNaN(t)) {
                            state.audio.currentTime = t;
                            if (state.audio.paused) state.audio.play().catch(() => {});
                        }
                    });
                });
            } else if (data.plain) {
                this.isSynced = false;
                this.lines = [];
                if (this.metaEl) this.metaEl.textContent = `PLAIN_LYRICS${tag}`;
                const plainLines = data.plain.split(/\r?\n/).filter((l) => l.trim().length > 0);
                this.scrollEl.innerHTML = plainLines
                    .map((l) => `<div class="hourtz-lyric-line plain">${this.escapeHTML(l)}</div>`)
                    .join('');
                this.scrollEl.scrollTop = 0;
            } else {
                this.renderEmpty(`SIN LETRA INDEXADA PARA:${data.label ? `<br><span style="color:#00f0ff">${this.escapeHTML(data.label)}</span>` : ''}`);
            }
        },

        renderEmpty(htmlMsg) {
            this.isSynced = false;
            this.lines = [];
            this.activeIndex = -1;
            if (this.metaEl) this.metaEl.textContent = 'LYRICS_STATUS // 404';
            if (this.scrollEl) {
                this.scrollEl.innerHTML = `<div class="hourtz-lyrics-empty">${htmlMsg}</div>`;
            }
        },

        escapeHTML(str) {
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
        },

        checkTrackAndLoad(force = false) {
            const { title, artist, duration } = this.getTrackMetadata();
            if (!title) return;

            const key = `${artist.toLowerCase()}::${title.toLowerCase()}`;
            if (force || key !== this.currentKey) {
                this.currentKey = key;
                this.fetchLyrics(artist, title, duration);
            }
        },

        syncTime() {
            if (this.mode !== 'lyrics' || !this.isSynced || !this.lines.length) return;
            const state = obtenerEstadoReproductor();
            const audio = state?.audio;
            if (!audio) return;

            const now = audio.currentTime + 0.15;
            let idx = -1;
            for (let i = 0; i < this.lines.length; i++) {
                if (this.lines[i].time <= now) idx = i;
                else break;
            }

            if (idx !== this.activeIndex) {
                this.activeIndex = idx;
                const domLines = this.scrollEl?.querySelectorAll('.hourtz-lyric-line');
                if (!domLines) return;

                domLines.forEach((el, i) => {
                    el.classList.toggle('active', i === idx);
                    el.classList.toggle('past', idx >= 0 && i < idx);
                });

                if (idx >= 0 && domLines[idx]) {
                    domLines[idx].scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }
        },

        startWatcher() {
            if (this.watcherId) return;
            this.watcherId = setInterval(() => {
                const offcanvas = document.getElementById('reproductorLateral');
                if (!offcanvas || !offcanvas.classList.contains('show')) return;
                this.checkTrackAndLoad(false);
                this.syncTime();
            }, 180);
        }
    };

    /* ----------------------------------------------------------------------
       2. ANALIZADOR DE FRECUENCIAS CON RANGO DINÁMICO REAL (CALMA VS POTENCIA)
       ---------------------------------------------------------------------- */
    const RealAudioEngine = {
        ctx: null,
        analyser: null,
        freqData: null,
        timeData: null,
        connectedAudio: null,

        attach(audioEl) {
            if (!audioEl) return false;
            try {
                if (!this.ctx) {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    if (!AudioCtx) return false;
                    this.ctx = new AudioCtx();
                    this.analyser = this.ctx.createAnalyser();
                    this.analyser.fftSize = 1024;
                    this.analyser.smoothingTimeConstant = 0.78;
                    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
                    this.timeData = new Uint8Array(this.analyser.fftSize);
                }
                if (this.ctx.state === 'suspended') {
                    this.ctx.resume().catch(() => {});
                }
                if (this.connectedAudio !== audioEl) {
                    if (!audioEl.crossOrigin && /^https?:\/\//i.test(audioEl.src || '')) {
                        audioEl.crossOrigin = 'anonymous';
                    }
                    const source = this.ctx.createMediaElementSource(audioEl);
                    source.connect(this.analyser);
                    this.analyser.connect(this.ctx.destination);
                    this.connectedAudio = audioEl;
                }
                return true;
            } catch (_) {
                return false;
            }
        },

        sample(audioEl) {
            if (!this.attach(audioEl) || !this.analyser) return null;
            this.analyser.getByteFrequencyData(this.freqData);
            this.analyser.getByteTimeDomainData(this.timeData);

            let check = 0;
            for (let i = 0; i < 96; i += 2) check += this.freqData[i];
            if (check === 0) return null;

            const avg = (a, b) => {
                let s = 0;
                const n = Math.max(1, b - a);
                for (let i = a; i < b && i < this.freqData.length; i++) s += this.freqData[i];
                return s / (n * 255);
            };

            const rawSub = avg(0, 4);
            const rawLowMid = avg(4, 14);
            const rawMids = avg(14, 65);
            const rawTreble = avg(65, 220);

            const totalDensity = rawSub * 0.42 + rawLowMid * 0.30 + rawMids * 0.20 + rawTreble * 0.08;

            const expand = (val, floor, exp) => {
                const clean = Math.max(0, (val - floor) / (1 - floor));
                return Math.pow(clean, exp);
            };

            const densityFactor = 0.25 + expand(totalDensity, 0.14, 1.55) * 1.85;
            const subBass = Math.min(1.25, expand(rawSub, 0.24, 2.15) * densityFactor);
            const mids = Math.min(1.0, expand(rawMids, 0.20, 1.95) * (0.35 + densityFactor * 0.75));
            const treble = Math.min(1.0, expand(rawTreble, 0.16, 1.85) * (0.35 + densityFactor * 0.75));

            return {
                real: true,
                freqData: this.freqData,
                timeData: this.timeData,
                subBass,
                mids,
                treble,
                densityFactor
            };
        }
    };

    /* ----------------------------------------------------------------------
       3. ESFERA 3D COMPACTA DESARMABLE CON EL MOUSE + DINÁMICA CALMA/POTENTE
       ---------------------------------------------------------------------- */
    window.HourtzThreePlayer = {
        inicializado: false,
        activo: false,
        renderer: null,
        scene: null,
        camera: null,
        rafId: null,
        mouseNDC: null,
        mouseActive: false,

        async init(canvasId = 'audioVisualizer') {
            const oldCanvas = document.getElementById(canvasId);
            if (!oldCanvas) return;

            const container = oldCanvas.parentElement || oldCanvas;
            window.HourtzLyricsManager?.mount(container);

            const state = obtenerEstadoReproductor();
            if (state?.audio) RealAudioEngine.attach(state.audio);

            if (this.inicializado) {
                this.resize();
                if (window.HourtzLyricsManager?.mode !== 'lyrics') {
                    this.start();
                }
                return;
            }

            let THREE;
            try {
                THREE = await cargarThree();
            } catch (err) {
                console.warn('No se pudo cargar Three.js:', err);
                return;
            }

            let canvas = document.getElementById('threeAudioVisualizer');
            if (!canvas) {
                canvas = document.createElement('canvas');
                canvas.id = 'threeAudioVisualizer';
                Object.assign(canvas.style, {
                    position: 'absolute',
                    inset: '0',
                    width: '100%',
                    height: '100%',
                    zIndex: '1',
                    pointerEvents: 'none'
                });
                container.insertBefore(canvas, oldCanvas);
            }
            oldCanvas.style.display = 'none';

            const w = Math.max(container.clientWidth || 350, 220);
            const h = Math.max(container.clientHeight || 300, 220);

            this.scene = new THREE.Scene();
            this.camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 100);
            this.camera.position.set(0, 0, 4.65);

            this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
            this.renderer.setSize(w, h, false);
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

            this.mouseNDC = new THREE.Vector2(99, 99);
            const raycaster = new THREE.Raycaster();
            const hitSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1.42);
            const hitPointWorld = new THREE.Vector3();
            const hitPointLocal = new THREE.Vector3();

            const sphereGroup = new THREE.Group();
            this.scene.add(sphereGroup);

            const COUNT = 3400;
            const BASE_RADIUS = 1.24;
            const positions = new Float32Array(COUNT * 3);
            const colors = new Float32Array(COUNT * 3);
            const normals = new Float32Array(COUNT * 3);
            const velocities = new Float32Array(COUNT * 3);
            const scatterDirs = new Float32Array(COUNT * 3);
            const binIndices = new Int32Array(COUNT);
            const latAngles = new Float32Array(COUNT);
            const lonAngles = new Float32Array(COUNT);

            const goldenRatio = (1 + Math.sqrt(5)) / 2;
            const cDeepCyan = new THREE.Color(0x0088aa);
            const cBrightCyan = new THREE.Color(0x00f0ff);
            const cIceWhite = new THREE.Color(0xe0fcff);

            for (let i = 0; i < COUNT; i++) {
                const y = 1 - (i / (COUNT - 1)) * 2;
                const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
                const theta = (2 * Math.PI * i) / goldenRatio;

                const nx = Math.cos(theta) * radiusAtY;
                const ny = y;
                const nz = Math.sin(theta) * radiusAtY;

                normals[i * 3] = nx;
                normals[i * 3 + 1] = ny;
                normals[i * 3 + 2] = nz;

                positions[i * 3] = nx * BASE_RADIUS;
                positions[i * 3 + 1] = ny * BASE_RADIUS;
                positions[i * 3 + 2] = nz * BASE_RADIUS;

                const rx = nx + (Math.random() - 0.5) * 1.4;
                const ry = ny + (Math.random() - 0.5) * 1.4;
                const rz = nz + (Math.random() - 0.5) * 1.4;
                const rLen = Math.hypot(rx, ry, rz) || 1;
                scatterDirs[i * 3] = rx / rLen;
                scatterDirs[i * 3 + 1] = ry / rLen;
                scatterDirs[i * 3 + 2] = rz / rLen;

                const latNorm = Math.abs(y);
                binIndices[i] = Math.min(180, 1 + Math.floor(Math.pow(latNorm, 2.2) * 165));
                latAngles[i] = Math.acos(Math.max(-1, Math.min(1, ny)));
                lonAngles[i] = Math.atan2(nz, nx);

                const baseCol = cDeepCyan.clone().lerp(cBrightCyan, 1 - latNorm * 0.55);
                colors[i * 3] = baseCol.r;
                colors[i * 3 + 1] = baseCol.g;
                colors[i * 3 + 2] = baseCol.b;
            }

            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

            const mat = new THREE.PointsMaterial({
                size: 0.04,
                map: crearTexturaParticula(THREE),
                vertexColors: true,
                transparent: true,
                opacity: 0.9,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            });

            const particleSphere = new THREE.Points(geo, mat);
            sphereGroup.add(particleSphere);

            const innerWireGeo = new THREE.IcosahedronGeometry(1.12, 2);
            const innerWireMat = new THREE.MeshBasicMaterial({
                color: 0x00f0ff,
                wireframe: true,
                transparent: true,
                opacity: 0.08,
                blending: THREE.AdditiveBlending
            });
            const innerWire = new THREE.Mesh(innerWireGeo, innerWireMat);
            sphereGroup.add(innerWire);

            container.addEventListener('pointermove', (e) => {
                if (window.HourtzLyricsManager?.mode === 'lyrics') return;
                const rect = container.getBoundingClientRect();
                this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
                this.mouseNDC.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
                this.mouseActive = true;
            });
            container.addEventListener('pointerleave', () => {
                this.mouseActive = false;
                this.mouseNDC.set(99, 99);
            });

            this.objs = {
                THREE, sphereGroup, geo, mat, innerWire, innerWireMat,
                COUNT, BASE_RADIUS, positions, colors, normals, velocities, scatterDirs,
                binIndices, latAngles, lonAngles,
                cDeepCyan, cBrightCyan, cIceWhite,
                raycaster, hitSphere, hitPointWorld, hitPointLocal
            };

            this.inicializado = true;
            this.resize();
            if (window.HourtzLyricsManager?.mode !== 'lyrics') {
                this.start();
            }
        },

        resize() {
            if (!this.renderer || !this.camera) return;
            const canvas = this.renderer.domElement;
            const container = canvas.parentElement || canvas;
            const w = container.clientWidth;
            const h = container.clientHeight;
            if (w > 0 && h > 0) {
                this.camera.aspect = w / h;
                this.camera.updateProjectionMatrix();
                this.renderer.setSize(w, h, false);
            }
        },

        start() {
            if (this.activo || !this.inicializado) return;
            if (window.HourtzLyricsManager?.mode === 'lyrics') return;
            this.activo = true;

            let smoothSub = 0;
            let prevSub = 0;
            let bassShock = 0;
            let bassWavePhase = 0;
            let smoothMids = 0;
            let smoothTreble = 0;
            let smoothDensity = 0.25;

            const loop = () => {
                if (!this.activo) return;
                this.rafId = requestAnimationFrame(loop);

                const state = obtenerEstadoReproductor();
                const audio = state?.audio;
                const playing = Boolean(state?.reproduciendo && audio && !audio.paused);
                const nowSec = performance.now() * 0.001;

                const fft = playing ? RealAudioEngine.sample(audio) : null;

                let subBass = 0.0;
                let mids = 0.0;
                let treble = 0.0;
                let density = 0.2;

                if (fft && fft.real) {
                    subBass = fft.subBass;
                    mids = fft.mids;
                    treble = fft.treble;
                    density = fft.densityFactor;
                } else if (playing) {
                    const t = audio.currentTime;
                    subBass = Math.pow(Math.max(0, Math.sin(t * 3.2)), 8) * 0.35;
                    mids = Math.pow(Math.max(0, Math.cos(t * 4.5)), 6) * 0.25;
                    treble = Math.pow(Math.max(0, Math.sin(t * 7.5)), 6) * 0.2;
                }

                const subRate = subBass > smoothSub ? 0.42 : 0.14;
                smoothSub += (subBass - smoothSub) * subRate;
                smoothMids += (mids - smoothMids) * 0.22;
                smoothTreble += (treble - smoothTreble) * 0.25;
                smoothDensity += (density - smoothDensity) * 0.12;

                const deltaBass = Math.max(0, smoothSub - prevSub);
                prevSub = smoothSub;
                if (deltaBass > 0.065 && smoothSub > 0.22) {
                    bassShock = Math.min(1.0, bassShock + deltaBass * 3.8);
                }
                bassShock *= 0.88;
                bassWavePhase += 0.05 + smoothSub * 0.26;

                const {
                    sphereGroup, geo, mat, innerWire, innerWireMat,
                    COUNT, BASE_RADIUS, positions, colors, normals, velocities, scatterDirs,
                    binIndices, latAngles, lonAngles,
                    cDeepCyan, cBrightCyan, cIceWhite,
                    raycaster, hitSphere, hitPointWorld, hitPointLocal
                } = this.objs;

                sphereGroup.rotation.y += 0.0028 + smoothSub * 0.026;
                sphereGroup.rotation.x = Math.sin(nowSec * 0.4) * 0.14 + smoothSub * 0.09;
                this.camera.fov += ((46 - smoothSub * 4.5) - this.camera.fov) * 0.22;
                this.camera.updateProjectionMatrix();

                let hasCursorHit = false;
                if (this.mouseActive) {
                    raycaster.setFromCamera(this.mouseNDC, this.camera);
                    if (raycaster.ray.intersectSphere(hitSphere, hitPointWorld)) {
                        hitPointLocal.copy(hitPointWorld);
                        sphereGroup.worldToLocal(hitPointLocal);
                        hasCursorHit = true;
                    }
                }

                const freqArr = fft?.freqData;
                const timeArr = fft?.timeData;
                const tempCol = cDeepCyan.clone();
                let displacedEnergy = 0;

                const springK = 0.088;
                const damping = 0.84;
                const repelRadius = 1.05;

                for (let i = 0; i < COUNT; i++) {
                    const idx3 = i * 3;
                    const nx = normals[idx3];
                    const ny = normals[idx3 + 1];
                    const nz = normals[idx3 + 2];

                    let bandEnergy = 0;
                    if (freqArr && playing) {
                        const bin = binIndices[i];
                        const rawBin = ((freqArr[bin] || 0) + (freqArr[bin + 1] || 0)) / 510;
                        const cleanBin = Math.max(0, (rawBin - 0.24) / 0.76);
                        bandEnergy = Math.pow(cleanBin, 2.05) * Math.min(1.4, 0.35 + smoothDensity * 0.75);
                    } else if (playing) {
                        bandEnergy = Math.pow(Math.max(0, Math.sin(latAngles[i] * 4 + nowSec * 4)), 4) * smoothSub;
                    }

                    let waveOffset = 0;
                    if (timeArr && playing && smoothSub > 0.04) {
                        const tIdx = Math.floor(((lonAngles[i] + Math.PI) / (Math.PI * 2)) * (timeArr.length - 1));
                        waveOffset = ((timeArr[tIdx] - 128) / 128) * (smoothSub * 0.42);
                    } else {
                        waveOffset = Math.sin(latAngles[i] * 4 + nowSec * 1.6) * 0.016;
                    }

                    const distFromEquator = Math.abs(ny);
                    const bassTravelingWave = Math.sin(distFromEquator * 8.5 - bassWavePhase) * (smoothSub * 0.18 + bassShock * 0.22);
                    const harmonicRipple = Math.sin(latAngles[i] * 7 - nowSec * 3.8) * Math.cos(lonAngles[i] * 5 + nowSec * 2.8) * (smoothMids * 0.14);

                    const targetR = BASE_RADIUS
                        + smoothSub * 0.42
                        + bandEnergy * 0.42
                        + waveOffset
                        + bassTravelingWave
                        + harmonicRipple;

                    const tx = nx * targetR;
                    const ty = ny * targetR;
                    const tz = nz * targetR;

                    let cx = positions[idx3];
                    let cy = positions[idx3 + 1];
                    let cz = positions[idx3 + 2];

                    let vx = velocities[idx3];
                    let vy = velocities[idx3 + 1];
                    let vz = velocities[idx3 + 2];

                    if (hasCursorHit) {
                        const dx = cx - hitPointLocal.x;
                        const dy = cy - hitPointLocal.y;
                        const dz = cz - hitPointLocal.z;
                        const dist = Math.hypot(dx, dy, dz);

                        if (dist < repelRadius) {
                            const falloff = Math.pow(1 - dist / repelRadius, 1.6);
                            const pushForce = falloff * 0.26;
                            const invDist = 1 / (dist || 0.001);

                            vx += (dx * invDist * 0.65 + scatterDirs[idx3] * 0.75) * pushForce;
                            vy += (dy * invDist * 0.65 + scatterDirs[idx3 + 1] * 0.75) * pushForce;
                            vz += (dz * invDist * 0.65 + scatterDirs[idx3 + 2] * 0.75) * pushForce;
                        }
                    }

                    vx = (vx + (tx - cx) * springK) * damping;
                    vy = (vy + (ty - cy) * springK) * damping;
                    vz = (vz + (tz - cz) * springK) * damping;

                    cx += vx;
                    cy += vy;
                    cz += vz;

                    positions[idx3] = cx;
                    positions[idx3 + 1] = cy;
                    positions[idx3 + 2] = cz;

                    velocities[idx3] = vx;
                    velocities[idx3 + 1] = vy;
                    velocities[idx3 + 2] = vz;

                    const scatterDist = Math.hypot(cx - tx, cy - ty, cz - tz);
                    displacedEnergy += scatterDist;
                    const crestGlow = Math.max(0, bassTravelingWave * 2.5);
                    const highlight = Math.min(1, bandEnergy * 1.15 + smoothSub * 0.65 + crestGlow + scatterDist * 1.45 + smoothTreble * 0.3);

                    tempCol.copy(cDeepCyan).lerp(cBrightCyan, Math.min(1, 0.25 + highlight * 1.1));
                    if (highlight > 0.45) {
                        tempCol.lerp(cIceWhite, (highlight - 0.45) * 1.85);
                    }

                    colors[idx3] = tempCol.r;
                    colors[idx3 + 1] = tempCol.g;
                    colors[idx3 + 2] = tempCol.b;
                }

                geo.attributes.position.needsUpdate = true;
                geo.attributes.color.needsUpdate = true;

                mat.size = 0.036 + smoothSub * 0.034;
                const avgScatter = displacedEnergy / COUNT;
                const wireScale = 1 + smoothSub * 0.28;
                innerWire.scale.set(wireScale, wireScale, wireScale);
                innerWire.rotation.y -= 0.004 + smoothSub * 0.02;
                innerWireMat.opacity = Math.max(0.01, (0.06 + smoothSub * 0.28) * Math.max(0, 1 - avgScatter * 3.5));

                this.renderer.render(this.scene, this.camera);
            };

            loop();
        },

        stop() {
            this.activo = false;
            if (this.rafId) cancelAnimationFrame(this.rafId);
        }
    };

    /* ----------------------------------------------------------------------
       4. FONDO INDEX_LOGGED: VACÍO ESTELAR + AGUJERO NEGRO GIGANTE EN PANTALLA
       ---------------------------------------------------------------------- */
    window.HourtzCosmosBackground = {
        inicializado: false,

        async init() {
            const esIndexLogged = /index_logged/i.test(window.location.pathname);
            let canvas = document.getElementById('quantumCosmosBg');
            if (!esIndexLogged && !canvas) return;
            if (this.inicializado) return;
            this.inicializado = true;

            let THREE;
            try {
                THREE = await cargarThree();
            } catch (err) {
                console.warn('No se pudo cargar Three.js para el fondo:', err);
                return;
            }

            if (!canvas) {
                canvas = document.createElement('canvas');
                canvas.id = 'quantumCosmosBg';
                Object.assign(canvas.style, {
                    position: 'fixed',
                    inset: '0',
                    width: '100vw',
                    height: '100vh',
                    zIndex: '0',
                    pointerEvents: 'none',
                    background: 'radial-gradient(circle at 62% 45%, #071322 0%, #030408 55%, #010103 100%)'
                });
                document.body.prepend(canvas);
            }

            const scene = new THREE.Scene();
            const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 300);
            camera.position.set(0, 0, 32);

            const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

            const texStar = crearTexturaParticula(THREE);

            const STAR_COUNT = 4500;
            const sPos = new Float32Array(STAR_COUNT * 3);
            const sCol = new Float32Array(STAR_COUNT * 3);
            const sSizes = new Float32Array(STAR_COUNT);
            const sPhases = new Float32Array(STAR_COUNT);

            const starPalette = [
                new THREE.Color(0xffffff),
                new THREE.Color(0xcffafe),
                new THREE.Color(0x7dd3fc),
                new THREE.Color(0xe2e8f0)
            ];

            for (let i = 0; i < STAR_COUNT; i++) {
                sPos[i * 3] = (Math.random() - 0.5) * 210;
                sPos[i * 3 + 1] = (Math.random() - 0.5) * 145;
                sPos[i * 3 + 2] = -30 - Math.random() * 145;

                const c = starPalette[i % starPalette.length];
                const dim = 0.35 + Math.random() * 0.55;
                sCol[i * 3] = c.r * dim;
                sCol[i * 3 + 1] = c.g * dim;
                sCol[i * 3 + 2] = c.b * dim;

                sSizes[i] = 0.45 + Math.pow(Math.random(), 3) * 1.7;
                sPhases[i] = Math.random() * Math.PI * 2;
            }

            const starGeo = new THREE.BufferGeometry();
            starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
            starGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
            starGeo.setAttribute('aSize', new THREE.BufferAttribute(sSizes, 1));
            starGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhases, 1));

            const starUniforms = {
                uTime: { value: 0 },
                uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
                uTex: { value: texStar }
            };

            const starMat = new THREE.ShaderMaterial({
                uniforms: starUniforms,
                vertexColors: true,
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                vertexShader: `
                    attribute float aSize;
                    attribute float aPhase;
                    uniform float uTime;
                    uniform float uPixelRatio;
                    varying vec3 vColor;
                    varying float vAlpha;
                    void main() {
                        vColor = color;
                        vAlpha = 0.55 + 0.45 * sin(uTime * 1.8 + aPhase * 3.0);
                        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
                        gl_PointSize = aSize * uPixelRatio * (100.0 / -mvPos.z);
                        gl_Position = projectionMatrix * mvPos;
                    }
                `,
                fragmentShader: `
                    uniform sampler2D uTex;
                    varying vec3 vColor;
                    varying float vAlpha;
                    void main() {
                        vec4 t = texture2D(uTex, gl_PointCoord);
                        gl_FragColor = vec4(vColor, t.a * vAlpha * 0.78);
                    }
                `
            });
            const starField = new THREE.Points(starGeo, starMat);
            scene.add(starField);

            const bhCenterPos = new THREE.Vector3(4.8, 0.0, -10.0);
            const bhGroup = new THREE.Group();
            bhGroup.position.copy(bhCenterPos);
            bhGroup.rotation.set(0.24, -0.16, -0.21);
            scene.add(bhGroup);

            const bhUniforms = {
                uTime: { value: 0 },
                uBhCenter: { value: bhCenterPos }
            };

            const shadowRadius = 6.7;
            const eventHorizon = new THREE.Mesh(
                new THREE.SphereGeometry(shadowRadius, 72, 72),
                new THREE.MeshBasicMaterial({ color: 0x000000 })
            );
            eventHorizon.renderOrder = 2;
            bhGroup.add(eventHorizon);

            const photonRingMat = new THREE.ShaderMaterial({
                uniforms: bhUniforms,
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                side: THREE.DoubleSide,
                vertexShader: `
                    varying vec3 vPos;
                    void main() {
                        vPos = position;
                        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    }
                `,
                fragmentShader: `
                    uniform float uTime;
                    varying vec3 vPos;
                    void main() {
                        float r = length(vPos.xy);
                        float ang = atan(vPos.y, vPos.x);
                        float thinRing = exp(-pow((r - 6.82) * 11.5, 2.0));
                        float outerGlow = exp(-max(0.0, r - 6.82) * 1.3) * step(6.72, r);
                        float doppler = 0.80 + 0.30 * cos(ang + 0.55);
                        float shimmer = 0.92 + 0.08 * sin(ang * 10.0 - uTime * 3.0);

                        vec3 coreCol = vec3(0.90, 0.99, 1.0) * thinRing * 1.45;
                        vec3 haloCol = vec3(0.0, 0.86, 1.0) * outerGlow * 0.42;
                        gl_FragColor = vec4((coreCol + haloCol) * doppler * shimmer, clamp(thinRing + outerGlow * 0.65, 0.0, 1.0));
                    }
                `
            });
            const photonHalo = new THREE.Mesh(new THREE.RingGeometry(6.7, 9.8, 180, 4), photonRingMat);
            photonHalo.renderOrder = 3;
            bhGroup.add(photonHalo);

            const diskMat = new THREE.ShaderMaterial({
                uniforms: bhUniforms,
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                side: THREE.DoubleSide,
                vertexShader: `
                    varying vec3 vLocalPos;
                    varying vec3 vWorldPos;
                    void main() {
                        vLocalPos = position;
                        vec4 wp = modelMatrix * vec4(position, 1.0);
                        vWorldPos = wp.xyz;
                        gl_Position = projectionMatrix * viewMatrix * wp;
                    }
                `,
                fragmentShader: `
                    uniform float uTime;
                    uniform vec3 uBhCenter;
                    varying vec3 vLocalPos;
                    varying vec3 vWorldPos;

                    float hash(vec2 p) {
                        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
                    }

                    float noise(vec2 p) {
                        vec2 i = floor(p);
                        vec2 f = fract(p);
                        f = f * f * (3.0 - 2.0 * f);
                        return mix(
                            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
                            f.y
                        );
                    }

                    float fbm(vec2 p) {
                        float v = 0.0;
                        float a = 0.5;
                        for (int i = 0; i < 5; i++) {
                            v += a * noise(p);
                            p = p * 2.05 + vec2(1.7, -1.3);
                            a *= 0.5;
                        }
                        return v;
                    }

                    void main() {
                        float r = length(vLocalPos.xy);
                        float ang = atan(vLocalPos.y, vLocalPos.x);

                        float keplerSpeed = 2.6 / pow(max(r * 0.18, 0.65), 1.15);
                        float swirlAng = ang + r * 0.45 - uTime * keplerSpeed * 0.45;

                        float n1 = fbm(vec2(r * 1.05, swirlAng * 2.5));
                        float n2 = fbm(vec2(r * 2.4 - uTime * 0.35, swirlAng * 5.0));
                        float streaks = smoothstep(0.20, 0.85, n1 * 0.65 + n2 * 0.35);

                        float rings = 0.72 + 0.28 * sin(r * 5.2 - n1 * 4.0 - uTime * 1.2);
                        float doppler = 0.56 + 0.70 * pow(0.5 + 0.5 * cos(ang + 0.4), 1.4);

                        float innerEdge = smoothstep(6.78, 7.65, r);
                        float outerEdge = 1.0 - smoothstep(17.5, 27.5, r);

                        float behindMask = 1.0;
                        if (vWorldPos.z < uBhCenter.z) {
                            float screenDist = length(vWorldPos.xy - uBhCenter.xy);
                            behindMask = smoothstep(6.52, 6.82, screenDist);
                        }

                        float alpha = innerEdge * outerEdge * streaks * rings * behindMask * 0.92;

                        float t = clamp((r - 6.8) / 19.5, 0.0, 1.0);
                        vec3 colHot = vec3(0.92, 0.99, 1.0);
                        vec3 colCyan = vec3(0.0, 0.92, 1.0);
                        vec3 colDeep = vec3(0.02, 0.22, 0.48);

                        vec3 col = mix(colHot, colCyan, smoothstep(0.0, 0.32, t));
                        col = mix(col, colDeep, smoothstep(0.32, 1.0, t));

                        gl_FragColor = vec4(col * doppler * 1.25, alpha);
                    }
                `
            });
            const accretionDisk = new THREE.Mesh(new THREE.RingGeometry(6.75, 27.5, 220, 18), diskMat);
            accretionDisk.rotation.x = Math.PI / 2.22;
            accretionDisk.renderOrder = 3;
            bhGroup.add(accretionDisk);

            const lensingMat = new THREE.ShaderMaterial({
                uniforms: bhUniforms,
                transparent: true,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                side: THREE.DoubleSide,
                vertexShader: `
                    varying vec3 vPos;
                    void main() {
                        vPos = position;
                        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    }
                `,
                fragmentShader: `
                    uniform float uTime;
                    varying vec3 vPos;
                    void main() {
                        float r = length(vPos.xy);
                        float ang = atan(vPos.y, vPos.x);

                        float archMask = pow(abs(sin(ang)), 1.42);
                        float radialProfile = smoothstep(6.72, 7.15, r) * (1.0 - smoothstep(8.4, 12.8, r));

                        float flow = 0.65 + 0.35 * sin(ang * 9.0 + r * 2.5 - uTime * 2.2);
                        float streaks = 0.7 + 0.3 * cos(r * 7.5 - uTime * 1.6);
                        float doppler = 0.66 + 0.54 * cos(ang + 0.45);

                        float t = clamp((r - 6.75) / 5.8, 0.0, 1.0);
                        vec3 col = mix(vec3(0.86, 0.98, 1.0), vec3(0.0, 0.85, 1.0), smoothstep(0.0, 0.45, t));
                        col = mix(col, vec3(0.02, 0.25, 0.55), smoothstep(0.45, 1.0, t));

                        float alpha = archMask * radialProfile * flow * streaks * 0.80;
                        gl_FragColor = vec4(col * doppler, alpha);
                    }
                `
            });
            const lensingArch = new THREE.Mesh(new THREE.RingGeometry(6.72, 12.8, 200, 8), lensingMat);
            lensingArch.renderOrder = 1;
            bhGroup.add(lensingArch);

            const ORBIT_COUNT = 1350;
            const oPos = new Float32Array(ORBIT_COUNT * 3);
            const oRadii = new Float32Array(ORBIT_COUNT);
            const oAngles = new Float32Array(ORBIT_COUNT);
            const oSpeeds = new Float32Array(ORBIT_COUNT);
            const oHeights = new Float32Array(ORBIT_COUNT);

            for (let i = 0; i < ORBIT_COUNT; i++) {
                const r = 7.1 + Math.pow(Math.random(), 1.3) * 19.2;
                const a = Math.random() * Math.PI * 2;
                oRadii[i] = r;
                oAngles[i] = a;
                oSpeeds[i] = 2.15 / Math.pow(r, 0.85);
                oHeights[i] = (Math.random() - 0.5) * 0.28;

                oPos[i * 3] = Math.cos(a) * r;
                oPos[i * 3 + 1] = oHeights[i];
                oPos[i * 3 + 2] = Math.sin(a) * r;
            }
            const orbitGeo = new THREE.BufferGeometry();
            orbitGeo.setAttribute('position', new THREE.BufferAttribute(oPos, 3));
            const orbitParticles = new THREE.Points(orbitGeo, new THREE.PointsMaterial({
                size: 0.24,
                map: texStar,
                color: 0x7ceeff,
                transparent: true,
                opacity: 0.65,
                depthWrite: false,
                blending: THREE.AdditiveBlending
            }));
            orbitParticles.rotation.x = Math.PI / 2.22 - Math.PI / 2;
            bhGroup.add(orbitParticles);

            let targetMouseX = 0, targetMouseY = 0;
            window.addEventListener('mousemove', (e) => {
                targetMouseX = (e.clientX / window.innerWidth - 0.5) * 3.0;
                targetMouseY = -(e.clientY / window.innerHeight - 0.5) * 2.0;
            }, { passive: true });

            window.addEventListener('resize', () => {
                camera.aspect = window.innerWidth / window.innerHeight;
                camera.updateProjectionMatrix();
                renderer.setSize(window.innerWidth, window.innerHeight);
            });

            let lastTime = performance.now();
            function animarCosmos(now) {
                requestAnimationFrame(animarCosmos);
                if (document.hidden) {
                    lastTime = now;
                    return;
                }

                const dt = Math.min((now - lastTime) / 1000, 0.1);
                lastTime = now;
                const elapsed = now * 0.001;

                starUniforms.uTime.value = elapsed;
                bhUniforms.uTime.value = elapsed;

                const scrollOffset = (window.scrollY || 0) * 0.003;
                camera.position.x += (targetMouseX - camera.position.x) * 0.03;
                camera.position.y += ((targetMouseY - scrollOffset) - camera.position.y) * 0.03;
                camera.lookAt(0, -scrollOffset * 0.4, -10);

                starField.rotation.y += dt * 0.004;

                const pArr = orbitGeo.attributes.position.array;
                for (let i = 0; i < ORBIT_COUNT; i++) {
                    oAngles[i] -= oSpeeds[i] * dt;
                    const r = oRadii[i];
                    pArr[i * 3] = Math.cos(oAngles[i]) * r;
                    pArr[i * 3 + 1] = Math.sin(oAngles[i]) * r;
                    pArr[i * 3 + 2] = oHeights[i];
                }
                orbitGeo.attributes.position.needsUpdate = true;

                renderer.render(scene, camera);
            }

            requestAnimationFrame(animarCosmos);
        }
    };

    /* ----------------------------------------------------------------------
       5. AUTO-ENGANCHAR EN LAS 4 PÁGINAS AL CARGAR EL DOM
       ---------------------------------------------------------------------- */
    function bootThreeHourtz() {
        window.HourtzCosmosBackground.init();

        const offcanvasEl = document.getElementById('reproductorLateral');
        if (offcanvasEl) {
            offcanvasEl.addEventListener('shown.bs.offcanvas', () => {
                window.HourtzThreePlayer.init('audioVisualizer');
                window.HourtzLyricsManager.checkTrackAndLoad(true);
            });
            offcanvasEl.addEventListener('hidden.bs.offcanvas', () => {
                window.HourtzThreePlayer.stop();
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootThreeHourtz);
    } else {
        bootThreeHourtz();
    }
})();

/* ============================================================================
   SONDA ONLINE MULTI-PÁGINA (Playlist, Perfil, Catálogo) — Sondeo cada 2s
   ============================================================================ */
(function iniciarSondaOnlineGlobal() {
    // Si ya estamos en Index_logged.html, su controlador principal maneja la presencia
    if (window.__hourtzIndexPresenceActive) return;

    function iniciarSonda() {
        if (window.__hourtzIndexPresenceActive || window.__hourtzSondaIniciada) return;
        const token = sessionStorage.getItem('token');
        const rawUser = sessionStorage.getItem('usuarioActivo');
        if (!token || !rawUser) return;

        window.__hourtzSondaIniciada = true;

        const tabSessionId = Math.random().toString(36).slice(2, 8);
        let presenceSeq = 0;
        let mode = 'auto'; // 'auto' -> 'api' o 'mqtt'
        let mqttClient = null;
        let syncInFlight = false;
        let syncStartedAt = 0;

        function detectarPaginaActual() {
            const path = (window.location.pathname || '').toLowerCase();
            if (path.includes('playlist')) return 'Playlist';
            if (path.includes('perfil')) return 'Perfil';
            if (path.includes('catalogo') || path.includes('catálogo') || path.includes('categoria')) return 'Catálogo';
            if (path.includes('index_logged')) return 'Inicio';
            return 'Hourtz';
        }

        function detectarCancionSonando() {
            try {
                // 1. Revisar instancia global del reproductor persistente si existe
                const player = window.__hourtzPlayer;
                if (player && player.audio && !player.audio.paused && player.cancionActual?.titulo) {
                    return player.cancionActual.titulo;
                }
                // 2. Revisar estado guardado en sessionStorage por setupPlayerPersistence
                const stateRaw = sessionStorage.getItem('hourtz_player_state') || sessionStorage.getItem('playerState');
                if (stateRaw) {
                    const st = JSON.parse(stateRaw);
                    if (st && st.reproduciendo && st.cancionActual?.titulo) {
                        return st.cancionActual.titulo;
                    }
                }
            } catch {}
            return '';
        }

        function obtenerPayload() {
            let userObj = {};
            try {
                userObj = JSON.parse(sessionStorage.getItem('usuarioActivo') || '{}') || {};
            } catch {}
            const id = String(userObj._id || userObj.id || userObj.usuario || 'guest');
            const handle = userObj.usuario || 'operador';
            presenceSeq++;

            return {
                _id: userObj._id || userObj.id || '',
                key: id,
                tabId: tabSessionId,
                seq: presenceSeq,
                nombre: userObj.nombre || handle,
                usuario: handle,
                avatar: userObj.avatar || '../img/usuario-sin-foto.jpg',
                pagina: detectarPaginaActual(),
                track: detectarCancionSonando()
            };
        }

        function cargarMqtt() {
            return new Promise((resolve) => {
                if (window.mqtt) return resolve(true);
                const urls = [
                    'https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js',
                    'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js'
                ];
                let i = 0;
                const next = () => {
                    if (i >= urls.length) return resolve(false);
                    const s = document.createElement('script');
                    s.src = urls[i++];
                    s.async = true;
                    s.onload = () => resolve(Boolean(window.mqtt));
                    s.onerror = next;
                    document.head.appendChild(s);
                };
                next();
            });
        }

        async function conectarMqtt() {
            if (mqttClient) {
                if (!mqttClient.connected) {
                    try { mqttClient.reconnect(); } catch {}
                }
                publicarMqtt(obtenerPayload());
                return;
            }
            const ok = await cargarMqtt();
            if (!ok || !window.mqtt) return;

            const yo = obtenerPayload();
            const topic = `hourtz/matrix/184_197_72_83/presence/${encodeURIComponent(yo.key)}/${tabSessionId}`;

            mqttClient = window.mqtt.connect('wss://broker.emqx.io:8084/mqtt', {
                clientId: `hz_${yo.key}_${tabSessionId}`,
                clean: true,
                keepalive: 10,
                reconnectPeriod: 1500,
                will: { topic, payload: '', qos: 0, retain: false }
            });

            mqttClient.on('connect', () => {
                publicarMqtt(obtenerPayload());
            });
        }

        function publicarMqtt(payload) {
            if (!mqttClient || !mqttClient.connected) return;
            const topic = `hourtz/matrix/184_197_72_83/presence/${encodeURIComponent(payload.key)}/${tabSessionId}`;
            mqttClient.publish(topic, JSON.stringify(payload), { qos: 0, retain: false });
        }

        async function emitirPulso() {
            if (syncInFlight && (Date.now() - syncStartedAt < 2400)) return;
            syncInFlight = true;
            syncStartedAt = Date.now();

            try {
                const payload = obtenerPayload();

                if (mode === 'mqtt') {
                    if (!mqttClient) await conectarMqtt();
                    else {
                        if (!mqttClient.connected) {
                            try { mqttClient.reconnect(); } catch {}
                        }
                        publicarMqtt(payload);
                    }
                    return;
                }

                const baseUrl = typeof API_URL !== 'undefined' ? API_URL : 'http://184.197.72.83/api/auth';
                const controller = new AbortController();
                const tId = setTimeout(() => controller.abort(), 2200);

                const res = await fetch(`${baseUrl}/presencia`, {
                    method: 'POST',
                    signal: controller.signal,
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify(payload)
                });
                clearTimeout(tId);

                if (res.ok) {
                    mode = 'api';
                } else if (res.status === 404 || res.status === 405) {
                    mode = 'mqtt';
                    await conectarMqtt();
                }
            } catch {
                if (mode === 'auto') {
                    mode = 'mqtt';
                    await conectarMqtt();
                }
            } finally {
                syncInFlight = false;
            }
        }

        function notificarSalida() {
            const payload = obtenerPayload();
            if (mode === 'api') {
                const baseUrl = typeof API_URL !== 'undefined' ? API_URL : 'http://184.197.72.83/api/auth';
                fetch(`${baseUrl}/presencia/salir`, {
                    method: 'POST',
                    keepalive: true,
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({ _id: payload._id || payload.key })
                }).catch(() => {});
            }
            if (mqttClient && mqttClient.connected) {
                const topic = `hourtz/matrix/184_197_72_83/presence/${encodeURIComponent(payload.key)}/${tabSessionId}`;
                mqttClient.publish(topic, '', { qos: 0, retain: false });
            }
        }

        const reanudar = () => {
            if (document.visibilityState === 'hidden') return;
            syncInFlight = false;
            if (mqttClient && !mqttClient.connected) {
                try { mqttClient.reconnect(); } catch {}
            }
            emitirPulso();
        };

        document.addEventListener('visibilitychange', reanudar);
        window.addEventListener('focus', reanudar);
        window.addEventListener('online', reanudar);
        window.addEventListener('pageshow', reanudar);
        window.addEventListener('pagehide', notificarSalida);
        window.addEventListener('beforeunload', notificarSalida);

        emitirPulso();

        // Web Worker dedicado cada 2 segundos para evitar suspensión en pestañas de fondo
        try {
            const blob = new Blob([
                `setInterval(() => self.postMessage('tick'), 2000);`
            ], { type: 'application/javascript' });
            const url = URL.createObjectURL(blob);
            const worker = new Worker(url);
            URL.revokeObjectURL(url);
            worker.onmessage = () => emitirPulso();
        } catch {
            setInterval(() => emitirPulso(), 2000);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciarSonda);
    } else {
        iniciarSonda();
    }
})();