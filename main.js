"use strict";

/* Los enlaces de la cabecera, las tarjetas y el pie se configuran aquí.
   En index.html también hay enlaces de respaldo para visitas sin JavaScript. */
const CONFIG = {
  redes: {
    tiktok: "https://www.tiktok.com/@teondres",
    youtube: "https://www.youtube.com/@Teondres",
    discord: "https://discord.gg/TEJxDvQy2Q",
    instagram: "https://www.instagram.com/teondres/"
  },
  correo: "teondres18@gmail.com",
  discordServidorId: "",
  endpointCorreo: "https://assets.mailerlite.com/jsonp/2810704/forms/204610264967939551/subscribe"
};

function prepararEnlaces() {
  for (const enlace of document.querySelectorAll("[data-red]")) {
    const url = CONFIG.redes[enlace.dataset.red];
    enlace.hidden = !url;
    if (!url) continue;
    enlace.href = url;
    enlace.target = "_blank";
    enlace.rel = "noopener noreferrer";
  }
  const contacto = document.querySelector("[data-correo]");
  contacto.href = "mailto:" + CONFIG.correo;
  contacto.querySelector("span").textContent = CONFIG.correo;
}

// Conserva la portada ilustrada mientras se carga la miniatura más reciente.
function actualizarTarjeta(tarjeta, datos) {
  if (!datos || tarjeta.hidden) return;
  if (typeof datos.enlace === "string" && /^https:\/\//i.test(datos.enlace)) {
    tarjeta.href = datos.enlace;
  }
  const titulo = typeof datos.titulo === "string" ? datos.titulo.trim() : "";
  if (titulo && (datos.enlace || titulo !== "Último video")) {
    tarjeta.querySelector(".post-titulo").textContent = titulo;
    tarjeta.title = titulo;
  }
  const portada = tarjeta.querySelector(".portada");
  // Las portadas fijas están junto a index.html. Los videos de GitHub Actions
  // siguen usando img/ultimos/ y conservan el identificador de cada video.
  const ruta = typeof datos.imagen === "string"
    ? datos.imagen.replace(/^img\/(?=post-(discord|instagram)\.png(?:[?#]|$))/, "")
    : "";
  if (!ruta || typeof ruta !== "string" || ruta === portada.getAttribute("src")) return;
  if (!/^(?:img\/|https:\/\/)/i.test(ruta)) return;
  const nueva = new Image();
  nueva.onload = () => {
    portada.src = ruta;
    const mascota = tarjeta.querySelector(".mascota");
    if (mascota) mascota.hidden = true;
  };
  nueva.src = ruta;
}

async function cargarPublicaciones() {
  // Al abrir el HTML con doble clic los navegadores restringen el acceso al JSON.
  if (location.protocol === "file:") return;
  try {
    const respuesta = await fetch("data/publicaciones.json", { cache: "no-cache" });
    if (!respuesta.ok) return;
    const publicaciones = await respuesta.json();
    for (const tarjeta of document.querySelectorAll("[data-card]")) {
      actualizarTarjeta(tarjeta, publicaciones[tarjeta.dataset.card]);
    }
  } catch {
    // Las tarjetas locales ya incluyen una imagen, un título y un destino.
  }
}

async function mostrarConectados() {
  if (!CONFIG.discordServidorId || !CONFIG.redes.discord) return;
  try {
    const respuesta = await fetch("https://discord.com/api/guilds/" + CONFIG.discordServidorId + "/widget.json");
    if (!respuesta.ok) return;
    const { presence_count: cantidad } = await respuesta.json();
    if (typeof cantidad === "number") {
      document.querySelector('[data-card="discord"] .post-titulo').textContent =
        cantidad === 1 ? "1 persona conectada" : cantidad + " personas conectadas";
    }
  } catch {
    // El widget de Discord es opcional.
  }
}

function prepararNavegacion() {
  const ficha = document.getElementById("proyecto");
  const verProyecto = document.getElementById("ver-proyecto");
  const inicio = document.querySelector('.menu a[href="#inicio"]');
  const comunidad = document.querySelector('.menu a[href="#comunidad"]');

  function marcarActual() {
    const final = window.scrollY > 2 &&
      window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
    const activo = ficha.open ? verProyecto :
      (final || (location.hash === "#comunidad" && document.documentElement.scrollHeight <= window.innerHeight))
        ? comunidad : inicio;
    for (const opcion of [inicio, verProyecto, comunidad]) {
      if (opcion === activo) opcion.setAttribute("aria-current", "location");
      else opcion.removeAttribute("aria-current");
    }
  }
  marcarActual();
  window.addEventListener("scroll", marcarActual, { passive: true });
  window.addEventListener("hashchange", marcarActual);
  verProyecto.addEventListener("click", () => {
    ficha.showModal();
    marcarActual();
  });
  ficha.addEventListener("close", marcarActual);
  ficha.addEventListener("click", (evento) => {
    if (evento.target !== ficha) return;
    const area = ficha.getBoundingClientRect();
    if (evento.clientX < area.left || evento.clientX > area.right ||
        evento.clientY < area.top || evento.clientY > area.bottom) ficha.close();
  });
  document.getElementById("ir-correo").addEventListener("click", () => {
    ficha.close();
    const correo = document.getElementById("correo");
    correo.focus({ preventScroll: true });
    correo.scrollIntoView({ block: "center" });
  });
  const cubo = document.getElementById("cubo");
  let finSalto;
  cubo.addEventListener("click", () => {
    clearTimeout(finSalto);
    cubo.classList.remove("salto");
    void cubo.offsetWidth;
    cubo.classList.add("salto");
    finSalto = setTimeout(() => cubo.classList.remove("salto"), 670);
  });
}

/* MailerLite recibe los mismos tres campos del formulario original.
   Solo se anuncia el éxito si su respuesta lo confirma. */
function prepararFormulario() {
  const formulario = document.getElementById("form-correo");
  const campo = document.getElementById("correo");
  const trampa = document.getElementById("sitio_web");
  const boton = formulario.querySelector('[type="submit"]');
  const mensaje = document.getElementById("mensaje-form");
  const nota = mensaje.textContent;
  boton.disabled = false;

  function informar(texto, estado = "") {
    mensaje.dataset.estado = estado;
    mensaje.textContent = texto;
  }
  campo.addEventListener("input", () => {
    campo.removeAttribute("aria-invalid");
    informar(nota);
  });
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (boton.disabled || trampa.value) return;
    campo.value = campo.value.trim();
    if (!campo.checkValidity() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(campo.value)) {
      campo.setAttribute("aria-invalid", "true");
      informar("Escribe un correo válido, por ejemplo nombre@correo.com.", "error");
      campo.focus();
      return;
    }
    if (!CONFIG.endpointCorreo) {
      informar("La lista de correo abrirá pronto.");
      return;
    }
    if (navigator.onLine === false) {
      informar("Comprueba tu conexión e inténtalo otra vez.", "error");
      return;
    }

    const envio = new AbortController();
    const limite = setTimeout(() => envio.abort(), 15000);
    boton.disabled = true;
    campo.readOnly = true;
    formulario.setAttribute("aria-busy", "true");
    informar("Enviando…");
    try {
      const respuesta = await fetch(CONFIG.endpointCorreo, {
        method: "POST",
        body: new URLSearchParams(new FormData(formulario)),
        signal: envio.signal,
        credentials: "omit"
      });
      if (!respuesta.ok) throw new Error("No se pudo confirmar el envío");
      const datos = await respuesta.json();
      if (datos.success === true) {
        formulario.reset();
        informar("¡Casi listo! Revisa tu correo y la carpeta de spam para confirmar.", "ok");
      } else if (datos.errors?.fields?.email) {
        campo.setAttribute("aria-invalid", "true");
        informar("Revisa la dirección de correo e inténtalo de nuevo.", "error");
      } else {
        informar("No se pudo registrar este correo. Vuelve a intentarlo más tarde.", "error");
      }
    } catch {
      informar("No pudimos confirmar el envío. Revisa tu correo antes de volver a intentarlo.", "error");
    } finally {
      clearTimeout(limite);
      boton.disabled = false;
      campo.readOnly = false;
      formulario.removeAttribute("aria-busy");
    }
  });
}

prepararEnlaces();
prepararNavegacion();
prepararFormulario();
cargarPublicaciones().then(mostrarConectados);
