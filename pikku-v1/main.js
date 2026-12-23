/* Solo lo solicita la versión anterior de la portada de Teondres. */
(() => {
  const estilo = document.querySelector('link[href="pikku-v1/estilos.css"]');
  if (!estilo) return;
  estilo.href = "/estilos.css?v=pikku-raiz-1";
  for (const img of document.querySelectorAll('img[src^="pikku-v1/arte/"]')) {
    img.src = "/" + img.getAttribute("src").split("/").pop();
  }
  const icono = document.querySelector('link[rel="icon"]');
  if (icono) icono.href = "/cubo.webp";
  const script = document.createElement("script");
  script.src = "/main.js?v=pikku-raiz-1";
  document.head.appendChild(script);
})();
