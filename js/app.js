const API = "https://www.themealdb.com/api/json/v1/1";
const KEY = "cocina_curada_v1";
const SESSION_KEY = "cocina_admin_sesion";
const ADMIN_CREDS = { user: "admin", pass: "1234" };

const INICIALES = [
  {
    id: "52772",
    title: "Teriyaki Chicken Casserole",
    category: "Chicken",
    area: "Japanese",
    thumb: "https://www.themealdb.com/images/media/meals/wvpsxx1468256321.jpg",
    ingredients: ["3/4 cup soy sauce", "1/2 cup water", "1/4 cup brown sugar", "1.5 lb chicken thighs"],
    instructions: "Mix soy sauce, water, and brown sugar. Arrange chicken in a baking dish, pour sauce over it, and bake until tender and glazed."
  },
  {
    id: "52874",
    title: "Beef and Mustard Pie",
    category: "Beef",
    area: "British",
    thumb: "https://www.themealdb.com/images/media/meals/sytuqu1511553755.jpg",
    ingredients: ["1 kg beef chuck", "2 tbsp wholegrain mustard", "2 onions", "500 ml beef stock"],
    instructions: "Brown beef and onions, add mustard and stock, simmer until tender, cover with pastry, and bake until golden."
  }
];

const $ = (id) => document.getElementById(id);
const enPaginaAdmin = window.location.pathname.endsWith("admin.html");
let estado = { esAdmin: false, recetas: [], favoritos: [], destacadaId: null };

document.addEventListener("DOMContentLoaded", () => {
  const sesionActiva = sessionStorage.getItem(SESSION_KEY) === "true";

  if (enPaginaAdmin && !sesionActiva) {
    window.location.href = "index.html";
    return;
  }

  const guardado = JSON.parse(localStorage.getItem(KEY) || "null");
  estado = guardado
    ? { esAdmin: enPaginaAdmin && sesionActiva, recetas: guardado.recetas || [], favoritos: guardado.favoritos || [], destacadaId: guardado.destacadaId ?? null }
    : { esAdmin: enPaginaAdmin && sesionActiva, recetas: [...INICIALES], favoritos: [], destacadaId: INICIALES[0].id };

  conectarEventos();
  guardarYRenderizar();
});

function guardarYRenderizar() {
  localStorage.setItem(KEY, JSON.stringify({
    recetas: estado.recetas,
    favoritos: estado.favoritos,
    destacadaId: estado.destacadaId
  }));
  renderTodo();
}

function conectarEventos() {
  if ($("switch-rol")) {
    $("switch-rol").addEventListener("change", (e) => {
      if (e.target.checked) {
        e.target.checked = false;
        if (sessionStorage.getItem(SESSION_KEY) === "true") {
          window.location.href = "admin.html";
        } else {
          $("modal-login").classList.remove("d-none");
          $("login-user").focus();
        }
      }
    });
  }

  if ($("form-login")) {
    $("form-login").addEventListener("submit", (e) => {
      e.preventDefault();
      const user = $("login-user").value.trim();
      const pass = $("login-pass").value.trim();

      if (user === ADMIN_CREDS.user && pass === ADMIN_CREDS.pass) {
        sessionStorage.setItem(SESSION_KEY, "true");
        window.location.href = "admin.html";
      } else {
        alerta("Usuario o contraseña incorrectos.", "danger");
      }
    });

    $("btn-cerrar-login").addEventListener("click", () => $("modal-login").classList.add("d-none"));
    $("modal-login").addEventListener("click", (e) => {
      if (e.target === $("modal-login")) $("modal-login").classList.add("d-none");
    });
  }

  if ($("btn-logout")) {
    $("btn-logout").addEventListener("click", () => {
      sessionStorage.removeItem(SESSION_KEY);
      window.location.href = "index.html";
    });
  }

  if ($("btn-buscar-api")) {
    $("btn-buscar-api").addEventListener("click", importarPorNombre);
    $("btn-random-api").addEventListener("click", importarAleatoria);
    $("btn-reset").addEventListener("click", () => {
      localStorage.removeItem(KEY);
      location.reload();
    });
  }

  if ($("form-editar")) {
    $("form-editar").addEventListener("submit", guardarEdicion);
    $("btn-cerrar-editar").addEventListener("click", cerrarEditar);
    $("btn-cancelar-editar").addEventListener("click", cerrarEditar);
    $("modal-editar").addEventListener("click", (e) => {
      if (e.target === $("modal-editar")) cerrarEditar();
    });
  }

  ["input-filtro", "select-categoria", "check-favs"].forEach((id) => {
    $(id).addEventListener(id === "input-filtro" ? "input" : "change", renderGaleria);
  });

  $("btn-cerrar-alerta").addEventListener("click", () => $("alerta").classList.add("d-none"));
  $("btn-cerrar-modal").addEventListener("click", cerrarModal);
  $("modal").addEventListener("click", (e) => { if (e.target === $("modal")) cerrarModal(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      cerrarModal();
      cerrarEditar();
      if ($("modal-login")) $("modal-login").classList.add("d-none");
    }
  });
}

