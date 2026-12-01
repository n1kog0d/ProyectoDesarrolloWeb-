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

// ============================================================
// 7. LOGIN
// ============================================================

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

    // Guardar sesión + token (el backend devuelve _id, nombre, usuario, email, rol, token)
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

// ============================================================
// 8. REGISTRO
// ============================================================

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

    // Registro exitoso → login automático con el token que devuelve el backend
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