const CACHE = "strataforge-v10-lighting-sun";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/game.css",
  "./js/main.js",
  "./js/three.module.js",
  "./js/noise.js",
  "./js/generation.js",
  "./js/blocks.js",
  "./js/textures.js",
  "./js/world.js",
  "./js/player.js",
  "./js/input.js",
  "./js/inventory.js",
  "./js/entities.js",
  "./js/audio.js",
  "./js/save.js",
  "./icons/icon-512.png",
  "./assets/logo.png",
  "./assets/credits/STM19_LICENSE.txt",
  "./assets/credits/STM19_CREDIT.txt",
  "./assets/ui/strataforge_8x_badge.png",
  "./assets/ui/world_selection.png",
  "./assets/ui/widgets.png",
  "./assets/ui/toasts.png",
  "./assets/ui/stream_indicator.png",
  "./assets/ui/spectator_widgets.png",
  "./assets/ui/social_interactions.png",
  "./assets/ui/resource_packs.png",
  "./assets/ui/report_button.png",
  "./assets/ui/recipe_button.png",
  "./assets/ui/recipe_book.png",
  "./assets/ui/options_background.png",
  "./assets/ui/icons.png",
  "./assets/ui/demo_background.png",
  "./assets/ui/checkbox.png",
  "./assets/ui/chat_tags.png",
  "./assets/ui/book.png",
  "./assets/ui/bars.png",
  "./assets/ui/accessibility.png",
  "./assets/environment/sun.png",
  "./assets/environment/snow.png",
  "./assets/environment/rain.png",
  "./assets/environment/moon_phases.png",
  "./assets/environment/end_sky.png",
  "./assets/environment/clouds.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match("./index.html")))
  );
});
