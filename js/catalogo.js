/* ============================= */
/* CONFIG */
/* ============================= */

const sheetURL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTyStjv4icl3Pbl3_gh3_oHn3Q_79w9dN-Apsur9Pi0Ff2GbnbZo31c1JLQqOAoq_jrQ0KkhZIHN_Z1/pub?gid=0&single=true&output=csv";
const cloudName = "dvzdwcr5m";
const numeroWhatsApp = "573126161008";

let productosGlobal = [];
let productosFiltrados = [];
let carrito = JSON.parse(localStorage.getItem("carrito")) || [];

let paginaActual = 1;
const productosPorPagina = 10;

/* ============================= */
/* MODAL VARIABLES */
/* ============================= */

let imagenBase = "";
let indexImagen = 0;

/* ============================= */
/* UTILIDADES */
/* ============================= */

function guardarCarrito() {
  localStorage.setItem("carrito", JSON.stringify(carrito));
}

function obtenerCategoriaDesdeURL() {
  const params = new URLSearchParams(window.location.search);
  return limpiarTexto(params.get("categoria"));
}

/* ============================= */
/* SISTEMA DE DESCUENTOS FOX */
/* ============================= */

function tienePromocion(producto) {
  const promo = limpiarTexto(producto.Promo);

  return ["y", "yes", "1", "true", "si", "sí"].includes(promo);
}

function precioFinal(producto) {
  const precioOriginal = Number(producto.Precio) || 0;

  if (!tienePromocion(producto)) {
    return precioOriginal;
  }

  const precioOferta = Number(producto.PrecioOferta) || 0;
  const descuento = Number(producto.Descuento) || 0;

  // Si existe precio manual, tiene prioridad
  if (precioOferta > 0 && precioOferta < precioOriginal) {
    return precioOferta;
  }

  // Si existe porcentaje, calcular automáticamente
  if (descuento > 0 && descuento < 100) {
    return Math.round(
      precioOriginal * (1 - descuento / 100)
    );
  }

  return precioOriginal;
}

function porcentajeDescuento(producto) {
  const original = Number(producto.Precio) || 0;
  const final = precioFinal(producto);

  if (!tienePromocion(producto) || original <= 0 || final >= original) {
    return 0;
  }

  return Math.round((1 - final / original) * 100);
}

/* cerrar modal al hacer click fuera */
$("modalImagen")?.addEventListener("click", function (e) {
  if (e.target.id === "modalImagen") {
    cerrarModal();
  }
});

/* ============================= */
/* CARGAR PRODUCTOS */
/* ============================= */

async function fetchProductos() {
  const res = await fetch(sheetURL);
  const csv = await res.text();

  const lines = csv.trim().split("\n");
  const headers = lines.shift().split(",");

  return lines.map((line, index) => {
    const values = line.split(",");
    let obj = {};

    headers.forEach((h, i) => {
      obj[h.trim()] = values[i]?.trim();
    });

    obj.id = index;
    obj.Precio = parseInt(obj.Precio) || 0;
    obj.PrecioOferta = parseInt(obj.PrecioOferta) || 0;
    obj.Descuento = parseFloat(
      (obj.Descuento || "0").replace(",", ".")
    ) || 0;
    obj.Coleccion = limpiarTexto(obj.Coleccion);
    obj.Promo = limpiarTexto(obj.Promo);

    return obj;
  });
}

/* ============================= */
/* FILTRO */
/* ============================= */

function mostrarProductos(coleccion = "todas", boton = null) {

  if (boton) {
    document.querySelectorAll(".colecciones button")
      .forEach(btn => btn.classList.remove("active"));
    boton.classList.add("active");
  }

  const slug = limpiarTexto(coleccion);

  if (slug === "todas") {

    productosFiltrados = productosGlobal;

  } else if (slug === "promo") {

    productosFiltrados = productosGlobal.filter(
      p => porcentajeDescuento(p) > 0
    );

  } else {

    productosFiltrados = productosGlobal.filter(
      p => p.Coleccion === slug
    );

  }

  paginaActual = 1;
  renderPagina();
}

/* ============================= */
/* RENDER */
/* ============================= */

