const quotes = [
  "No necesito un libro de fantasía cuando la magia existe en tu sonrisa.",
  "Hay personas que llegan sin hacer ruido y terminan convirtiéndose en nuestra casualidad favorita.",
  "Qué bonito es coincidir con alguien que convierte una conversación sencilla en un recuerdo.",
  "Si cada pensamiento tuviera una página, encontrarías tu nombre en más de una.",
  "No quiero apresurar la historia; prefiero disfrutar cada capítulo contigo.",
  "A veces, la belleza de un día está en la persona con quien lo compartimos.",
  "Entre tantas historias, qué suerte la mía de encontrar una que me dé curiosidad descubrir.",
  "Tu sonrisa tiene esa extraña manera de hacer que el mundo parezca un lugar más amable.",
  "No hacen falta grandes acontecimientos: algunas de las cosas más bonitas empiezan con un hola."
];

const quoteElement = document.getElementById("welcomeQuote");
const newQuoteButton = document.getElementById("newQuote");
let lastQuote = -1;

function showRandomQuote() {
  let next;
  do { next = Math.floor(Math.random() * quotes.length); } while (quotes.length > 1 && next === lastQuote);
  lastQuote = next;
  quoteElement.classList.remove("quote-change");
  quoteElement.textContent = quotes[next];
  void quoteElement.offsetWidth;
  quoteElement.classList.add("quote-change");
}
showRandomQuote();
newQuoteButton.addEventListener("click", showRandomQuote);

// Pétalos discretos: se crean de forma ocasional para no saturar la pantalla.
const petalLayer = document.getElementById("petalLayer");
function createPetal() {
  const petal = document.createElement("span");
  petal.className = "petal";
  petal.textContent = Math.random() > .5 ? "✿" : "♡";
  petal.style.left = `${Math.random() * 100}%`;
  petal.style.fontSize = `${10 + Math.random() * 13}px`;
  petal.style.animationDuration = `${8 + Math.random() * 8}s`;
  petalLayer.appendChild(petal);
  setTimeout(() => petal.remove(), 17000);
}
setInterval(createPetal, 1500);

// Biblioteca local. Los archivos no se envían a ningún servidor.
const fileInput = document.getElementById("fileInput");
const bookGrid = document.getElementById("bookGrid");
const emptyState = document.getElementById("emptyState");
const searchInput = document.getElementById("searchInput");
const filters = [...document.querySelectorAll(".filter")];
let books = [];
let activeFilter = "all";
let openedCount = 0;

fileInput.addEventListener("change", (event) => {
  [...event.target.files].forEach(file => {
    const extension = file.name.split(".").pop().toLowerCase();
    if (!["pdf", "epub"].includes(extension)) return;
    const url = URL.createObjectURL(file);
    books.push({
      id: `${Date.now()}-${Math.random()}`,
      name: file.name.replace(/\.(pdf|epub)$/i, ""),
      type: extension,
      url,
      favorite: false
    });
  });
  renderBooks();
  fileInput.value = "";
});

function renderBooks() {
  const search = searchInput.value.trim().toLowerCase();
  const visible = books.filter(book => {
    const matchesSearch = book.name.toLowerCase().includes(search);
    const matchesFilter = activeFilter === "all" ||
      (activeFilter === "favorite" && book.favorite) || book.type === activeFilter;
    return matchesSearch && matchesFilter;
  });

  bookGrid.innerHTML = "";
  document.getElementById("bookCount").textContent = books.length;
  document.getElementById("favoriteCount").textContent = books.filter(b => b.favorite).length;
  document.getElementById("readCount").textContent = openedCount;

  if (!visible.length) {
    const message = books.length
      ? "No encontramos libros con ese filtro."
      : "Toca «Importar» para comenzar esta historia.";
    bookGrid.innerHTML = `<div class="empty-state"><span class="empty-rose">🌹</span><h3>${books.length ? "Todavía no aparece ese libro" : "Tu biblioteca espera su primer libro"}</h3><p>${message}</p></div>`;
    return;
  }

  visible.forEach(book => {
    const card = document.createElement("article");
    card.className = "book-card";
    const cover = document.createElement("div");
    cover.className = "book-cover";
    cover.textContent = book.type === "pdf" ? "📕" : "📗";
    const title = document.createElement("h3");
    title.textContent = book.name;
    const meta = document.createElement("p");
    meta.className = "book-meta";
    meta.textContent = book.type.toUpperCase();
    const actions = document.createElement("div");
    actions.className = "book-actions";

    const open = document.createElement("a");
    open.href = book.url;
    open.target = "_blank";
    open.rel = "noopener";
    open.textContent = "Abrir";
    open.addEventListener("click", () => {
      openedCount++;
      setTimeout(renderBooks, 100);
    });

    const favorite = document.createElement("button");
    favorite.type = "button";
    favorite.textContent = book.favorite ? "♥ Favorito" : "♡ Favorito";
    favorite.setAttribute("aria-pressed", String(book.favorite));
    favorite.addEventListener("click", () => {
      book.favorite = !book.favorite;
      renderBooks();
    });

    actions.append(open, favorite);
    card.append(cover, title, meta, actions);
    bookGrid.appendChild(card);
  });
}

searchInput.addEventListener("input", renderBooks);
filters.forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filters.forEach(item => item.classList.toggle("active", item === button));
    renderBooks();
  });
});

// Carta emergente.
const modal = document.getElementById("letterModal");
const openLetter = document.getElementById("openLetter");
const closeLetter = document.getElementById("closeLetter");
function showLetter() {
  modal.hidden = false;
  closeLetter.focus();
}
function hideLetter() {
  modal.hidden = true;
  openLetter.focus();
}
openLetter.addEventListener("click", showLetter);
closeLetter.addEventListener("click", hideLetter);
modal.addEventListener("click", event => {
  if (event.target === modal) hideLetter();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !modal.hidden) hideLetter();
});

// Control de ambiente: un tono generado con Web Audio, solo después de tocar el botón.
const musicToggle = document.getElementById("musicToggle");
const musicIcon = document.getElementById("musicIcon");
const musicLabel = document.getElementById("musicLabel");
let audioContext = null;
let oscillator = null;
let gain = null;
let musicOn = false;

musicToggle.addEventListener("click", () => {
  if (!musicOn) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      musicLabel.textContent = "Audio no disponible";
      return;
    }
    audioContext = new AudioCtx();
    oscillator = audioContext.createOscillator();
    gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 174.61;
    gain.gain.value = 0.018;
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    musicOn = true;
    musicIcon.textContent = "Ⅱ";
    musicLabel.textContent = "Silenciar";
  } else {
    oscillator.stop();
    audioContext.close();
    oscillator = null;
    audioContext = null;
    musicOn = false;
    musicIcon.textContent = "♫";
    musicLabel.textContent = "Ambiente";
  }
  musicToggle.setAttribute("aria-pressed", String(musicOn));
});
