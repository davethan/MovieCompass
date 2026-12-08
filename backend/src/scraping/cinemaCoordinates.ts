import type { Movie } from '../types.js';

// Map coordinates for cinemas that Athinorama has none for (0,0) or wrong ones.
// They replace whatever Athinorama gives. Taken from OpenStreetMap (the cinema's building).
// Key: "<cinema name>|<location>", exactly as scraped from Athinorama.
// The scrape logs the cinemas still without coordinates: add them here.
const cinemaCoordinates: Record<string, { lat: number; lon: number }> = {
    // Athinorama gives 0,0
    'Σινέ Παράδεισος|ΠΕΙΡΑΙΑΣ & ΠΕΡΙΧΩΡΑ': { lat: 37.9798981, lon: 23.6505888 },
    // Athinorama gives two points on different movie pages, one about 1.4 km off
    'Νανά Cinemax|ΔΑΦΝΗ - ΑΓ. ΔΗΜΗΤΡΙΟΣ - ΗΛΙΟΥΠΟΛΗ - ΑΡΓΥΡΟΥΠΟΛΗ': { lat: 37.9543805, lon: 23.7368486 },
};

const knownCoordinates = (cinema: string, location: string) => cinemaCoordinates[`${cinema}|${location}`];

// Cinemas that no movie page gave coordinates for have no pin on the map.
// Add them to cinemaCoordinates above.
const logCinemasWithoutCoordinates = (movies: Movie[]): void => {
    const withCoordinates = new Set<string>();
    const all = new Set<string>();
    for (const movie of movies) {
        for (const cinema of movie.cinemas) {
            const key = `${cinema.cinema}|${cinema.cinemaLocation}`;
            all.add(key);
            if (cinema.lat !== undefined) withCoordinates.add(key);
        }
    }
    const missing = [...all].filter(key => !withCoordinates.has(key));
    if (missing.length > 0) console.log(`Cinemas without coordinates (no map pin): ${missing.join(', ')}`);
}

export { knownCoordinates, logCinemasWithoutCoordinates };
