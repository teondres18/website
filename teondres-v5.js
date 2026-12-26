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

// TikTok conserva su ilustración. YouTube usa la portada del video enlazado.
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
  if (red === "youtube" && !idVideo(url)) return;
  tarjeta.href = url.href;
  const titulo = typeof datos.titulo === "string" ? datos.titulo.trim() : "";
  if (titulo && !/^último v[ií]deo$/i.test(titulo)) {
    tarjeta.title = titulo;
    tarjeta.setAttribute("aria-label", tarjeta.querySelector("h3").textContent + " · " +
      tarjeta.querySelector(".post-titulo").textContent + " · " + titulo);
  }
  return url;
}

function idVideo(url) {
  const partes = url.pathname.split("/");
  let id;
  if (url.hostname === "youtu.be") id = partes[1];
  else if (partes[1] === "watch") id = url.searchParams.get("v");
  else if (["shorts", "live", "embed"].includes(partes[1])) id = partes[2];
  return /^[A-Za-z0-9_-]{11}$/.test(id || "") ? id : null;
}

// Los cambios del bot pueden llegar a main antes de que se vuelva a publicar Pages.
const REPOSITORIO = "https://raw.githubusercontent.com/teondres18/website/main/";
async function leerPublicaciones(base) {
  const controlador = new AbortController();
  const limite = setTimeout(() => controlador.abort(), 4500);
  try {
    const respuesta = await fetch(base + "data/publicaciones.json", {
      cache: "no-cache", credentials: "omit", referrerPolicy: "no-referrer", signal: controlador.signal
    });
    if (!respuesta.ok) return null;
    const datos = await respuesta.json();
    return datos && typeof datos === "object" && !Array.isArray(datos) ? datos : null;
  } catch {
    return null;
  } finally {
    clearTimeout(limite);
  }
}

async function resolverPublicaciones() {
  if (location.protocol === "file:") return null;
  if (["teondres.com", "www.teondres.com"].includes(location.hostname)) {
    const actual = await leerPublicaciones(REPOSITORIO);
    if (actual && actual.youtube) return {datos: actual, base: REPOSITORIO};
  }
  return {datos: await leerPublicaciones(""), base: ""};
}

async function cargarPortada(origen) {
  const imagen = new Image();
  imagen.className = "portada";
  imagen.alt = "";
  imagen.referrerPolicy = "no-referrer";
  let limite;
  try {
    imagen.src = origen;
    await Promise.race([
      imagen.decode(),
      new Promise((_, fallo) => { limite = setTimeout(fallo, 6500); })
    ]);
    // Descarta avatares, logotipos cuadrados y miniaturas de error.
    const proporcion = imagen.naturalWidth / imagen.naturalHeight;
    if (imagen.naturalWidth >= 320 && proporcion >= 1.65 && proporcion <= 1.9) return imagen;
  } catch {
    // Una imagen rota nunca se inserta en la tarjeta.
  } finally {
    clearTimeout(limite);
  }
  return null;
}

