// Service worker: corre no browser, à parte da página, e vê os pedidos que ela faz.
// Aqui serve só para mostrar a página offline quando não há internet.

// Ao mudar algum ficheiro da lista, aumentar o número (v2, v3...) para o browser os guardar outra vez
const CACHE = "vanguarda-v1";
const FICHEIROS = ["/offline.html", "/logo.svg"];

// 1. Instalação: guarda os ficheiros da página offline
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FICHEIROS)));
  self.skipWaiting(); // uma versão nova entra logo, sem esperar que se fechem as páginas
});

// 2. Ativação: apaga as caches das versões antigas
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((nomes) => Promise.all(nomes.filter((nome) => nome !== CACHE).map((nome) => caches.delete(nome)))),
  );
});

// 3. Pedidos: vai sempre à internet primeiro e só usa a cache se a internet falhar
self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Abrir uma página
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match("/offline.html")));
    return;
  }

  // O logótipo que aparece na página offline
  const url = new URL(request.url);
  if (url.origin === self.location.origin && FICHEIROS.includes(url.pathname)) {
    event.respondWith(fetch(request).catch(() => caches.match(url.pathname)));
  }

  // Os outros pedidos (API, imagens...) seguem normalmente e nunca ficam guardados
});