function renderPagina() {

  const cont = $("productos");
  const paginacion = $("paginacion");
  const btnAnterior = $("btnAnterior");
  const btnSiguiente = $("btnSiguiente");
  const infoPagina = $("infoPagina");

  cont.innerHTML = "";

  const totalPaginas = Math.ceil(productosFiltrados.length / productosPorPagina);

  const inicio = (paginaActual - 1) * productosPorPagina;
  const fin = inicio + productosPorPagina;

  productosFiltrados.slice(inicio, fin).forEach(p => {

    const card = document.createElement("div");
    card.className = "card";

    const descuento = porcentajeDescuento(p);

    card.innerHTML = `
  ${descuento > 0 ? `
    <span class="badge-descuento">-${descuento}%</span>
  ` : ""}

  <img src="https://res.cloudinary.com/${cloudName}/image/upload/w_600,q_auto,f_webp/${p.Imagen}"
       class="img-producto">

  <h3>${p.Nombre}</h3>

  <div class="precio">
    ${descuento > 0 ? `
      <span class="precio-anterior">
        ${formatoPrecio(p.Precio)}
      </span>

      <span class="precio-oferta">
        ${formatoPrecio(precioFinal(p))}
      </span>
    ` : `
      ${formatoPrecio(p.Precio)}
    `}
  </div>

  <button class="btn-agregar">Agregar al carrito</button>
`;

    card.querySelector(".img-producto")
      .addEventListener("click", () => abrirModal(p.Imagen));

    card.querySelector(".btn-agregar")
      .addEventListener("click", e => agregarAlCarrito(p, e.target));

    cont.appendChild(card);
  });

  if (totalPaginas <= 1) {
    paginacion.style.display = "none";
  } else {
    paginacion.style.display = "flex";
  }

  infoPagina.textContent = `Página ${paginaActual} de ${totalPaginas}`;
  btnAnterior.disabled = paginaActual === 1;
  btnSiguiente.disabled = paginaActual === totalPaginas;
}

/* ============================= */
/* PAGINACIÓN */
/* ============================= */