async function cargarPublicaciones() {
  const zona = document.querySelector('[data-card="youtube"] .videos');
  try {
    const fuente = await resolverPublicaciones();
    if (!fuente?.datos) return;
    const {datos, base} = fuente;
    actualizarTarjeta(document.querySelector('[data-card="tiktok"]'), datos.tiktok);
    const enlace = actualizarTarjeta(zona.closest("a"), datos.youtube);
    if (!enlace) return;
    // El nombre y el parámetro de versión los establece actualizar_publicaciones.py.
    const ruta = "img/ultimos/youtube.jpg?v=" + idVideo(enlace);
    if (datos.youtube.imagen !== ruta) return;
    let portada = await cargarPortada(base + ruta);
    if (!portada && base === REPOSITORIO) {
      const local = await leerPublicaciones("");
      if (local?.youtube?.imagen === ruta) portada = await cargarPortada(ruta);
    }
    if (portada) zona.replaceChildren(portada);
  } finally {
    zona.classList.toggle("sin-portada", !zona.querySelector(".portada"));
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

// El carrusel de Comunidad se queda en modo
// manual, incluso si se cierra y se vuelve a abrir durante la misma visita.
const DURACION_VISTA = 5000;

function prepararGaleria(dialogo) {
  const botones = [...dialogo.querySelectorAll("[data-vista]")];
  const historias = [...dialogo.querySelectorAll(".historia")];
  const textos = dialogo.querySelector(".historias");
  const pieza = dialogo.querySelector(".pieza");
  const nombre = dialogo.querySelector(".nombre");
  const control = dialogo.querySelector(".reproduccion");
  const zona = dialogo.querySelector(".retrato");
  const reducir = matchMedia("(prefers-reduced-motion: reduce)");
  let reproduciendo = !reducir.matches;
  let indice = 0;
  let reloj = null;
  let toque = null;

  function detenerReloj() {
    if (!reloj) return;
    reloj.onfinish = null;
    reloj.cancel();
    reloj = null;
  }

  function actualizarControl() {
    const accion = reproduciendo ? "Pausar presentación" : "Activar avance cada 5 segundos";
    control.setAttribute("aria-label", accion);
    control.title = accion;
    dialogo.classList.toggle("manual", !reproduciendo);
    if (textos) textos.setAttribute("aria-live", reproduciendo ? "off" : "polite");
  }

  function iniciarReloj() {
    detenerReloj();
    if (!reproduciendo || !dialogo.open) return;
    const barra = botones[indice].querySelector(".pista span");
    // La misma animación mide los cinco segundos y dibuja el progreso.
    reloj = barra.animate(
      [{transform: "scaleX(0)"}, {transform: "scaleX(1)"}],
      {duration: DURACION_VISTA, easing: "linear", fill: "forwards"}
    );
    reloj.onfinish = () => {
      if (dialogo.open && reproduciendo) mostrar(indice + 1);
    };
    if (document.hidden) reloj.pause();
  }

  function mostrar(n) {
    indice = (n + botones.length) % botones.length;
    const opcion = botones[indice];
    dialogo.dataset.actual = opcion.dataset.vista;
    pieza.replaceChildren(opcion.querySelector(".miniatura").cloneNode(true));
    nombre.textContent = opcion.dataset.nombre;
    botones.forEach((boton, i) => {
      boton.setAttribute("aria-pressed", String(indice === i));
      boton.classList.toggle("previa", i < indice && reproduciendo);
    });
    historias.forEach((pagina, i) => {
      pagina.inert = i !== indice;
      pagina.setAttribute("aria-hidden", String(i !== indice));
    });
    actualizarControl();
    iniciarReloj();
  }

  function elegir(n) {
    reproduciendo = false;
    mostrar(n);
  }

  botones.forEach((boton, i) => boton.addEventListener("click", () => elegir(i)));
  dialogo.addEventListener("keydown", evento => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey) return;
    const destino = {ArrowLeft: indice - 1, ArrowRight: indice + 1, Home: 0, End: botones.length - 1}[evento.key];
    if (!Number.isInteger(destino)) return;
    evento.preventDefault();
    elegir(destino);
    botones[indice].focus({preventScroll: true});
  });
  zona.addEventListener("pointerdown", e => {
    if (e.isPrimary) toque = {x: e.clientX, y: e.clientY, id: e.pointerId};
  });
  zona.addEventListener("pointercancel", () => { toque = null; });
  zona.addEventListener("pointerup", e => {
    if (!toque || toque.id !== e.pointerId) return;
    const dx = e.clientX - toque.x, dy = e.clientY - toque.y;
    toque = null;
    if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy) * 1.5) elegir(indice + (dx < 0 ? 1 : -1));
  });
  control.addEventListener("click", () => {
    reproduciendo = !reproduciendo;
    mostrar(indice);
  });
  reducir.addEventListener("change", () => { if (reducir.matches) elegir(indice); });
  document.addEventListener("visibilitychange", () => {
    if (!reloj || !dialogo.open || !reproduciendo) return;
    if (document.hidden) reloj.pause();
    else if (reloj.playState === "paused") reloj.play();
  });
  dialogo.addEventListener("close", () => {
    if (!dialogo.open) detenerReloj();
    toque = null;
  });
  return () => mostrar(reproduciendo ? 0 : indice);
}

