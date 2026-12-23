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

// Solo se actualiza el destino de los dos videos. El arte siempre es local.
function actualizarTarjeta(tarjeta, datos) {
  const red = tarjeta.dataset.card;
  if (tarjeta.hidden || !datos || typeof datos.enlace !== "string") return;
  const dominios = {
    youtube: ["youtube.com", "youtu.be"],
    tiktok: ["tiktok.com"]
  };
  if (!dominios[red]) return;
  let url;
  try {
    url = new URL(datos.enlace);
  } catch {
    return;
  }
  if (url.protocol !== "https:" || url.username || url.password ||
      !dominios[red].some(d => url.hostname === d || url.hostname.endsWith("." + d))) return;
  tarjeta.href = url.href;
  const titulo = typeof datos.titulo === "string" ? datos.titulo.trim() : "";
  if (titulo) {
    tarjeta.title = titulo;
    tarjeta.setAttribute("aria-label", tarjeta.querySelector("h3").textContent + " · " +
      tarjeta.querySelector(".post-titulo").textContent + " · " + titulo);
  }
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
prepararPikku();
prepararVistas();
cargarPublicaciones().then(mostrarConectados);

// Cada pose corresponde a un dibujo completo del autor. Se conserva el centro de la cara.
function prepararPikku() {
  const boton = document.getElementById("pikku");
  const foto = document.getElementById("pose");
  const icono = document.getElementById("emocion");
  const corazon = document.getElementById("corazon");
  const estado = document.getElementById("estado-pikku");
  const carpeta = new URL(".", foto.src);
  const poses = [
    ["feliz", ""], ["confundida", "?"], ["molesta", "!"],
    ["disgustada", "…"], ["triste", ":("], ["relajada", ""]
  ];
  let elegida = 0;
  boton.addEventListener("click", async () => {
    elegida = (elegida + 1) % poses.length;
    const turno = elegida;
    const [nombre, signo] = poses[turno];
    const siguiente = new Image();
    siguiente.src = new URL(nombre + ".webp", carpeta).href;
    try {
      await siguiente.decode();
    } catch {
      return; // Una descarga incompleta no sustituye al dibujo visible.
    }
    if (turno !== elegida) return;
    foto.src = siguiente.src;
    foto.alt = "Pikku " + nombre;
    boton.classList.toggle("molesta", nombre === "molesta");
    icono.textContent = signo;
    corazon.style.display = signo ? "none" : "";
    estado.textContent = foto.alt;
  });
}

function prepararVistas() {
  const vista = document.getElementById("vista");
  const botones = Array.from(document.querySelectorAll("[data-vista]"));
  botones.forEach((boton, indice) => {
    boton.addEventListener("click", () => {
      for (const b of botones) b.setAttribute("aria-pressed", String(b === boton));
      vista.className = "sprite " + boton.dataset.vista;
      vista.setAttribute("aria-label", boton.getAttribute("aria-label"));
    });
    boton.addEventListener("keydown", evento => {
      const desplazamiento = {ArrowLeft: -1, ArrowRight: 1}[evento.key];
      if (!desplazamiento) return;
      evento.preventDefault();
      const siguiente = botones[(indice + desplazamiento + botones.length) % botones.length];
      siguiente.focus();
      siguiente.click();
    });
  });
}
