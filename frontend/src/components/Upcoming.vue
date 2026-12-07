<template>
  <div class="row g-3">
    <div class="col-lg-12">
      <div class="card film-item-no-hover">
        <div class="card-body">
          <h4 v-if="upcomingStore.loadingUpcoming"
            class="d-flex column-gap-2 justify-content-center flex-wrap text-center text-secondary m-0">
            <div> Προσεχώς </div>
            <div class="upcoming-no-placeholder placeholder-glow">
              <span class="placeholder rounded-3 col-12"></span>
            </div>
            <div> ταινίες στις αίθουσες! </div>
          </h4>
          <h4 v-else class="text-center text-secondary m-0"> Προσεχώς {{ upcomingStore.UPCOMING.length }} ταινίες στις
            αίθουσες!</h4>
        </div>
      </div>
    </div>

    <template v-if="upcomingStore.loadingUpcoming && !upcomingStore.UPCOMING.length">
      <div class="col-sm-6 col-md-6 col-lg-3 placeholder-upcomingMovie" v-for="i in 4" :key="i">
        <div class="placeholder-glow h-100 w-100">
          <span class="placeholder h-100 rounded-2 col-12"></span>
        </div>
      </div>
    </template>

    <!-- One section per premiere date (filmy.gr releases are on Thursdays, so one per cinema week) -->
    <div class="col-12" v-for="group in upcomingGroups" :key="group.premiere">
      <div class="upcoming-group-header card film-item-no-hover h-auto mb-3">
        <div class="card-body d-flex flex-wrap align-items-baseline column-gap-3 row-gap-1">
          <h3 class="text-primary m-0">{{ group.title }}</h3>
          <span class="text-secondary">{{ group.relative }}</span>
          <div class="tag-outlined ms-auto">
            {{ group.movies.length }} {{ group.movies.length > 1 ? 'ταινίες' : 'ταινία' }}
          </div>
        </div>
      </div>
      <div class="row g-3">
        <div class="col-sm-6 col-md-6 col-lg-3" v-for="upcomingMovie in group.movies"
          :key="upcomingMovie.url || upcomingMovie.greekTitle">
          <div class="card film-item-no-hover">
            <div class="card-header">
              <div class="d-flex gap-3">
                <img v-if="upcomingMovie.posterUrl" :src="upcomingMovie.posterUrl" alt="" loading="lazy"
                  referrerpolicy="no-referrer" class="upcoming-poster rounded-2" />
                <div class="flex-grow-1 min-w-0">
                  <h2 class="text-primary m-0">{{ upcomingMovie.greekTitle }}</h2>
                  <div class="row g-2">
                    <div class="col-12">{{ upcomingMovie.originalTitle }}</div>
                    <div v-if="!upcomingMovie.isBrief"
                      class="col-12 d-flex justify-content-start flex-wrap gap-1 align-items-center">
                      <div v-if="upcomingMovie.duration" class="tag-outlined">
                        {{ formatDuration(upcomingMovie.duration) }}
                      </div>
                      <div v-if="upcomingMovie.year" class="tag-outlined">{{ upcomingMovie.year }}</div>
                    </div>
                  </div>
                </div>
              </div>
              <div v-if="upcomingMovie.tags?.length"
                class="d-flex justify-content-start flex-wrap gap-1 align-items-center mt-2">
                <div v-for="(tag, i) in upcomingMovie.tags" :key="i" class="tag-square">{{ tag }}</div>
              </div>
            </div>
            <div class="card-body">
              <div v-if="upcomingMovie.directors">
                <b>Σκηνοθεσία: </b> {{ upcomingMovie.directors }}
              </div>
              <div v-if="upcomingMovie.summary" class="mt-4">
                {{ upcomingMovie.summary }}
              </div>
              <div v-if="youtubeEmbedUrl(upcomingMovie.trailerUrl)" class="ratio ratio-16x9 mt-4">
                <iframe :src="youtubeEmbedUrl(upcomingMovie.trailerUrl)" :title="`Trailer: ${upcomingMovie.greekTitle}`"
                  loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <template v-if="!upcomingStore.loadingUpcoming && !upcomingStore.UPCOMING.length">
      <div class="col-sm-6 col-md-6 col-lg-3">
        <div class="card film-item-no-hover">
          <div class="card-header">
            <h2 class="text-primary m-0">Δεν βρέθηκαν ταινίες</h2>
          </div>
          <div class="card-body">
            Δοκιμάστε να ξαναφορτώσετε τη σελίδα!
          </div>
        </div>
      </div>
    </template>
  </div>
  <scroll-to-top-button />
</template>

<script setup>
import { onMounted, computed } from 'vue';
import { differenceInCalendarDays, format, isThisYear, parse, startOfToday } from 'date-fns';
import { el } from 'date-fns/locale';
import { useUpcomingStore } from '@/stores/upcoming';
import { formatDuration, sortByDate } from '@/tools/tools';

const upcomingStore = useUpcomingStore();

// A YouTube watch link ("youtube.com/watch?v=ID" or "youtu.be/ID") as an embed url that
// plays in an iframe ("youtube.com/embed/ID"), or null if it has no video id.
const youtubeEmbedUrl = (trailerUrl) => {
  if (!trailerUrl) return null;
  try {
    const url = new URL(trailerUrl);
    const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v');
    return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
  } catch {
    return null;
  }
};

// "σήμερα", "αύριο", "σε 6 ημέρες", "σε 3 εβδομάδες", "σε 4 μήνες"
const relativeDays = (date) => {
  const days = differenceInCalendarDays(date, startOfToday());
  if (days <= 0) return 'σήμερα';
  if (days === 1) return 'αύριο';
  if (days < 14) return `σε ${days} ημέρες`;
  if (days < 60) return `σε ${Math.round(days / 7)} εβδομάδες`;
  return `σε ${Math.round(days / 30)} μήνες`;
};

// The films grouped by premiere date, earliest first, e.g. { title: "Πέμπτη 26 Νοεμβρίου", relative: "σε 6 ημέρες" }
const upcomingGroups = computed(() => {
  const groups = new Map();
  for (const movie of upcomingStore.UPCOMING) {
    if (!groups.has(movie.premiere)) groups.set(movie.premiere, []);
    groups.get(movie.premiere).push(movie);
  }
  return [...groups.entries()]
    .sort(([premiere1], [premiere2]) => sortByDate(premiere1, premiere2))
    .map(([premiere, movies]) => {
      const date = parse(premiere, 'dd-MM-yyyy', new Date());
      return {
        premiere,
        title: format(date, isThisYear(date) ? 'EEEE d MMMM' : 'EEEE d MMMM yyyy', { locale: el }),
        relative: relativeDays(date),
        movies,
      };
    });
});

onMounted(() => {
  if (!upcomingStore.UPCOMING.length) upcomingStore.getAllUpcomingFilmDetailsAction();
})
</script>
