// ============================================================
// funciones.js — Hourtz (versión con backend Node/Express/MongoDB)
// Autenticación vía API REST + JWT. Catálogo local en Json/datos.json.
// ============================================================

// ------------------------------------------------------------
// 0. CONFIGURACIÓN
// ------------------------------------------------------------
const API_URL      = "http://184.197.72.83/api/auth"; // ✅ puerto 5000
const RUTA_JSON    = "../Json/datos.json";             // catálogo de canciones (NO usuarios)
const CLAVE_SESION = "usuarioActivo";
const CLAVE_TOKEN  = "token";
const CLAVE_AUTOSAVE = "autosave";

// ============================================================
// 1. UTILIDADES GENERALES
// ============================================================

function normalizarEmail(valor) {
  return String(valor || "").trim().toLowerCase();
}

function normalizarUsuario(valor) {
  return String(valor || "").trim();
}

function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function escaparHTML(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parsearJSONSeguro(valor, fallback) {
  try {
    const dato = JSON.parse(valor);
    return dato ?? fallback;
  } catch {
    return fallback;
  }
}

// Normaliza la respuesta del backend: MongoDB usa _id, el frontend usa id
function normalizarUsuarioBackend(usuario) {
  if (!usuario) return usuario;
  return { ...usuario, id: usuario._id || usuario.id };
}

// ============================================================
// 2. SESIÓN
// ============================================================

function obtenerSesion() {
  const raw = sessionStorage.getItem(CLAVE_SESION);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function guardarSesion(usuario, token) {
  const sesion = {
    id: usuario._id || usuario.id,
    nombre: usuario.nombre || usuario.usuario || "Usuario",
    usuario: usuario.usuario || "",
    email: usuario.email || "",
    rol: usuario.rol || "user",
    avatar: usuario.avatar || "../img/usuario-sin-foto.jpg"
  };

  sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
  sessionStorage.setItem(CLAVE_AUTOSAVE, sesion.nombre);

  if (token) {
    sessionStorage.setItem(CLAVE_TOKEN, token);
  }

  return sesion;
}

function cerrarSesion(event) {
  if (event) event.preventDefault();

  sessionStorage.removeItem(CLAVE_SESION);
  sessionStorage.removeItem(CLAVE_TOKEN);
  sessionStorage.removeItem(CLAVE_AUTOSAVE);

  window.location.href = "index_notLogged.html";
}

// ============================================================
// 3. OBTENER USUARIO COMPLETO (perfil / navbar / playlists)
// ============================================================

async function obtenerUsuarioCompleto() {
  const token = sessionStorage.getItem(CLAVE_TOKEN);
  if (!token) return null;

  try {
    const res = await fetch(`${API_URL}/perfil`, {
      method: "GET",
      headers: { "Authorization": `Bearer ${token}` }
    });

    if (res.status === 401) {
      // Token vencido o inválido → limpiar sesión
      sessionStorage.removeItem(CLAVE_SESION);
      sessionStorage.removeItem(CLAVE_TOKEN);
      return null;
    }

    if (!res.ok) return null;

    const data = await res.json();
    return normalizarUsuarioBackend(data);

  } catch (error) {
    console.error("Error al obtener perfil:", error);
    return null;
  }
}

// ============================================================
// 4. GUARDAR CAMBIOS DE PERFIL
// ============================================================

async function guardarPerfilUsuario(cambios = {}) {
  const token = sessionStorage.getItem(CLAVE_TOKEN);
  if (!token) {
    return { ok: false, mensaje: "Debes iniciar sesión para editar tu perfil." };
  }

  const limpios = {};

  if (typeof cambios.nombre === "string") {
    const nombre = cambios.nombre.trim();
    if (nombre.length < 3) {
      return { ok: false, mensaje: "El nombre debe tener al menos 3 caracteres." };
    }
    limpios.nombre = nombre;
  }

  if (typeof cambios.usuario === "string") {
    const usuario = cambios.usuario.trim();
    if (!usuario) {
      return { ok: false, mensaje: "El nombre de usuario no puede estar vacío." };
    }
    if (usuario.length < 3) {
      return { ok: false, mensaje: "El nombre de usuario debe tener al menos 3 caracteres." };
    }
    limpios.usuario = usuario;
  }

  if (typeof cambios.sobreMi === "string") {
    const sobreMi = cambios.sobreMi.trim();
    if (sobreMi.length < 10) {
      return { ok: false, mensaje: 'La sección "Sobre mí" debe tener al menos 10 caracteres.' };
    }
    limpios.sobreMi = sobreMi;
  }

  if (cambios.avatar) {
    limpios.avatar = cambios.avatar;
  }

  if (Object.keys(limpios).length === 0) {
    return { ok: false, mensaje: "No hay cambios para guardar." };
  }

  try {
    const res = await fetch(`${API_URL}/perfil`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify(limpios)
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      return { ok: false, mensaje: data.mensaje || "No se pudieron guardar los cambios." };
    }

    const usuarioActualizado = normalizarUsuarioBackend(data);

    // Refrescar sesión local con los datos actualizados
    const sesion = obtenerSesion() || {};
    guardarSesion({ ...sesion, ...usuarioActualizado }, token);
    actualizarNavbar();

    return { ok: true, usuario: usuarioActualizado };

  } catch (error) {
    console.error("Error guardando perfil:", error);
    return { ok: false, mensaje: "No se pudo conectar con el servidor." };
  }
}

// ============================================================
// 5. PLAYLISTS
// ============================================================

async function guardarPlaylistsUsuario(playlists) {
  const token = sessionStorage.getItem(CLAVE_TOKEN);
  if (!token || !Array.isArray(playlists)) return false;

  try {
    const res = await fetch(`${API_URL}/playlists`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ playlists })
    });

    return res.ok;

  } catch (error) {
    console.error("Error guardando playlists:", error);
    return false;
  }
}