function formatear(meal) {
  const ingredients = [];
  for (let i = 1; i <= 20; i++) {
    const ing = (meal[`strIngredient${i}`] || "").trim();
    const med = (meal[`strMeasure${i}`] || "").trim();
    if (ing) ingredients.push(med ? `${med} — ${ing}` : ing);
  }
  return {
    id: meal.idMeal,
    title: meal.strMeal,
    category: meal.strCategory || "General",
    area: meal.strArea || "Internacional",
    thumb: meal.strMealThumb,
    ingredients,
    instructions: meal.strInstructions || "Sin instrucciones."
  };
}

async function importarPorNombre() {
  if (!estado.esAdmin) return;
  const q = $("input-api").value.trim();
  if (!q) return alerta("Escribe un platillo para importar.", "warning");

  try {
    const data = await (await fetch(`${API}/search.php?s=${encodeURIComponent(q)}`)).json();
    if (!data.meals) return alerta(`Sin resultados para "${q}".`, "info");

    const nuevas = data.meals.slice(0, 3)
      .filter((m) => !estado.recetas.some((r) => r.id === m.idMeal))
      .map(formatear);

    estado.recetas.unshift(...nuevas);
    guardarYRenderizar();
    alerta(nuevas.length ? `Se importaron ${nuevas.length} receta(s).` : "Ya estaban en el catálogo.", "success");
  } catch {
    alerta("Error al consultar TheMealDB.", "danger");
  }
}

async function importarAleatoria() {
  if (!estado.esAdmin) return;
  try {
    const data = await (await fetch(`${API}/random.php`)).json();
    const meal = data.meals?.[0];
    if (!meal) return;
    if (estado.recetas.some((r) => r.id === meal.idMeal)) return alerta("Esa receta aleatoria ya existe.", "info");

    estado.recetas.unshift(formatear(meal));
    guardarYRenderizar();
    alerta(`Se importó "${meal.strMeal}".`, "success");
  } catch {
    alerta("Error al traer receta aleatoria.", "danger");
  }
}

function abrirEditar(id) {
  if (!estado.esAdmin || !$("modal-editar")) return;
  const r = estado.recetas.find((x) => x.id === id);
  if (!r) return;

  $("edit-id").value = r.id;
  $("edit-titulo").value = r.title;
  $("edit-categoria").value = r.category;
  $("edit-area").value = r.area;
  $("edit-ingredientes").value = r.ingredients.join("\n");
  $("edit-pasos").value = r.instructions;
  $("modal-editar").classList.remove("d-none");
  document.body.style.overflow = "hidden";
}

function cerrarEditar() {
  if ($("modal-editar")) {
    $("modal-editar").classList.add("d-none");
    document.body.style.overflow = "";
  }
}

function guardarEdicion(e) {
  e.preventDefault();
  if (!estado.esAdmin) return;

  const id = $("edit-id").value;
  const idx = estado.recetas.findIndex((x) => x.id === id);
  if (idx === -1) return;

  estado.recetas[idx] = {
    ...estado.recetas[idx],
    title: $("edit-titulo").value.trim(),
    category: $("edit-categoria").value.trim() || "General",
    area: $("edit-area").value.trim() || "Internacional",
    ingredients: $("edit-ingredientes").value.split("\n").map((s) => s.trim()).filter(Boolean),
    instructions: $("edit-pasos").value.trim()
  };

  cerrarEditar();
  guardarYRenderizar();
  alerta("Receta actualizada correctamente.", "success");
}

function toggleFavorito(id) {
  estado.favoritos = estado.favoritos.includes(id)
    ? estado.favoritos.filter((x) => x !== id)
    : [...estado.favoritos, id];
  guardarYRenderizar();
}

function marcarDestacada(id) {
  if (!estado.esAdmin) return;
  estado.destacadaId = id;
  guardarYRenderizar();
  alerta("Receta destacada actualizada.", "success");
}

function eliminarReceta(id) {
  if (!estado.esAdmin) return;
  estado.recetas = estado.recetas.filter((r) => r.id !== id);
  estado.favoritos = estado.favoritos.filter((x) => x !== id);
  if (estado.destacadaId === id) estado.destacadaId = null;
  guardarYRenderizar();
  alerta("Receta eliminada.", "secondary");
}

