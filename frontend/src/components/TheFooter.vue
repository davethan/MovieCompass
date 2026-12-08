<template>
  <nav :class="['theFooter navbar-dark bg-dark d-flex d-md-none', { 'theFooter--hidden': !isShown }]">
    <button v-for="page in pages" :key="page.name" type="button" :disabled="page.disabled"
      :class="['theFooter__item btn border-0', route.name === page.name ? 'theFooter__item--active' : 'text-white-50']"
      @click="router.push({ name: page.name })">
      <i :class="['bi fs-5', page.icon, { 'text-gradient': route.name === page.name }]" />
      <small :class="{ 'text-gradient': route.name === page.name }">{{ page.title }}</small>
    </button>
  </nav>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSpecialsStore } from '@/stores/specials';
import { useUpcomingStore } from '@/stores/upcoming';

const router = useRouter();
const route = useRoute();
const specialsStore = useSpecialsStore();
const upcomingStore = useUpcomingStore();

const pages = computed(() => [
  { name: 'Home', title: 'Home', icon: 'bi-house-door-fill', disabled: false },
  {
    name: 'Upcoming', title: 'Προσεχώς', icon: 'bi-fast-forward-fill',
    disabled: upcomingStore.loadingUpcoming && !upcomingStore.UPCOMING.length,
  },
  { name: 'Map', title: 'Χάρτης', icon: 'bi-map-fill', disabled: false },
  { name: 'Specials', title: 'Specials', icon: 'bi-gift-fill', disabled: specialsStore.loadingSpecials },
]);

// Hides while scrolling down, shows again on scrolling up (same feel as the scroll-to-top button).
const isShown = ref(true);
let lastScrollTop = 0;

const handleScroll = () => {
  const scrollTop = Math.max(window.scrollY || document.documentElement.scrollTop, 0);
  if (scrollTop < 50 || lastScrollTop - scrollTop >= 5) isShown.value = true;
  else if (scrollTop > lastScrollTop) isShown.value = false;
  lastScrollTop = scrollTop;
};

watch(() => route.name, () => { isShown.value = true; });

onMounted(() => window.addEventListener('scroll', handleScroll, { passive: true }));
onUnmounted(() => window.removeEventListener('scroll', handleScroll));
</script>
