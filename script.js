const $=s=>document.querySelector(s);
const quoteList=[
"Qué bonito es coincidir con alguien que vuelve especial una conversación sencilla.",
"No quiero apresurar la historia; prefiero disfrutar cada capítulo contigo.",
"Hay personas que llegan como una pregunta y poco a poco se vuelven una respuesta bonita.",
"Si cada pensamiento tuviera una página, encontrarías tu nombre en más de una.",
"Tu manera de mirar el mundo me recuerda que todavía hay mucho por descubrir.",
"Entre tantas casualidades, qué bonito que nuestros caminos se hayan encontrado.",
"Algunas personas no necesitan hacer grandes cosas: su presencia ya cambia el día.",
"Me gusta la idea de conocerte sin prisa, como quien lee un libro que no quiere terminar."
];
let previous=-1;
function newQuote(){let n;do{n=Math.floor(Math.random()*quoteList.length)}while(n===previous);previous=n;const el=$("#quoteText");el.classList.remove("quote-in");void el.offsetWidth;el.textContent=quoteList[n];el.classList.add("quote-in")}
newQuote();$("#nextQuote").addEventListener("click",newQuote);

// Reveal sections when they enter the viewport.
const revealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("visible");revealObserver.unobserve(entry.target)}}),{threshold:.12});
document.querySelectorAll(".reveal").forEach(el=>revealObserver.observe(el));

// Gentle falling petals, with reduced-motion support.
if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
  const layer=$("#petals");
  setInterval(()=>{const p=document.createElement("span");p.className="petal";p.textContent=Math.random()>.5?"✿":"♡";p.style.left=Math.random()*100+"%";p.style.fontSize=10+Math.random()*13+"px";p.style.animationDuration=9+Math.random()*9+"s";layer.append(p);setTimeout(()=>p.remove(),19000)},1250);
}

// IndexedDB stores the actual selected book files between visits on this device/browser.
const DB_NAME="universo-mar-library",STORE="books";let db;
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:"id"});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function dbRequest(mode,action){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),req=action(tx.objectStore(STORE));req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
let books=[],filter="all",objectUrls=[];
const grid=$("#bookGrid");
function safeText(text){return String(text).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function render(){
 const q=$("#search").value.trim().toLowerCase();
 const list=books.filter(b=>(filter==="all"||(filter==="favorite"&&b.favorite)||b.type===filter)&&b.name.toLowerCase().includes(q));
 $("#totalBooks").textContent=books.length;$("#totalFavorites").textContent=books.filter(b=>b.favorite).length;grid.innerHTML="";
 if(!list.length){grid.innerHTML=`<div class="empty"><span>🌹</span>${books.length?"No hay libros que coincidan con tu búsqueda.":"Tu biblioteca espera su primer libro. Toca «Añadir libros» para comenzar."}</div>`;return}
 list.forEach((b,i)=>{
  const card=document.createElement("article");card.className="book-card";card.style.animationDelay=(i*.045)+"s";
  card.innerHTML=`<div class="book-cover">${b.type==="pdf"?"📕":"📗"}</div><h3>${safeText(b.name)}</h3><div class="book-meta">${b.type.toUpperCase()}</div><div class="book-actions"><button data-open="${b.id}">Abrir libro</button><button data-fav="${b.id}">${b.favorite?"♥ Favorito":"♡ Favorito"}</button><button data-delete="${b.id}">Quitar</button></div>`;
  grid.append(card);
 });
}
async function refreshBooks(){books=await dbRequest("readonly",s=>s.getAll());render()}
$("#bookFiles").addEventListener("change",async e=>{
 for(const file of [...e.target.files]){
  const type=file.name.toLowerCase().endsWith(".pdf")?"pdf":file.name.toLowerCase().endsWith(".epub")?"epub":null;if(!type)continue;
  await dbRequest("readwrite",s=>s.put({id:crypto.randomUUID(),name:file.name.replace(/\.(pdf|epub)$/i,""),type,blob:file,favorite:false}));
 }
 await refreshBooks();e.target.value="";
});
$("#search").addEventListener("input",render);
document.querySelectorAll(".filter").forEach(btn=>btn.addEventListener("click",()=>{filter=btn.dataset.filter;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===btn));render()}));
grid.addEventListener("click",async e=>{
 const open=e.target.closest("[data-open]"),fav=e.target.closest("[data-fav]"),del=e.target.closest("[data-delete]");
 if(fav){const b=books.find(x=>x.id===fav.dataset.fav);b.favorite=!b.favorite;await dbRequest("readwrite",s=>s.put(b));await refreshBooks()}
 if(del){await dbRequest("readwrite",s=>s.delete(del.dataset.delete));await refreshBooks()}
 if(open){const b=books.find(x=>x.id===open.dataset.open);if(b)openBook(b)}
});
let currentEpub=null,epubBook=null;
function openBook(b){
 $("#reader").hidden=false;$("#readerTitle").textContent=b.name;
 $("#pdfFrame").hidden=true;$("#epubViewer").hidden=true;$("#epubControls").hidden=true;
 if(b.type==="pdf"){const url=URL.createObjectURL(b.blob);objectUrls.push(url);$("#pdfFrame").src=url;$("#pdfFrame").hidden=false}
 else if(window.ePub){$("#epubViewer").hidden=false;$("#epubControls").hidden=false;$("#epubViewer").innerHTML="";epubBook=ePub(b.blob);currentEpub=epubBook.renderTo("epubViewer",{width:"100%",height:"100%",flow:"paginated"});currentEpub.display()}
 else alert("No se pudo cargar el lector EPUB. Comprueba tu conexión a internet e inténtalo de nuevo.");
}
function closeReader(){if(currentEpub){currentEpub.destroy();currentEpub=null}$("#reader").hidden=true;$("#pdfFrame").src="";objectUrls.forEach(URL.revokeObjectURL);objectUrls=[]}
$("#closeReader").addEventListener("click",closeReader);$("#prevPage").addEventListener("click",()=>currentEpub?.prev());$("#nextPage").addEventListener("click",()=>currentEpub?.next());

// Letter modal.
const modal=$("#letterModal");$("#openLetter").addEventListener("click",()=>{modal.hidden=false;$("#closeLetter").focus()});
function closeModal(){modal.hidden=true;$("#openLetter").focus()}
$("#closeLetter").addEventListener("click",closeModal);modal.addEventListener("click",e=>{if(e.target.dataset.close)closeModal()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!modal.hidden)closeModal();if(!$("#reader").hidden)closeReader()}});

// Real user-selected music. Browser autoplay restrictions are respected.
const panel=$("#musicPanel"),audio=$("#audioPlayer"),soundButton=$("#soundButton");
soundButton.addEventListener("click",()=>{panel.hidden=!panel.hidden});
$("#audioFile").addEventListener("change",e=>{const file=e.target.files[0];if(!file)return;audio.src=URL.createObjectURL(file);audio.play().catch(()=>{});$("#soundText").textContent=file.name.length>15?file.name.slice(0,14)+"…":file.name});

// Initialize storage.
(async()=>{try{db=await openDB();await refreshBooks()}catch(err){grid.innerHTML='<div class="empty">Este navegador no permite guardar libros localmente. Prueba con otro navegador o activa el almacenamiento del sitio.</div>'}})();
