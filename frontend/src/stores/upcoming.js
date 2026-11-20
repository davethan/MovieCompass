import { defineStore } from 'pinia'
import request from '@/http/request'
import { isBefore, parse, startOfToday } from 'date-fns'

// Whether a premiere (dd-MM-yyyy) is today or later. A missing date doesn't count.
const isUpcomingPremiere = (premiere) =>
  !!premiere && !isBefore(parse(premiere, 'dd-MM-yyyy', new Date()), startOfToday())

const state = () => ({
  UPCOMING_LINKS: [],
  UPCOMING: [],
  loadingUpcoming: false,
})

const actions = {
  async getUpcomingLinksAction() {
    try {
      const response = await request.get(`/filmyUpcomingLinksAndBriefFilms`)
      // Every film has a date (the backend leaves out the undated ones). A film whose date
      // has passed is already in cinemas (filmy.gr can keep it in the table for a few
      // days), so it's left out and its details aren't fetched. Only filmy.gr pages are
      // fetched; a film with just a trailer link stays a brief entry.
      const movies = response.data.briefMovies.filter((movie) => isUpcomingPremiere(movie.premiere))
      this.setUpcomingLinksAction(movies.flatMap((movie) => (movie.url ? [movie.url] : [])))
      for (let movie of movies) this.setUpcomingAction(movie)
      return true
    } catch {
      return false
    }
  },
  async getUpcomingFilmDetailsAction(payload) {
    try {
      const response = await request.post(`/filmyUpcomingFilmDetails`, { url: payload })
      // Fill the film's brief entry from the release table with the page's details. If
      // this request fails, the brief entry stays. The table's poster and trailer are kept,
      // and so is its date: for a re-release the page has the original premiere (e.g.
      // Star Wars, 1977), while the table has the Greek cinema release.
      const index = this.UPCOMING.findIndex((movie) => movie.url === payload)
      if (index === -1) return true
      const brief = this.UPCOMING[index]
      this.UPCOMING[index] = {
        ...brief,
        ...response.data,
        url: payload,
        premiere: brief.premiere,
      }
      return true
    } catch {
      return false
    }
  },
  //generic action to fill the upcoming state
  async getAllUpcomingFilmDetailsAction() {
    this.resetUpcomingStore()
    try {
      this.setLoadingUpcomingAction(true)
      await this.getUpcomingLinksAction()
      const requests = []
      this.UPCOMING_LINKS.forEach((link) => {
        requests.push(this.getUpcomingFilmDetailsAction(link))
      })
      await Promise.allSettled(requests)
      return true
    } catch {
      return false
    } finally {
      this.setLoadingUpcomingAction(false)
    }
  },
  setUpcomingAction(payload) {
    this.UPCOMING.push(payload)
  },
  setUpcomingLinksAction(payload) {
    this.UPCOMING_LINKS = [...payload] //.slice(0, 1);
  },
  setLoadingUpcomingAction(value) {
    this.loadingUpcoming = value
  },
  resetUpcomingStore() {
    this.$reset()
  },
}

const getters = {}

export const useUpcomingStore = defineStore('upcoming', {
  state,
  actions,
  getters,
})