function renderTodo() {
  if ($("contador")) $("contador").textContent = `${estado.recetas.length} en caché`;

  const catActual = $("select-categoria").value;
  const cats = [...new Set(estado.recetas.map((r) => r.category))].sort();
  $("select-categoria").innerHTML = `<option value="Todas">Todas las categorías</option>` +
    cats.map((c) => `<option value="${c}">${c}</option>`).join("");
  if (cats.includes(catActual)) $("select-categoria").value = catActual;

  renderDestacada();
  renderGaleria();
}

function renderDestacada() {
  const r = estado.recetas.find((x) => x.id === estado.destacadaId);
  $("seccion-destacada").classList.toggle("d-none", !r);
  if (!r) return;

  $("seccion-destacada").innerHTML = `
    <div class="card bg-astro-card border-pastel overflow-hidden">
      <div class="row g-0 align-items-center">
        <div class="col-md-4"><img src="${r.thumb}" alt="Fotografía de ${r.title}" class="w-100 object-fit-cover" style="height:210px"></div>
        <div class="col-md-8 card-body">
          <span class="badge bg-pastel text-dark mb-2">Destacada · ${r.category}</span>
          <h5 class="text-white">${r.title}</h5>
          <p class="text-secondary small">${r.instructions.slice(0, 180)}...</p>
          <button class="btn btn-sm btn-outline-pastel" onclick="abrirModal('${r.id}')">Ver receta</button>
        </div>
      </div>
    </div>
  `;
}

function renderGaleria() {
  const q = $("input-filtro").value.toLowerCase().trim();
  const cat = $("select-categoria").value;
  const soloFavs = $("check-favs").checked;

  const lista = estado.recetas.filter((r) =>
    (!q || r.title.toLowerCase().includes(q) || r.instructions.toLowerCase().includes(q) || r.ingredients.some((i) => i.toLowerCase().includes(q))) &&
    (cat === "Todas" || r.category === cat) &&
    (!soloFavs || estado.favoritos.includes(r.id))
  );

  $("galeria").innerHTML = lista.length ? lista.map((r) => {
    const esFav = estado.favoritos.includes(r.id);
    return `
      <div class="col-md-6 col-lg-4">
        <div class="card h-100 bg-astro-card border-secondary">
          <img src="${r.thumb}" alt="Fotografía de ${r.title}" class="card-img-top" loading="lazy">
          <div class="card-body d-flex flex-column">
            <div class="d-flex justify-content-between mb-2">
              <span class="badge bg-dark border border-secondary text-pastel">${r.category}</span>
              <small class="text-secondary">${r.area}</small>
            </div>
            <h6 class="text-white">${r.title}</h6>
            <p class="text-secondary small flex-grow-1">${r.instructions.slice(0, 95)}...</p>
            <div class="d-flex justify-content-between pt-2 border-top border-secondary">
              <button class="btn btn-sm btn-outline-pastel" onclick="abrirModal('${r.id}')">Ver receta</button>
              <button class="btn btn-sm ${esFav ? "btn-danger" : "btn-outline-light"}" aria-label="${esFav ? "Quitar de favoritos" : "Marcar como favorita"}" onclick="toggleFavorito('${r.id}')">
                <i class="bi ${esFav ? "bi-heart-fill" : "bi-heart"}"></i>
              </button>
            </div>
            ${estado.esAdmin ? `
              <div class="d-flex gap-2 mt-2 pt-2 border-top border-warning">
                <button class="btn btn-sm btn-outline-pastel" onclick="abrirEditar('${r.id}')"><i class="bi bi-pencil"></i> Editar</button>
                <button class="btn btn-sm btn-warning flex-grow-1" onclick="marcarDestacada('${r.id}')">Destacar</button>
                <button class="btn btn-sm btn-outline-danger" aria-label="Eliminar receta" onclick="eliminarReceta('${r.id}')"><i class="bi bi-trash"></i></button>
              </div>
            ` : ""}
          </div>
        </div>
      </div>
    `;
  }).join("") : `<p class="text-center text-secondary py-4">No hay recetas con esos filtros.</p>`;
}

function abrirModal(id) {
  const r = estado.recetas.find((x) => x.id === id);
  if (!r) return;
  $("modal-titulo").textContent = r.title;
  $("modal-meta").textContent = `${r.category} · ${r.area}`;
  $("modal-img").src = r.thumb;
  $("modal-img").alt = `Fotografía de ${r.title}`;
  $("modal-ingredientes").innerHTML = r.ingredients.map((i) => `<li>${i}</li>`).join("");
  $("modal-pasos").textContent = r.instructions;
  $("modal").classList.remove("d-none");
  document.body.style.overflow = "hidden";
}

function cerrarModal() {
  $("modal").classList.add("d-none");
  document.body.style.overflow = "";
}

function alerta(msg, tipo) {
  $("alerta").className = `alert alert-${tipo} d-flex justify-content-between align-items-center`;
  $("alerta-texto").textContent = msg;
}