// ============================================================
// 6. LISTENER DE CONFIRMACIÓN DE CONTRASEÑA (registro)
// ============================================================

const contraseña = document.getElementById("contraseña");
const Confcontraseña = document.getElementById("contraseñaC");
const alerta = document.getElementById("alerta");
const botonE = document.getElementById("Registro");

if (Confcontraseña && contraseña) {
  Confcontraseña.addEventListener("input", function () {
    if (contraseña.value !== Confcontraseña.value) {
      if (alerta) alerta.textContent = "Las contraseñas no coinciden";
      if (botonE) botonE.disabled = true;
    } else {
      if (alerta) alerta.textContent = "";
      if (botonE) botonE.disabled = false;
    }
  });
}

// ============================================================
// 7. LOGIN
// ============================================================

async function mostrarAlertalogin(event) {
  if (event) event.preventDefault();

  const emailInput = document.getElementById("email");
  const passInput = document.getElementById("password")
    || document.querySelector('#login input[type="password"]')
    || document.querySelector('input[type="password"]');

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

// ============================================================
// 9. REPRODUCTOR DE AUDIO
// ============================================================

let currentAudio = null;
let currentButton = null;
let currentAudioSrc = null;

const playButtons = document.querySelectorAll(".play-btn");

playButtons.forEach(button => {
  button.addEventListener("click", () => manejarReproduccion(button));
});

async function manejarReproduccion(button) {
  const audioSrc = button.getAttribute("data-audio");
  if (!audioSrc) return;

  if (currentAudio && currentAudioSrc === audioSrc) {
    if (currentAudio.paused) {
      await currentAudio.play();
    } else {
      currentAudio.pause();
    }

    currentButton = button;
    return;
  }

  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;

    const prevSrc = currentAudioSrc;

    if (prevSrc) {
      document.querySelectorAll(`[data-audio="${CSS.escape(prevSrc)}"]`)
        .forEach(b => { b.textContent = "Probar"; });
    }
  }

  const audio = new Audio(audioSrc);
  audio.volume = 0.2;

  currentAudio = audio;
  currentAudioSrc = audioSrc;
  currentButton = button;

  audio.addEventListener("play", () => {
    document.querySelectorAll(`[data-audio="${CSS.escape(audioSrc)}"]`)
      .forEach(b => { b.textContent = "Pausar"; });
  });

  audio.addEventListener("pause", () => {
    document.querySelectorAll(`[data-audio="${CSS.escape(audioSrc)}"]`)
      .forEach(b => { b.textContent = "Probar"; });
  });

  audio.addEventListener("ended", () => {
    document.querySelectorAll(`[data-audio="${CSS.escape(audioSrc)}"]`)
      .forEach(b => { b.textContent = "Probar"; });

    if (currentAudio === audio) {
      currentAudio = null;
      currentButton = null;
      currentAudioSrc = null;
    }
  });

  try {
    await audio.play();
  } catch (err) {
    console.error("Playback failed:", err);

    if (currentAudio === audio) {
      currentAudio = null;
      currentButton = null;
      currentAudioSrc = null;
    }
  }
}

