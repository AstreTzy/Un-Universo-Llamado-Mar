const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];

const menuButton = $(".menu-toggle");
const nav = $(".nav");
menuButton.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(open));
});
$$(".nav a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open");
  menuButton.setAttribute("aria-expanded", "false");
}));

// Aparición delicada de los capítulos al entrar en pantalla.
const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
      observer.unobserve(entry.target);
    }
  });
}, {threshold: .12});
$$(".reveal").forEach(el => observer.observe(el));

const note = $("#plant-note");
$$(".plant-card").forEach(card => card.addEventListener("click", () => {
  note.textContent = card.dataset.note;
  note.classList.remove("pulse");
  void note.offsetWidth;
  note.classList.add("pulse");
}));

const modal = $("#letter-modal");
$("#open-letter").addEventListener("click", () => {
  modal.hidden = false;
  $("#close-letter").focus();
});
function closeModal(){ modal.hidden = true; $("#open-letter").focus(); }
$("#close-letter").addEventListener("click", closeModal);
modal.addEventListener("click", e => { if(e.target === modal) closeModal(); });
document.addEventListener("keydown", e => { if(e.key === "Escape" && !modal.hidden) closeModal(); });

// Biblioteca local. IndexedDB conserva los archivos en este navegador.
const DB_NAME = "universo-mar-biblioteca";
const STORE = "libros";
let db;
function openDB(){
  return new Promise((resolve,reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, {keyPath:"id",autoIncrement:true});
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function transact(mode, callback){
  return new Promise((resolve,reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    callback(store, resolve, reject);
    tx.onerror = () => reject(tx.error);
  });
}
function showBooks(items){
  const list = $("#book-list");
  list.innerHTML = "";
  if(!items.length){ list.innerHTML = '<p class="empty-books">Todavía no hay libros guardados. Tu próxima lectura puede comenzar aquí.</p>'; return; }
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
async function refreshBooks(){
  const items = await transact("readonly", (store, resolve) => {
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result.filter(item => item.type === "pdf" || item.type === "epub"));
  });
  showBooks(items);
  await refreshFoodPhotos();
}
async function refreshFoodPhotos(){
  const gallery = $("#food-gallery");
  if(!gallery) return;
  const items = await transact("readonly", (store, resolve) => {
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result.filter(item => item.type === "photo"));
  });
  gallery.innerHTML = "";
  if(!items.length){
    gallery.innerHTML = '<p class="empty-books">Todavía no hay fotografías. Este espacio espera sus primeras creaciones.</p>';
    return;
  }
  items.forEach(item => {
    const figure = document.createElement("figure");
    figure.className = "food-photo";
    const img = document.createElement("img");
    img.src = URL.createObjectURL(item.file);
    img.alt = item.name || "Platillo preparado";
    const caption = document.createElement("figcaption");
    caption.textContent = item.caption || item.name || "Una creación para recordar";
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
function toast(message){
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2600);
}
$("#book-upload").addEventListener("change", async e => {
  const files = [...e.target.files];
  for(const file of files){
    const ext = file.name.toLowerCase().split(".").pop();
    if(!["pdf","epub"].includes(ext)) continue;
    await transact("readwrite", store => store.add({name:file.name,file,type:ext}));
  }
  await refreshBooks();
  if(files.length) toast("Tus lecturas se guardaron en este dispositivo.");
  e.target.value = "";
});

$("#food-upload").addEventListener("change", async e => {
  const photos = [...e.target.files].filter(file => file.type.startsWith("image/"));
  for(const file of photos){
    await transact("readwrite", store => store.add({name:file.name,file,type:"photo",caption:file.name.replace(/\.[^.]+$/, "")}));
  }
  await refreshFoodPhotos();
  if(photos.length) toast("Las fotografías de tus platillos se guardaron en este dispositivo.");
  e.target.value = "";
});

(async () => {
  if(!("indexedDB" in window)) {
    $("#book-list").innerHTML = '<p class="empty-books">Este navegador no permite guardar archivos localmente.</p>';
    return;
  }
  try { db = await openDB(); await refreshBooks(); }
  catch { $("#book-list").innerHTML = '<p class="empty-books">No se pudo abrir el almacenamiento local de la biblioteca.</p>'; }
})();
\n
// Reproductor musical: requiere una pulsación del usuario para comenzar.
const audio = $("#universe-audio");
const playButton = $("#music-play");
const progress = $("#music-progress");
const currentTimeLabel = $("#music-current");
const durationLabel = $("#music-duration");
const muteButton = $("#music-mute");

function formatTime(seconds){
  if(!Number.isFinite(seconds)) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60).toString().padStart(2,"0");
  return `${mins}:${secs}`;
}
playButton.addEventListener("click", async () => {
  if(audio.paused){
    try { await audio.play(); }
    catch { toast("Coloca musica.mp3 junto a index.html para escuchar la melodía."); }
  } else audio.pause();
});
audio.addEventListener("play", () => {
  playButton.textContent = "Ⅱ";
  playButton.setAttribute("aria-label","Pausar música");
  playButton.title = "Pausar";
});
audio.addEventListener("pause", () => {
  playButton.textContent = "▶";
  playButton.setAttribute("aria-label","Reproducir música");
  playButton.title = "Reproducir";
});
audio.addEventListener("loadedmetadata", () => {
  durationLabel.textContent = formatTime(audio.duration);
});
audio.addEventListener("timeupdate", () => {
  currentTimeLabel.textContent = formatTime(audio.currentTime);
  if(Number.isFinite(audio.duration) && audio.duration > 0){
    progress.value = (audio.currentTime / audio.duration) * 100;
  }
});
progress.addEventListener("input", () => {
  if(Number.isFinite(audio.duration) && audio.duration > 0){
    audio.currentTime = (Number(progress.value) / 100) * audio.duration;
  }
});
muteButton.addEventListener("click", () => {
  audio.muted = !audio.muted;
  muteButton.textContent = audio.muted ? "×" : "♫";
  muteButton.setAttribute("aria-label", audio.muted ? "Activar sonido" : "Silenciar");
});
audio.addEventListener("ended", () => { progress.value = 0; });