function paginaSiguiente() {
  if (paginaActual * productosPorPagina < productosFiltrados.length) {
    paginaActual++;
    renderPagina();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

function paginaAnterior() {
  if (paginaActual > 1) {
    paginaActual--;
    renderPagina();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

/* ============================= */
/* MODAL COMPLETO */
/* ============================= */

function abrirModal(imgId) {
  imagenBase = imgId;
  indexImagen = 0;
  actualizarImagenModal();
  $("modalImagen").classList.add("activo");
}

function cerrarModal() {
  $("modalImagen").classList.remove("activo");
}

function obtenerNombreImagen() {
  return indexImagen === 0 ? imagenBase : `${imagenBase}${indexImagen}`;
}

function actualizarImagenModal() {
  const nombre = obtenerNombreImagen();
  $("imagenGrande").src =
    `https://res.cloudinary.com/${cloudName}/image/upload/w_1200,q_auto,f_webp/${nombre}`;
}

let cargando = false;

function imagenSiguiente() {
  if (cargando) return;
  cargando = true;

  const siguienteIndex = indexImagen + 1;
  const nombre = siguienteIndex === 0 ? imagenBase : `${imagenBase}${siguienteIndex}`;
  const url = `https://res.cloudinary.com/${cloudName}/image/upload/${nombre}`;

  const img = new Image();

  img.onload = () => {
    indexImagen = siguienteIndex;
    $("imagenGrande").src = url;
    cargando = false;
  };

  img.onerror = () => {
    indexImagen = 0;
    $("imagenGrande").src =
      `https://res.cloudinary.com/${cloudName}/image/upload/${imagenBase}`;
    cargando = false;
  };

  img.src = url;
}

function imagenAnterior() {
  if (indexImagen === 0) return;
  indexImagen--;
  actualizarImagenModal();
}

/* ============================= */
/* CARRITO COMPLETO */
/* ============================= */

function agregarAlCarrito(producto, boton) {

  const existente = carrito.find(p => p.id === producto.id);

  if (existente) {
    existente.cantidad++;
  } else {
    carrito.push({ ...producto, cantidad: 1 });
  }

  guardarCarrito();
  actualizarCarritoUI();
  animarBoton(boton);
}

function animarBoton(boton) {
  if (!boton) return;

  const texto = boton.innerText;
  boton.innerText = "Agregado ✓";
  boton.disabled = true;

  setTimeout(() => {
    boton.innerText = texto;
    boton.disabled = false;
  }, 1200);
}

function eliminarProducto(id) {
  carrito = carrito.filter(p => p.id !== id);
  guardarCarrito();
  actualizarCarritoUI();
}

function cambiarCantidad(id, cambio) {
  const item = carrito.find(p => p.id === id);
  if (!item) return;

  item.cantidad += cambio;

  if (item.cantidad <= 0) {
    eliminarProducto(id);
    return;
  }

  guardarCarrito();
  actualizarCarritoUI();
}

/* ============================= */
/* UI CARRITO */
/* ============================= */

function actualizarCarritoUI() {

  const lista = $("listaCarrito");
  const contador = $("contadorCarrito");
  const totalSpan = $("totalCarrito");

  lista.innerHTML = "";

  let total = 0;
  let totalItems = 0;

  carrito.forEach(item => {

    total += precioFinal(item) * item.cantidad;
    totalItems += item.cantidad;

    lista.innerHTML += `
      <div class="item-carrito">
        <img src="https://res.cloudinary.com/${cloudName}/image/upload/w_200,q_auto,f_webp/${item.Imagen}">
        <div class="item-info">
          <h4>${item.Nombre}</h4>
          <div class="precio">
  ${formatoPrecio(precioFinal(item) * item.cantidad)}
</div>

          <div class="controles-cantidad">
            <button onclick="cambiarCantidad(${item.id}, -1)">−</button>
            <span>${item.cantidad}</span>
            <button onclick="cambiarCantidad(${item.id}, 1)">+</button>
          </div>

          <button onclick="eliminarProducto(${item.id})">Eliminar</button>
        </div>
      </div>
    `;
  });

  contador.textContent = totalItems;
  totalSpan.textContent = formatoPrecio(total);
}

/* ============================= */
/* PANEL CARRITO */
/* ============================= */

function abrirCarrito() {
  $("carritoPanel").classList.add("activo");
  $("carritoOverlay").classList.add("activo");
}

function cerrarCarrito() {
  $("carritoPanel").classList.remove("activo");
  $("carritoOverlay").classList.remove("activo");
}

/* ============================= */
/* WHATSAPP */
/* ============================= */

function enviarPedidoWhatsApp() {

  if (!carrito.length) return alert("Tu carrito está vacío");

  let mensaje = "Hola Foxlab Co 👋\n\nPedido:\n\n";
  let total = 0;

  carrito.forEach(item => {
    const subtotal = precioFinal(item) * item.cantidad;
    total += subtotal;

    mensaje += `• ${item.Nombre}\nCantidad: ${item.cantidad}\nSubtotal: ${formatoPrecio(subtotal)}\n\n`;
  });

  mensaje += `Total: ${formatoPrecio(total)}\n\nMi nombre es:`;

  window.open(
    `https://wa.me/${numeroWhatsApp}?text=${encodeURIComponent(mensaje)}`,
    "_blank"
  );

  carrito = [];
  guardarCarrito();
  actualizarCarritoUI();
  cerrarCarrito();
}
function mostrarLoader() {
  $("loader")?.classList.add("activo");
}

function ocultarLoader() {
  $("loader")?.classList.remove("activo");
}
/* ============================= */
/* INIT */
/* ============================= */

(async function init() {
  try {

    mostrarLoader(); // 🔥 mostrar loader

    productosGlobal = await fetchProductos();

    const categoriaURL = obtenerCategoriaDesdeURL();

    if (categoriaURL && categoriaURL !== "todas") {
      mostrarProductos(categoriaURL);
    } else {
      productosFiltrados = [...productosGlobal];
      renderPagina();
    }

    ocultarLoader(); // 🔥 ocultar loader

    actualizarCarritoUI();

  } catch (err) {
    console.error("Error cargando productos:", err);
    ocultarLoader(); // 🔥 por si falla
  }
})();