// ============================================================
// 10. AUTOCOMPLETADO DEL REGISTRO
// ============================================================

let user = document.getElementById("user");

if (user != null) {
  if (sessionStorage.getItem(CLAVE_AUTOSAVE)) {
    user.value = sessionStorage.getItem(CLAVE_AUTOSAVE);
  }

  user.addEventListener("change", () => {
    sessionStorage.setItem(CLAVE_AUTOSAVE, user.value);
  });
}

// ============================================================
// 11. NAVBAR DINÁMICA
// ============================================================

function actualizarNavbar() {
  const sesion = obtenerSesion();
  const haySesion = !!sesion;

  const itemLogin = document.getElementById("navItemLogin");
  const itemRegister = document.getElementById("navItemRegister");
  const itemLogout = document.getElementById("navItemLogout");
  const logo = document.querySelector(".navbar-brand");
  const userName = document.getElementById("userName");

  if (haySesion) {
    if (itemLogin) itemLogin.classList.add("d-none");
    if (itemRegister) itemRegister.classList.add("d-none");
    if (itemLogout) itemLogout.classList.remove("d-none");

    if (logo) logo.href = "Index_logged.html";
    if (userName) userName.textContent = sesion.nombre || sesion.usuario || "Perfil";
  } else {
    if (itemLogin) itemLogin.classList.remove("d-none");
    if (itemRegister) itemRegister.classList.remove("d-none");
    if (itemLogout) itemLogout.classList.add("d-none");

    if (logo) logo.href = "index_notLogged.html";
    if (userName) userName.textContent = "Perfil";
  }
}

// ============================================================
// 12. PINTAR PERFIL
// ============================================================

let usuarioActual = null;

function pintarLista(idContenedor, items) {
  const ul = document.getElementById(idContenedor);
  if (!ul) return;

  if (!Array.isArray(items) || items.length === 0) {
    ul.innerHTML = '<li class="mb-2 text-muted">Sin datos</li>';
    return;
  }

  ul.innerHTML = items
    .map(txt => `<li class="mb-2">${escaparHTML(txt)}</li>`)
    .join("");
}

