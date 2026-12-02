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