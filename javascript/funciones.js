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
   2. GESTIÓN DE SESIÓN Y NAVBAR EN VISTAS PÚBLICAS / HÍBRIDAS
   ========================================================================= */
document.addEventListener('DOMContentLoaded', () => {
    actualizarNavbarSesion();
});

function actualizarNavbarSesion() {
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
        if (brandHome) brandHome.setAttribute('href', 'index_logged.html');
        if (navHome) navHome.setAttribute('href', 'index_logged.html');
    } else {
        if (navLogin) navLogin.classList.remove('d-none');
        if (navRegister) navRegister.classList.remove('d-none');
        if (navLogout) navLogout.classList.add('d-none');
        if (brandHome) brandHome.setAttribute('href', 'index_notLogged.html');
        if (navHome) navHome.setAttribute('href', 'index_notLogged.html');
    }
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
   3. AUTENTICACIÓN (LOGIN, REGISTRO Y CIERRE DE SESIÓN)
   ========================================================================= */
async function iniciarSesion(credenciales) {
    try {
        const res = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(credenciales)
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok && data.token) {
            sessionStorage.setItem('token', data.token);
            sessionStorage.setItem('usuarioActivo', JSON.stringify(data.usuario || {}));
            window.location.replace('index_logged.html');
            return { ok: true, data };
        }
        return { ok: false, mensaje: data.mensaje || 'Credenciales incorrectas.' };
    } catch (e) {
        console.error('Error en iniciarSesion:', e);
        return { ok: false, mensaje: 'No se pudo conectar con el servidor.' };
    }
}

async function registrarUsuario(datosUsuario) {
    try {
        const res = await fetch(`${API_URL}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(datosUsuario)
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok) {
            if (data.token) {
                sessionStorage.setItem('token', data.token);
                sessionStorage.setItem('usuarioActivo', JSON.stringify(data.usuario || {}));
                window.location.replace('index_logged.html');
            }
            return { ok: true, data };
        }
        return { ok: false, mensaje: data.mensaje || 'No se pudo completar el registro.' };
    } catch (e) {
        console.error('Error en registrarUsuario:', e);
        return { ok: false, mensaje: 'Error de red al registrar usuario.' };
    }
}

function cerrarSesion(event) {
    if (event) event.preventDefault();
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('usuarioActivo');
    window.location.replace('index_notLogged.html');
}

/* =========================================================================
   4. SINCRONIZACIÓN DE PERFIL, PLAYLISTS Y USUARIOS CON EL BACKEND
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
            const usuario = data.usuario || data;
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
            const usuario = data.usuario || data;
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