function pintarPerfil(usuario) {
  usuarioActual = usuario;

  const nombreEl  = document.getElementById("nombre_perfil");
  const apodoEl   = document.getElementById("apodo_perfil");
  const fotoEl    = document.getElementById("imagen_perfil_visual");
  const sobreMiEl = document.getElementById("sobre_mi_visual");
  const statPl    = document.getElementById("stat_playlists");
  const statSeg   = document.getElementById("stat_seguidores");
  const statSig   = document.getElementById("stat_seguidos");

  if (!usuario) {
    if (nombreEl) nombreEl.textContent = "Usuario Invitado";
    if (apodoEl) apodoEl.textContent = "@usuario_invitado";
    if (statPl) statPl.textContent = "0";
    if (statSeg) statSeg.textContent = "0";
    if (statSig) statSig.textContent = "0";

    pintarLista("lista_generos", []);
    pintarLista("lista_artistas", []);
    pintarLista("lista_escuchadas", []);
    pintarLista("lista_playlists", []);

    return;
  }

  if (nombreEl) nombreEl.textContent = usuario.nombre || usuario.usuario || "Usuario";
  if (apodoEl) apodoEl.textContent = "@" + (usuario.usuario || "").toLowerCase();

  if (fotoEl && usuario.avatar) fotoEl.src = usuario.avatar;

  if (sobreMiEl) {
    sobreMiEl.textContent = usuario.sobreMi
      || "¡Hola! Soy un amante de la música que siempre está en busca de nuevos ritmos.";
  }

  const playlists = usuario.playlists || [];

  if (statPl) statPl.textContent = playlists.length;
  if (statSeg) statSeg.textContent = usuario.seguidores || 0;
  if (statSig) statSig.textContent = usuario.seguidos || 0;

  pintarLista("lista_generos", usuario.generos || []);
  pintarLista("lista_artistas", usuario.artistas_favoritos || []);
  pintarLista("lista_escuchadas", usuario.mas_escuchadas || []);

  const nombresPlaylists = playlists.map(p =>
    typeof p === "string" ? p : (p.nombre || "Playlist")
  );

  pintarLista("lista_playlists", nombresPlaylists);
}

document.addEventListener("DOMContentLoaded", async () => {
  if (!document.getElementById("nombre_perfil")) return;

  const usuario = await obtenerUsuarioCompleto();
  pintarPerfil(usuario);
});

// ============================================================
// 13. BUSCADOR DE LA NAVBAR
// ============================================================

let datosCatalogo = [];

document.addEventListener("DOMContentLoaded", () => {
  const input = document.getElementById("buscador");
  const contenedor = document.getElementById("resultadosBusqueda");

  if (!input || !contenedor) return;

  fetch(RUTA_JSON)
    .then(res => {
      if (!res.ok) throw new Error("JSON no disponible");
      return res.json();
    })
    .then(data => {
      datosCatalogo = Array.isArray(data) ? data : (data.canciones || []);
      console.log(`[Buscador] ${datosCatalogo.length} canciones cargadas.`);
    })
    .catch(err => {
      console.warn("[Buscador] JSON no disponible:", err.message);
    });

  function mostrarResultados(html) {
    contenedor.innerHTML = html;
    contenedor.style.display = "block";
  }

  function ocultarResultados() {
    contenedor.innerHTML = "";
    contenedor.style.display = "none";
  }

  input.addEventListener("input", () => {
    const termino = input.value.toLowerCase().trim();

    if (termino === "") {
      ocultarResultados();
      return;
    }

    if (datosCatalogo.length === 0) {
      mostrarResultados('<div class="list-group-item text-muted">El catálogo aún no está disponible.</div>');
      return;
    }

    const resultados = datosCatalogo.filter(c =>
      (c.titulo || "").toLowerCase().includes(termino) ||
      (c.artista || "").toLowerCase().includes(termino) ||
      (c.genero || "").toLowerCase().includes(termino)
    );

    if (resultados.length === 0) {
      mostrarResultados('<div class="list-group-item text-muted">Sin resultados.</div>');
      return;
    }

    const html = resultados.slice(0, 8).map(c => `
      <div class="list-group-item d-flex align-items-center gap-2">
        ${c.imagen ? `<img src="${c.imagen}" alt="" style="width:36px;height:36px;object-fit:cover;" class="rounded">` : ""}
        <div class="flex-grow-1">
          <strong>${escaparHTML(c.titulo || "Sin título")}</strong><br>
          <small class="text-muted">${escaparHTML(c.artista || "")}${c.genero ? " · " + escaparHTML(c.genero) : ""}</small>
        </div>
        <button
          class="btn btn-sm btn-outline-primary play-btn-busqueda"
          data-audio="${c.audio || ""}">
          ${(currentAudio && currentAudioSrc === c.audio && !currentAudio.paused) ? "Pausar" : "Probar"}
        </button>
      </div>
    `).join("");

    mostrarResultados(html);

    contenedor.querySelectorAll(".play-btn-busqueda").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        manejarReproduccion(btn);
      });
    });
  });

  document.addEventListener("click", (e) => {
    if (!input.contains(e.target) && !contenedor.contains(e.target)) {
      ocultarResultados();
    }
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") ocultarResultados();
  });
});

