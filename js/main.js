/* ============================= */
/* UTILIDADES GLOBALES */
/* ============================= */

const $ = id => document.getElementById(id);
const formatoPrecio = num => `$${Number(num).toLocaleString()}`;
const limpiarTexto = texto => texto?.trim().toLowerCase();

/* ============================= */
/* NAV ACTIVE */
/* ============================= */

const links = document.querySelectorAll(".filter");
const current = window.location.pathname;

links.forEach(link => {
  if (current.includes(link.getAttribute("href"))) {
    link.classList.add("active");
  }
});

/* ============================= */
/* MENU HAMBURGUESA */
/* ============================= */

const menuBtn = document.getElementById("menuBtn");
const discoverBtn = document.getElementById("dBtn");
const mobileMenu = document.getElementById("mobileMenu");
const overlay = document.getElementById("overlay");

if (menuBtn && mobileMenu && overlay && discoverBtn) {
  menuBtn.addEventListener("click", () => {
    mobileMenu.classList.toggle("active");
    overlay.classList.toggle("active");
  });

 discoverBtn.addEventListener("click", () => {
    mobileMenu.classList.toggle("active");
    overlay.classList.toggle("active");
  }); 

  overlay.addEventListener("click", () => {
    mobileMenu.classList.remove("active");
    overlay.classList.remove("active");
  });
}


/* ================================= */
/* FOX CUSTOM LAB - COTIZADOR */
/* ================================= */

