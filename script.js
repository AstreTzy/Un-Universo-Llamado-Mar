const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

const menuButton = $(".menu-toggle");
const nav = $(".nav");

menuButton.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(open));
});

$$(".nav a").forEach(link =>
  link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
  })
);

// Aparición delicada de las secciones.
const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

$$(".reveal").forEach(el => observer.observe(el));

// Jardín botánico.
const note = $("#plant-note");

$$(".plant-card").forEach(card =>
  card.addEventListener("click", () => {
    note.textContent = card.dataset.note;
    note.classList.remove("pulse");
    void note.offsetWidth;
    note.classList.add("pulse");
  })
);

// Carta.
const modal = $("#letter-modal");

$("#open-letter").addEventListener("click", () => {
  modal.hidden = false;
  $("#close-letter").focus();
});

function closeModal() {
  modal.hidden = true;
  $("#open-letter").focus();
}

$("#close-letter").addEventListener("click", closeModal);

modal.addEventListener("click", e => {
  if (e.target === modal) closeModal();
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !modal.hidden) closeModal();
});

// Biblioteca local.
const DB_NAME = "universo-mar-biblioteca";
const STORE = "libros";
let db;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);

    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, {
        keyPath: "id",
        autoIncrement: true
      });
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function transact(mode, callback) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);

    callback(store, resolve, reject);
    tx.onerror = () => reject(tx.error);
  });
}

// Mostrar libros.
function showBooks(items) {
  const list = $("#book-list");
  list.innerHTML = "";

  if (!items.length) {
    list.innerHTML =
      '<p class="empty-books">Todavía no hay libros guardados. Tu próxima lectura puede comenzar aquí.</p>';
    return;
  }

  items.forEach(item => {
    const row = document.createElement("div");
    row.className = "book-item";

    const name = document.createElement("span");
    name.textContent = item.name;

    const actions = document.createElement("span");

    const open = document.createElement("a");
    open.href = URL.createObjectURL(item.file);
    open.target = "_blank";
    open.rel = "noopener";
    open.textContent = "Abrir";

    const remove = document.createElement("button");
    remove.textContent = "Quitar";

    remove.addEventListener("click", async () => {
      await transact("readwrite", store => store.delete(item.id));
      await refreshBooks();
    });

    actions.append(open, " · ", remove);
    row.append(name, actions);
    list.append(row);
  });
}

// Actualizar biblioteca.
async function refreshBooks() {
  const items = await transact("readonly", (store, resolve) => {
    const req = store.getAll();

    req.onsuccess = () => {
      resolve(
        req.result.filter(
          item => item.type === "pdf" || item.type === "epub"
        )
      );
    };
  });

  showBooks(items);
  await refreshFoodPhotos();
}

// Mostrar fotografías.
async function refreshFoodPhotos() {
  const gallery = $("#food-gallery");

  if (!gallery) return;

  const items = await transact("readonly", (store, resolve) => {
    const req = store.getAll();

    req.onsuccess = () => {
      resolve(req.result.filter(item => item.type === "photo"));
    };
  });

  gallery.innerHTML = "";

  if (!items.length) {
    gallery.innerHTML =
      '<p class="empty-books">Todavía no hay fotografías. Este espacio espera sus primeras creaciones.</p>';
    return;
  }

  items.forEach(item => {
    const figure = document.createElement("figure");
    figure.className = "food-photo";

    const img = document.createElement("img");
    img.src = URL.createObjectURL(item.file);
    img.alt = item.name || "Platillo preparado";

    const caption = document.createElement("figcaption");
    caption.textContent =
      item.caption || item.name || "Una creación para recordar";

    const remove = document.createElement("button");
    remove.type = "button";
    remove.title = "Quitar fotografía";
    remove.setAttribute("aria-label", "Quitar fotografía");
    remove.textContent = "×";

    remove.addEventListener("click", async () => {
      await transact("readwrite", store => store.delete(item.id));
      await refreshFoodPhotos();
    });

    figure.append(img, caption, remove);
    gallery.append(figure);
  });
}

// Notificaciones.
function toast(message) {
  const el = $("#toast");

  el.textContent = message;
  el.classList.add("show");

  clearTimeout(toast.timer);

  toast.timer = setTimeout(() => {
    el.classList.remove("show");
  }, 2600);
}

// Subir libros.
$("#book-upload").addEventListener("change", async e => {
  const files = [...e.target.files];

  for (const file of files) {
    const ext = file.name.toLowerCase().split(".").pop();

    if (!["pdf", "epub"].includes(ext)) continue;

    await transact("readwrite", store =>
      store.add({
        name: file.name,
        file,
        type: ext
      })
    );
  }

  await refreshBooks();

  if (files.length) {
    toast("Tus lecturas se guardaron en este dispositivo.");
  }

  e.target.value = "";
});

// Subir fotografías.
$("#food-upload").addEventListener("change", async e => {
  const photos = [...e.target.files].filter(file =>
    file.type.startsWith("image/")
  );

  for (const file of photos) {
    await transact("readwrite", store =>
      store.add({
        name: file.name,
        file,
        type: "photo",
        caption: file.name.replace(/\.[^.]+$/, "")
      })
    );
  }

  await refreshFoodPhotos();

  if (photos.length) {
    toast("Las fotografías de tus platillos se guardaron en este dispositivo.");
  }

  e.target.value = "";
});

// REPRODUCTOR MUSICAL.
const musicaFondo = $("#musicaFondo");
const musicButton = $("#musicButton");
const musicIcon = $("#musicIcon");
const musicText = $("#musicText");

if (musicaFondo && musicButton && musicIcon && musicText) {
  musicaFondo.volume = 0.35;

  musicButton.addEventListener("click", async () => {
    if (musicaFondo.paused) {
      try {
        await musicaFondo.play();

        musicIcon.textContent = "Ⅱ";
        musicText.textContent = "Pausar melodía";

        musicButton.setAttribute("aria-pressed", "true");

      } catch (error) {
        musicText.textContent =
          "No se pudo reproducir; inténtalo de nuevo";

        console.error(
          "Error al reproducir musica.mp3:",
          error
        );
      }

    } else {
      musicaFondo.pause();

      musicIcon.textContent = "♫";
      musicText.textContent = "Reproducir nuestra melodía";

      musicButton.setAttribute("aria-pressed", "false");
    }
  });
}

// Inicializar biblioteca.
(async () => {
  if (!("indexedDB" in window)) {
    $("#book-list").innerHTML =
      '<p class="empty-books">Este navegador no permite guardar archivos localmente.</p>';
    return;
  }

  try {
    db = await openDB();
    await refreshBooks();

  } catch {
    $("#book-list").innerHTML =
      '<p class="empty-books">No se pudo abrir el almacenamiento local de la biblioteca.</p>';
  }
})();