// ============================================================
// 14. PARCHE PARA perfilApp() (Alpine)
// ============================================================

if (typeof window.perfilApp === "function" && !window.__perfilAppParcheado) {
  const perfilAppOriginal = window.perfilApp;

  window.perfilApp = function () {
    const data = perfilAppOriginal();

    if (!data.form) data.form = {};
    if (typeof data.form.usuario !== "string") data.form.usuario = "";

    const rellenarOriginal = data.rellenarFormulario;

    data.rellenarFormulario = function () {
      if (typeof rellenarOriginal === "function") {
        rellenarOriginal.call(this);
      }

      if (this.usuario) {
        this.form.usuario = this.usuario.usuario || "";
      }
    };

    data.guardarCambios = async function () {
      this.errorForm = "";
      this.exitoForm = "";

      const nombreLimpio = (this.form.nombre || "").trim();
      const usuarioLimpio = (this.form.usuario || "").trim();
      const bioLimpia = (this.form.sobreMi || "").trim();

      if (!nombreLimpio || !bioLimpia) {
        this.errorForm = 'Error: El nombre y la descripción "Sobre mí" son obligatorios.';
        return;
      }

      if (nombreLimpio.length < 3) {
        this.errorForm = "Error: El nombre debe tener al menos 3 caracteres.";
        return;
      }

      if (bioLimpia.length < 10) {
        this.errorForm = 'Error: La sección "Sobre mí" debe tener al menos 10 caracteres.';
        return;
      }

      const resultado = await guardarPerfilUsuario({
        nombre: nombreLimpio,
        usuario: usuarioLimpio,
        sobreMi: bioLimpia,
        avatar: this.form.nuevaFotoBase64 || undefined
      });

      if (!resultado.ok) {
        this.errorForm = "Error: " + resultado.mensaje;
        return;
      }

      this.usuario = resultado.usuario;
      this.form.nuevaFotoBase64 = null;

      pintarPerfil(this.usuario);

      this.exitoForm = "¡Perfil actualizado correctamente! Los cambios quedaron guardados.";
    };

    return data;
  };

  window.__perfilAppParcheado = true;
}



// ============================================================
// 15. INICIALIZACIÓN
// ============================================================

document.addEventListener("DOMContentLoaded", actualizarNavbar);

// Escuchar movimiento global del ratón
document.addEventListener('mousemove', (e) => {
    const dot = document.querySelector('.quantum-cursor-dot');
    const aura = document.querySelector('.quantum-cursor-aura');
    if (dot && aura) {
        dot.style.left = `${e.clientX}px`;
        dot.style.top = `${e.clientY}px`;
        aura.style.left = `${e.clientX}px`;
        aura.style.top = `${e.clientY}px`;
    }
});

// Detectar cuando el ratón pasa por encima de algo clickeable
document.addEventListener('mouseover', (e) => {
    const aura = document.querySelector('.quantum-cursor-aura');
    if (!aura) return;
    if (e.target.closest('a, button, input, .carousel-card, .cyber-card, .quantum-card')) {
        aura.classList.add('hovering');
    }
});

document.addEventListener('mouseout', (e) => {
    const aura = document.querySelector('.quantum-cursor-aura');
    if (!aura) return;
    if (e.target.closest('a, button, input, .carousel-card, .cyber-card, .quantum-card')) {
        aura.classList.remove('hovering');
    }
});