function prepararNavegacion() {
  const inicio = document.querySelector(".menu a");
  const enlaces = [...document.querySelectorAll(".menu [aria-controls]")];
  function marcar(activo) {
    for (const opcion of [inicio, ...enlaces]) {
      if (opcion === activo) opcion.setAttribute("aria-current", "location");
      else opcion.removeAttribute("aria-current");
    }
  }

  for (const boton of enlaces) {
    const ventana = document.getElementById(boton.getAttribute("aria-controls"));
    const abrirGaleria = ventana.querySelector(".vistas") ? prepararGaleria(ventana) : null;
    boton.addEventListener("click", () => {
      if (ventana.open) return;
      ventana.showModal();
      ventana.scrollTop = 0;
      marcar(boton);
      abrirGaleria?.();
    });
    ventana.addEventListener("close", () => {
      if (!document.querySelector("dialog[open]")) marcar(inicio);
    });
    ventana.addEventListener("click", evento => {
      if (evento.target !== ventana) return;
      const area = ventana.getBoundingClientRect();
      if (evento.clientX < area.left || evento.clientX > area.right ||
          evento.clientY < area.top || evento.clientY > area.bottom) ventana.close();
    });
  }
  // La página pública siempre usa la raíz. En una copia local se conserva el archivo.
  function limpiarDireccion() {
    const url = new URL(location.href);
    url.hash = "";
    if (url.protocol !== "file:") {
      url.search = "";
      if (url.pathname === "/index.html") url.pathname = "/";
    }
    if (url.href !== location.href) history.replaceState(history.state, "", url.href);
  }

  function volverArriba() {
    const abierta = document.querySelector("dialog[open]");
    if (abierta) abierta.close();
    limpiarDireccion();
    marcar(inicio);
    window.scrollTo({top: 0, left: 0, behavior: "instant"});
  }

  for (const enlace of [inicio, document.querySelector(".marca")]) {
    enlace.addEventListener("click", evento => {
      if (evento.button !== 0 || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      volverArriba();
    });
  }

  function irAlContenido() {
    const contenido = document.getElementById("contenido");
    contenido.focus({preventScroll: true});
    window.scrollTo({top: contenido.getBoundingClientRect().top + window.scrollY, behavior: "instant"});
  }
  document.querySelector(".saltar").addEventListener("click", evento => {
    evento.preventDefault();
    limpiarDireccion();
    irAlContenido();
  });

  // Reconoce marcadores antiguos y retira el fragmento sin recargar la página.
  function enlaceGuardado() {
    const destino = location.hash.slice(1);
    limpiarDireccion();
    if (destino === "inicio") return volverArriba();
    if (destino === "contenido") return irAlContenido();
    if (destino !== "comunidad" && destino !== "proyecto") return;
    const abierta = document.querySelector("dialog[open]");
    if (abierta && abierta.id !== destino) abierta.close();
    document.getElementById("ver-" + destino).click();
  }
  window.addEventListener("hashchange", enlaceGuardado);
  enlaceGuardado();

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
function prepararFormulario(formulario) {
  const campo = formulario.querySelector('input[type="email"]');
  const trampa = formulario.querySelector('input[type="text"]');
  const boton = formulario.querySelector('[type="submit"]');
  const mensaje = document.getElementById(campo.getAttribute("aria-describedby"));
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
document.querySelectorAll("form.lista").forEach(prepararFormulario);
prepararPikku();
cargarPublicaciones().then(mostrarConectados);

// Cada cambio muestra los dos dibujos de la misma fila en un único fotograma.
function prepararPikku() {
  const boton = document.getElementById("pikku");
  const estado = document.getElementById("estado-pikku");
  const poses = [
    ["feliz con la mano extendida", "pikku-feliz-v5.webp", "pikku_enamorada.png"],
    ["confundida", "pikku-confundida-v5.webp", "pikku_lengua.png"],
    ["enojada", "pikku-molesta-v5.webp", "pikku_enojada.png"],
    ["fastidiada", "pikku-disgustada-v5.webp", "pikku_risa.png"],
    ["triste", "pikku-triste-v5.webp", "pikku_llorando.png"],
    ["sonriente", "pikku-relajada-v5.webp", "pikku_kawai.png"]
  ];
  let foto = document.getElementById("pose");
  let icono = document.getElementById("emocion");
  const pares = [[foto, icono]];
  let solicitud = 0;

  function preparar(indice) {
    if (!pares[indice]) {
      const [nombre, dibujo, reaccion] = poses[indice];
      const imagen = new Image(1136, 1368);
      imagen.id = "pose";
      imagen.alt = "Pikku " + nombre;
      imagen.src = dibujo;
      const emoji = new Image(128, 128);
      emoji.id = "emocion";
      emoji.alt = "";
      emoji.src = reaccion;
      pares[indice] = [imagen, emoji];
    }
    return pares[indice];
  }

  preparar(1);
  boton.addEventListener("click", async () => {
    const turno = ++solicitud;
    const indice = turno % poses.length;
    const [imagen, emoji] = preparar(indice);
    try {
      await Promise.all([imagen.decode(), emoji.decode()]);
    } catch {
      if (turno === solicitud) pares[indice] = null;
      return;
    }
    if (turno !== solicitud || imagen === foto) return;
    foto.replaceWith(imagen);
    icono.replaceWith(emoji);
    foto = imagen;
    icono = emoji;
    estado.textContent = foto.alt;
    preparar((indice + 1) % poses.length);
  });
}