(() => {
  "use strict";

  const URL_PRODUCTOS =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vS3RoyUdzR10ZG9S8rggJ0fHYbWhCICUWS6FlHxLc5xp6yA4UXDqWxiwGdfu90onmAbFWnl1O8XnNNs/pub?gid=0&single=true&output=csv";

  const URL_ESTAMPADOS =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vS3RoyUdzR10ZG9S8rggJ0fHYbWhCICUWS6FlHxLc5xp6yA4UXDqWxiwGdfu90onmAbFWnl1O8XnNNs/pub?gid=1788631665&single=true&output=csv";

  const WHATSAPP = "573126161008";
  const COSTO_DISENO = 5000;

  const $ = id => document.getElementById(id);

  const formatoPrecio = valor =>
    new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0
    }).format(valor);

  const normalizar = texto =>
    String(texto ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

  // Convierte valores de la hoja a números.
  function convertirPrecio(valor) {
    const limpio = String(valor ?? "")
      .replace(/[^\d-]/g, "");

    return Number(limpio);
  }

  // Lector CSV compatible con comas dentro de campos y comillas.
  function leerCSV(texto) {
    const filas = [];
    let fila = [];
    let campo = "";
    let dentroComillas = false;

    texto = texto.replace(/^\uFEFF/, "");

    for (let i = 0; i < texto.length; i++) {
      const caracter = texto[i];
      const siguiente = texto[i + 1];

      if (caracter === '"' && dentroComillas && siguiente === '"') {
        campo += '"';
        i++;
      } else if (caracter === '"') {
        dentroComillas = !dentroComillas;
      } else if (caracter === "," && !dentroComillas) {
        fila.push(campo.trim());
        campo = "";
      } else if (
        (caracter === "\n" || caracter === "\r") &&
        !dentroComillas
      ) {
        if (caracter === "\r" && siguiente === "\n") i++;

        fila.push(campo.trim());

        if (fila.some(valor => valor !== "")) {
          filas.push(fila);
        }

        fila = [];
        campo = "";
      } else {
        campo += caracter;
      }
    }

    fila.push(campo.trim());

    if (fila.some(valor => valor !== "")) {
      filas.push(fila);
    }

    if (filas.length < 2) {
      throw new Error("El CSV no contiene suficientes filas.");
    }

    const encabezados = filas[0].map(normalizar);

    return filas.slice(1).map(columnas => {
      const objeto = {};

      encabezados.forEach((encabezado, indice) => {
        objeto[encabezado] = columnas[indice] ?? "";
      });

      return objeto;
    });
  }

  // Descarga una pestaña publicada como CSV.
  async function cargarCSV(url) {
    const separador = url.includes("?") ? "&" : "?";

    const respuesta = await fetch(
      url + separador + "_=" + Date.now(),
      { cache: "no-store" }
    );

    if (!respuesta.ok) {
      throw new Error("No se pudo descargar la hoja de precios.");
    }

    const contenido = await respuesta.text();

    if (
      contenido.includes("<html") ||
      contenido.includes("<!DOCTYPE")
    ) {
      throw new Error("Google Sheets no devolvió un archivo CSV.");
    }

    return leerCSV(contenido);
  }

  // Elementos del cotizador.
  const producto = $("flProducto");

  // Si no estamos en la página del cotizador, salir.
  if (!producto) return;

  const cantidad = $("flCantidad");
  const espalda = $("flEspalda");
  const frente = $("flFrente");
  const escudo = $("flEscudo");

  const resumenProducto = $("flResumenProducto");
  const subtotalPrendas = $("flSubtotalPrendas");
  const subtotalEstampados = $("flSubtotalEstampados");
  const subtotalDiseno = $("flSubtotalDiseno");
  const precioUnitario = $("flPrecioUnitario");
  const total = $("flTotal");

  const enviar = $("flEnviarCotizacion");
  const estado = $("flEstadoDatos");

  const precioEspalda = $("flPrecioEspalda");
  const precioFrente = $("flPrecioFrente");
  const precioEscudo = $("flPrecioEscudo");

  let productos = [];
  let estampados = [];
  let cotizacionActual = null;
  let datosCargados = false;

  function mostrarEstado(mensaje, error = false) {
    if (!estado) return;

    estado.textContent = mensaje;
    estado.style.color = error ? "#ff7777" : "#d4a373";
  }

  function obtenerColumna(objeto, nombres) {
    for (const nombre of nombres) {
      const clave = normalizar(nombre);

      if (objeto[clave] !== undefined) {
        return objeto[clave];
      }
    }

    return undefined;
  }

  // Identificar productos según las columnas de Google Sheets.
  function procesarProductos(filas) {
    return filas.map(fila => {
      const nombre = obtenerColumna(fila, ["Producto"]);
      const precio = convertirPrecio(
        obtenerColumna(fila, ["Precio final"])
      );

      const id = obtenerColumna(fila, ["ID Inventario"]);

      return {
        id: String(id ?? "").trim(),
        nombre: String(nombre ?? "").trim(),
        precio
      };
    }).filter(item =>
      item.nombre &&
      Number.isFinite(item.precio) &&
      item.precio >= 0
    );
  }

  // Identificar tarifas de estampado.
  function procesarEstampados(filas) {
    return filas.map(fila => {
      const nombre = obtenerColumna(fila, ["Tamaño"]);
      const precio = convertirPrecio(
        obtenerColumna(fila, ["Costo"])
      );

      return {
        nombre: String(nombre ?? "").trim(),
        clave: normalizar(nombre),
        precio
      };
    }).filter(item =>
      item.nombre &&
      Number.isFinite(item.precio) &&
      item.precio >= 0
    );
  }

  function buscarEstampado(nombre) {
    return estampados.find(item =>
      item.clave === normalizar(nombre)
    );
  }

  function actualizarPreciosVisibles() {
    const espaldaCSV = buscarEstampado("Espalda");
    const frenteCSV = buscarEstampado("Frente");
    const escudoCSV = buscarEstampado("Escudo");

    const actualizar = (elemento, dato) => {
      if (elemento) {
        elemento.textContent = dato
          ? formatoPrecio(dato.precio)
          : "No disponible";
      }
    };

    actualizar(precioEspalda, espaldaCSV);
    actualizar(precioFrente, frenteCSV);
    actualizar(precioEscudo, escudoCSV);
  }

  function cargarOpcionesProductos() {
    producto.innerHTML =
      '<option value="">Selecciona una referencia</option>';

    productos.forEach(item => {
      const opcion = document.createElement("option");

      opcion.value = item.id;
      opcion.textContent =
        `${item.nombre} - ${formatoPrecio(item.precio)}`;

      producto.appendChild(opcion);
    });
  }

  function obtenerCostoEstampado() {
    let costo = 0;

    if (espalda.checked && frente.checked) {
      const combinado = buscarEstampado("Espalda y Frente");

      if (!combinado) {
        throw new Error(
          "No se encontró la tarifa de Espalda y Frente en Google Sheets."
        );
      }

      costo += combinado.precio;

    } else {
      if (espalda.checked) {
        const dato = buscarEstampado("Espalda");

        if (!dato) {
          throw new Error("No se encontró la tarifa de Espalda.");
        }

        costo += dato.precio;
      }

      if (frente.checked) {
        const dato = buscarEstampado("Frente");

        if (!dato) {
          throw new Error("No se encontró la tarifa de Frente.");
        }

        costo += dato.precio;
      }
    }

    if (escudo.checked) {
      const dato = buscarEstampado("Escudo");

      if (!dato) {
        throw new Error("No se encontró la tarifa de Escudo.");
      }

      costo += dato.precio;
    }

    return costo;
  }

  function calcularCotizacion() {
    if (!datosCargados) return;

    const id = String(producto.value);
    const seleccionado = productos.find(item => item.id === id);

    const unidades = Math.max(
      1,
      Math.floor(Number(cantidad.value) || 1)
    );

    cantidad.value = unidades;

    if (!seleccionado) {
      resumenProducto.textContent =
        "Selecciona un producto para comenzar.";

      subtotalPrendas.textContent = formatoPrecio(0);
      subtotalEstampados.textContent = formatoPrecio(0);
      subtotalDiseno.textContent = formatoPrecio(0);
      precioUnitario.textContent = formatoPrecio(0);
      total.textContent = formatoPrecio(0);

      enviar.disabled = true;
      cotizacionActual = null;
      return;
    }

    try {
      const costoEstampado = obtenerCostoEstampado();

      const disenoSeleccionado = document.querySelector(
        'input[name="flDiseno"]:checked'
      );

      const costoDiseno = Number(
        disenoSeleccionado?.value || 0
      );

      const valorPrendas = seleccionado.precio * unidades;
      const valorEstampados = costoEstampado * unidades;

      const unitario =
        seleccionado.precio + costoEstampado;

      const totalPedido =
        valorPrendas + valorEstampados + costoDiseno;

      const ubicaciones = [];

      if (espalda.checked) ubicaciones.push("Espalda");
      if (frente.checked) ubicaciones.push("Frente");
      if (escudo.checked) ubicaciones.push("Escudo");

      resumenProducto.textContent =
        `${seleccionado.nombre} × ${unidades}`;

      subtotalPrendas.textContent =
        formatoPrecio(valorPrendas);

      subtotalEstampados.textContent =
        formatoPrecio(valorEstampados);

      subtotalDiseno.textContent =
        formatoPrecio(costoDiseno);

      precioUnitario.textContent =
        formatoPrecio(unitario);

      total.textContent =
        formatoPrecio(totalPedido);

      cotizacionActual = {
        producto: seleccionado.nombre,
        precioBase: seleccionado.precio,
        cantidad: unidades,
        estampados: ubicaciones,
        costoEstampado,
        costoDiseno,
        precioUnitario: unitario,
        total: totalPedido
      };

      enviar.disabled = false;

    } catch (error) {
      enviar.disabled = true;
      cotizacionActual = null;
      mostrarEstado(error.message, true);
    }
  }

  // Conectar ambas pestañas.
  async function iniciarCotizador() {
    try {
      mostrarEstado("Conectando con Google Sheets...");

      enviar.disabled = true;

      const [filasProductos, filasEstampados] =
        await Promise.all([
          cargarCSV(URL_PRODUCTOS),
          cargarCSV(URL_ESTAMPADOS)
        ]);

      const nuevosProductos =
        procesarProductos(filasProductos);

      const nuevosEstampados =
        procesarEstampados(filasEstampados);

      if (!nuevosProductos.length) {
        throw new Error(
          "No se encontraron productos válidos en la hoja."
        );
      }

      if (!nuevosEstampados.length) {
        throw new Error(
          "No se encontraron tarifas de estampado."
        );
      }

      productos = nuevosProductos;
      estampados = nuevosEstampados;

      cargarOpcionesProductos();
      actualizarPreciosVisibles();

      datosCargados = true;

      mostrarEstado(
        `Precios actualizados · ${productos.length} productos disponibles.`
      );

      calcularCotizacion();

    } catch (error) {
      datosCargados = false;
      enviar.disabled = true;

      mostrarEstado(
        `No se pudieron cargar los precios: ${error.message}`,
        true
      );

      console.error("FOX CUSTOM LAB:", error);
    }
  }

  // Escuchar cambios en los controles.
  [
    producto,
    cantidad,
    espalda,
    frente,
    escudo
  ].forEach(elemento => {
    elemento.addEventListener("change", calcularCotizacion);
  });

  document.querySelectorAll(
    'input[name="flDiseno"]'
  ).forEach(radio => {
    radio.addEventListener("change", calcularCotizacion);
  });

  // Enviar pedido a WhatsApp.
  enviar.addEventListener("click", () => {
    if (!cotizacionActual) return;

    const c = cotizacionActual;

    const mensaje = [
      "Hola FoxLab Co. Quiero solicitar esta cotización:",
      "",
      `Producto: ${c.producto}`,
      `Cantidad: ${c.cantidad}`,
      `Precio base por prenda: ${formatoPrecio(c.precioBase)}`,
      `Estampados: ${c.estampados.length ? c.estampados.join(" + ") : "Sin estampados"}`,
      `Estampados por prenda: ${formatoPrecio(c.costoEstampado)}`,
      `Precio unitario: ${formatoPrecio(c.precioUnitario)}`,
      `Diseño: ${formatoPrecio(c.costoDiseno)}`,
      "",
      `TOTAL ESTIMADO: ${formatoPrecio(c.total)}`,
      "",
      "Quedo atento a la confirmación del pedido."
    ].join("\n");

    window.open(
      `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`,
      "_blank"
    );
  });

  // Primera carga.
  iniciarCotizador();

})();
