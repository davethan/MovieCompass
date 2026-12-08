<template>
  <div>
    <div class="cinemaMap card border-0 overflow-hidden">
      <div ref="mapElement" class="cinemaMap__map" />
      <div v-if="!moviesStore.loadingCinemas && !mappedCinemas.length" class="cinemaMap__empty">
        <span class="badge text-bg-dark fs-6 fw-normal">Δεν βρέθηκαν σινεμά για τον χάρτη.</span>
      </div>
    </div>
    <!-- The clicked cinema's movies, under the map. Kept in ?cinema= so coming back from a movie restores it. -->
    <div v-if="selectedId" ref="cinemaElement" class="mt-3">
      <cinema :id="selectedId" @loaded="onCinemaLoaded" />
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useMoviesStore } from '@/stores/movies';
import Cinema from '@/components/Cinema.vue';

const route = useRoute();
const router = useRouter();
const moviesStore = useMoviesStore();

const ATHENS = [37.9838, 23.7275];

const mapElement = ref(null);
const cinemaElement = ref(null);

const selectedId = computed(() => (route.query.cinema ? String(route.query.cinema) : null));

const GAP = 16;

// Scrolls so the first row of the cinema's movies is fully visible, keeping the cinema's name
// in view too when there's room. The visible area is between the sticky header and the phone footer.
const scrollToCinema = () => {
  const section = cinemaElement.value;
  if (!section) return;
  const pageTop = (element) => element.getBoundingClientRect().top + window.scrollY;
  const headerHeight = document.querySelector('.navbar.sticky-top')?.offsetHeight ?? 0;
  const footerHeight = document.querySelector('.theFooter')?.offsetHeight ?? 0;
  const visibleHeight = window.innerHeight - headerHeight - footerHeight;

  let top = pageTop(section) - headerHeight - GAP;
  const cards = [...section.querySelectorAll('.cinema-item')];
  if (cards.length) {
    // On wide screens the cards wrap into rows; the first row is the cards level with the first one.
    const firstRowTop = pageTop(cards[0]);
    const firstRow = cards.filter(card => Math.abs(pageTop(card) - firstRowTop) < 2);
    const firstRowBottom = Math.max(...firstRow.map(card => pageTop(card) + card.offsetHeight));
    // Far enough down to show the whole row, but never past its top.
    top = Math.max(top, firstRowBottom + GAP - headerHeight - visibleHeight);
    top = Math.min(top, firstRowTop - headerHeight - GAP);
  }
  window.scrollTo({ top, behavior: 'smooth' });
};

// A new cinema is scrolled to once its movies are drawn; the same one again right away.
let scrollWhenLoaded = false;

const selectCinema = async (id) => {
  if (String(id) === selectedId.value) {
    scrollToCinema();
    return;
  }
  scrollWhenLoaded = true;
  await router.replace({ query: { ...route.query, cinema: id } });
};

// The posters set the cards' height, so wait for them (at most a second) before measuring.
const postersLoaded = () => {
  const images = [...(cinemaElement.value?.querySelectorAll('.cinema-item img') ?? [])].filter(img => !img.complete);
  const loaded = Promise.all(images.map(img => new Promise(resolve => {
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
  })));
  return Promise.race([loaded, new Promise(resolve => setTimeout(resolve, 1000))]);
};

const onCinemaLoaded = async () => {
  if (!scrollWhenLoaded) return;
  scrollWhenLoaded = false;
  await postersLoaded();
  scrollToCinema();
};
let map = null;
let markers = null;

// GET /cinemas (loaded by App.vue into the store). Cinemas without coordinates are left out.
const mappedCinemas = computed(() => moviesStore.CINEMAS.filter(cinema => cinema.lat != null && cinema.lon != null));

// A pin drawn with a Bootstrap icon, so it follows the theme colors and needs no marker images.
const pinIcon = L.divIcon({
  className: 'cinemaMap__pin',
  html: '<i class="bi bi-geo-alt-fill"></i>',
  iconSize: [32, 32],
  iconAnchor: [16, 30],
  tooltipAnchor: [0, -28],
});

const drawMarkers = () => {
  if (!map) return;
  markers.clearLayers();
  for (const cinema of mappedCinemas.value) {
    L.marker([cinema.lat, cinema.lon], { icon: pinIcon, title: cinema.name })
      .bindTooltip(cinema.name, { direction: 'top' })
      .on('click', () => selectCinema(cinema.id))
      .addTo(markers);
  }
  if (mappedCinemas.value.length) map.fitBounds(markers.getBounds(), { padding: [30, 30], maxZoom: 15 });
};

onMounted(() => {
  map = L.map(mapElement.value).setView(ATHENS, 11);
  // The dark theme darkens these same tiles with a CSS filter (see the styles below).
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  markers = L.featureGroup().addTo(map);
  drawMarkers();
});

// On a direct open the cinemas may arrive after the map is drawn.
watch(mappedCinemas, drawMarkers);

onUnmounted(() => {
  map?.remove();
  map = null;
});
</script>

<style lang="scss" scoped>
// Fills the screen under the header (and above the phone footer).
.cinemaMap {
  position: relative;
  height: calc(100dvh - 7rem);
  min-height: 300px;
}

@media (max-width: 767.98px) {
  .cinemaMap {
    height: calc(100dvh - 7rem - 56px - env(safe-area-inset-bottom));
  }
}

.cinemaMap__map {
  height: 100%;
  width: 100%;
}

.cinemaMap__empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 1000;
}

// Dark theme: the OpenStreetMap tiles are inverted, with the hue turned back so water stays blue.
// Only the tile layer is filtered, so the pins keep their colors.
:global([data-bs-theme='dark'] .cinemaMap .leaflet-tile-pane) {
  filter: invert(1) hue-rotate(180deg) brightness(0.9) contrast(0.9) saturate(0.6);
}

// The space under loading tiles and the credits box match the dark tiles.
:global([data-bs-theme='dark'] .cinemaMap .leaflet-container) {
  background: #262626;
}

:global([data-bs-theme='dark'] .cinemaMap .leaflet-control-attribution) {
  background: rgba(0, 0, 0, 0.6);
  color: #bbb;
}

:global([data-bs-theme='dark'] .cinemaMap .leaflet-control-attribution a) {
  color: #ddd;
}

:deep(.cinemaMap__pin) {
  font-size: 32px;
  line-height: 32px;
  text-align: center;
  color: var(--bs-primary);
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5));
}
</style>
