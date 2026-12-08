import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

const routeGuard = (to, from) => {
  const { isProtected = false } = to.meta
  const isAccessible = !!from.name
  const defaultRoute = '/'
  if (isProtected && !isAccessible) return { path: defaultRoute }
  return true
}

const guard = (to, from) => {
  const route = routeGuard(to, from)
  return route
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'Home',
      component: HomeView,
      meta: {
        isProtected: false,
      },
    },
    {
      path: '/film/:filmId',
      name: 'IndividualMovie',
      component: () => import('@/components/IndividualMovie.vue'),
      props: true,
      meta: {
        isProtected: false,
      },
    },
    {
      // Loads its own data from /cinemas/:id, so it can be opened directly.
      // Ids change after a backend restart, so an old shared link may open another cinema.
      path: '/cinema/:id',
      name: 'Cinema',
      component: () => import('@/components/Cinema.vue'),
      props: true,
      meta: {
        isProtected: false,
      },
    },
    {
      path: '/specials',
      name: 'Specials',
      component: () => import('@/components/Specials.vue'),
      meta: {
        isProtected: true,
      },
    },
    {
      path: '/upcoming',
      name: 'Upcoming',
      component: () => import('@/components/Upcoming.vue'),
      meta: {
        isProtected: true,
      },
    },
    {
      // Uses the cinemas App.vue loads on start, so it can be opened directly.
      path: '/map',
      name: 'Map',
      component: () => import('@/components/CinemaMap.vue'),
      meta: {
        isProtected: false,
      },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
  scrollBehavior(to, from, savedPosition) {
    // Picking a pin on the map only changes ?cinema=; CinemaMap.vue scrolls to it itself.
    if (to.name === 'Map' && from.name === 'Map') {
      return false
    } else if (to.name === 'IndividualMovie') {
      setTimeout(() => {
        window.scrollTo({
          top: 0,
          left: 0,
          behavior: 'smooth',
        })
      }, 0)
      return false
    } else if (savedPosition) {
      return savedPosition
    } else {
      return {
        left: 0,
        top: 0,
        behavior: 'smooth',
      }
    }
  },
})

router.beforeEach(guard)

export default router
