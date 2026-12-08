import { load } from 'cheerio';
import {
    splitByHours,
    convertGreekDate,
    parseDuration,
    parseSchedule,
    getAthinoramaMovieId,
    isFilmyUrl,
    isYoutubeUrl,
} from '../tools.js';
import { knownCoordinates } from './cinemaCoordinates.js';
import type { Cinema, Movie, AthinoramaUrl, SpecialFilm, UpcomingMovie, UpcomingMovieDetails } from '../types.js';

const parseAthinoramaMovies = (html_data: string) => {
    const $ = load(html_data);
    const container = $('div.tabs-panel').eq(1).find('ul.panel-guide-list');
    const athinoramaMovieURLs = [] as AthinoramaUrl[];

    container.find('li').each((_:any, li) => {
        const link = $(li).find('a');
        const url = link.attr('href');
        if (!url) return;
        athinoramaMovieURLs.push({ url, id: getAthinoramaMovieId(url) });
    });

    return athinoramaMovieURLs;
};

// Athinorama writes coordinates with a decimal comma, e.g. data-lat="37,985052".
const parseCoordinate = (value: string | undefined): number | undefined => {
    const number = Number(value?.trim().replace(',', '.'));
    return value && Number.isFinite(number) && number !== 0 ? number : undefined;
};

const extractAthinoramaMovieDetails = (html_data: string, id: string, athinoramaLink: string): Movie => {
    const $ = load(html_data);

    const header = $('div.review-title');

    const greekTitle = $(header).children().first().text().trim() || '';
    const originalTitle = $(header).find('span.original-title').text().trim() || '';
    const year = $(header).find('span.year').text().trim() || '';
    const duration = $(header).find('span.duration').text().trim().match(/\d+/g)?.join('') || '';

    const reviewTags = $(header).find('ul.review-tags').find('a');
    const tags: string[] = [];
    reviewTags.each((i: number, tag) => {
        tags.push($(tag).text().trim());
    })

    const imageUrl = $('div.review-cover img').attr('src')?.replace(/&amp;/g, '&') || '';
    const trailer = $('div.review-content').find('iframe').attr('src');

    const summary = $(header).find('div.summary').children().text().trim() || '';
    let imdbLink = $('div.review-links').find('a.imdb').attr('href') || '';
    imdbLink = imdbLink.replace(/ /g, '');

    const directors = $(header).find('div.cast-crew').children().first().find('a');
    const drcts: string[] = [];
    directors.each((i: number, dir) => {
        const director = $(dir).text().trim();
        drcts.push(director);
    });

    const stars = $(header).find('div.cast-crew').children().eq(1).find('a');
    const actors: string[] = [];
    stars.each((i:number , star) => {
        const actor = $(star).text().trim();
        actors.push(actor);
    });

    const locationsAndCinemas = $('div.guide-list.locations-list').children().find('div.piatsa-block').children();
    const theaters: Cinema[] = [];
    let location = '';
    locationsAndCinemas.each((index: number, locationOrCinema) => {
        const isLocation = $(locationOrCinema).hasClass('sticky-breaker-title');
        if (isLocation) location = $(locationOrCinema).children().text().trim();
        else {
            const cinemaTitle = $(locationOrCinema).find('h2.item-title').children('a').text().trim();
            const cinemaAddress = $(locationOrCinema).find('div.title-infos address').first().text().trim() || '';
            // Coordinates set by hand in cinemaCoordinates.ts win over Athinorama's.
            const known = knownCoordinates(cinemaTitle, location);
            let lat = known?.lat ?? parseCoordinate($(locationOrCinema).attr('data-lat'));
            let lon = known?.lon ?? parseCoordinate($(locationOrCinema).attr('data-lon'));
            // Athinorama sometimes swaps them. In Attica the latitude (~38) is always above the longitude (~23.7).
            if (lat !== undefined && lon !== undefined && lat < lon) [lat, lon] = [lon, lat];
            const isOutdoor = $(locationOrCinema).children().first().children().first().find('div.tags').text().includes('Θερινός') || false;
            const scheduleLines: string[] = [];
            const timeTables = $(locationOrCinema).children('div.grid.schedule-grid');
            timeTables.each((i: number, timeTable) => {
                const times = $(timeTable).find('span.time').text().trim();
                scheduleLines.push(...splitByHours(times));
            });
            //adds ':' after the days if not there.
            const withColons = scheduleLines.map(str => str.includes(':') ? str : str.replace(/(\.\s*)(\d)/, '.: $2'));
            theaters.push({
                cinema: cinemaTitle,
                cinemaLocation: location,
                cinemaAddress,
                isOutdoor,
                cinemaSchedule: parseSchedule(withColons),
                ...(lat !== undefined && lon !== undefined ? { lat, lon } : {}),
            });
        }
    });

    return {
        id,
        greekTitle,
        originalTitle,
        year,
        duration,
        tags,
        summary,
        directors: drcts,
        actors,
        imdbLink,
        athinoramaLink,
        imageUrl,
        trailer,
        cinemas: theaters,
    };
};

const parseAthinoramaSpecials = (html_data: string) => {
    const $ = load(html_data);

    const container = $('div.guide-list.movies-list');
    const items = [] as SpecialFilm[];

    container.children('div.item').each((_: any, item) => {
        try {
            const title = $(item).find('h2.item-title').text().trim();
            let cinema = $(item).find('div.item-description').find('h4').text().trim();
            if (!cinema) {
                cinema = $(item).find('div.title-infos').children('p').first().text().trim();
                cinema = cinema.startsWith(',') ? '' : cinema.split(',')[0].trim();
            }

            if (!title && !cinema) return false;
            items.push({title, cinema})
        } catch {
            console.log('parseAthinoramaSpecials: failed at an item');
        }
    })

    return items
}

// Cinema name -> more.com tickets link, from Athinorama's "propoliseis" page
const parseMoreTicketLinks = (html_data: string) => {
    const $ = load(html_data);
    const links: Record<string, string> = {};

    $('div.guide-list.locations-list div.item.card-item').each((_: any, item) => {
        const cinema = $(item).find('h2.item-title a').first().text().trim();
        const url = $(item).find('a[href*="more.com"]').first().attr('href')?.trim();
        if (cinema && url) links[cinema] = url;
    });

    return links;
}

// Chains sell tickets on their own site, so all their cinemas share one link.
const chainTicketLinks = [
    { name: 'village', url: 'https://www.villagecinemas.gr/el/booking/epilogi-tainias' },
    { name: 'cinemax', url: 'https://www.cinemaxshop.gr/ibooking93/shows.xhtml' },
];

const getChainTicketLink = (cinema: string) => chainTicketLinks.find(chain => cinema.toLowerCase().includes(chain.name))?.url;

// Gives every cinema its tickets link: the more.com one first, otherwise its chain's.
const addTicketLinks = (movies: Movie[], moreTicketLinks: Record<string, string>) => {
    movies.forEach(movie => movie.cinemas.forEach(cinema => {
        cinema.ticketsUrl = moreTicketLinks[cinema.cinema] || getChainTicketLink(cinema.cinema);
    }));
}

// The filmy.gr release table is grouped by date: a header row holds only the date
// in its first cell (e.g. "19 ΝΟΕΜΒΡΙΟΥ 2026", or "ΧΩΡΙΣ ΗΜΕΡΟΜΗΝΙΑ" for no date),
// and the film rows under it have: poster | "Greek | Original" title | directors | year.
// The title cell links either to the film page (the link wraps the title) or to a
// YouTube trailer (a separate "Trailer |►" link after the title).
// Films without a date are left out.
const parseUpcomingMovies = (html_data: string) => {
    const $ = load(html_data);
    try {
        const table = $('div.supsystic-tables-wrap');
        const tableRows = table.find('tbody').find('tr');
        const summaryMovies = [] as UpcomingMovie[];
        let premiere = '';
        tableRows.each((i: number, row) => {
            const cells = $(row).children('td');
            const titleCell = cells.eq(1);
            if (!titleCell.text().trim()) {
                const header = cells.eq(0).text().trim();
                if (header) premiere = convertGreekDate(header);
                return;
            }
            if (!premiere) return;

            const links = titleCell.find('a').map((j, a) => $(a).attr('href')?.trim()).get();
            const url = links.find(isFilmyUrl) ?? null;
            const trailerUrl = links.find(isYoutubeUrl) ?? null;
            const posterUrl = cells.eq(0).find('img').attr('src')?.trim() || null;

            // Drop the trailer link's text ("Trailer |►") so it doesn't end up in the title.
            const titleElement = titleCell.clone();
            titleElement.find('a').filter((j, a) => isYoutubeUrl($(a).attr('href')?.trim())).remove();
            let title: string = titleElement.text()
                .replace('*', '')
                .replace('(κ.σ.)', '')
                .replace('|►', '')
                .trim();
            let titleParts = title.split('|').map(part => part.trim());
            let greekTitle = titleParts[0];
            let originalTitle = titleParts.length > 1 ? titleParts[1] : '';

            if (!greekTitle || greekTitle === '-') {
                greekTitle = originalTitle;
                originalTitle = '';
            }
            if (greekTitle === originalTitle) originalTitle = '';
            const directors = cells.eq(2).text().trim();
            summaryMovies.push({
                greekTitle,
                originalTitle,
                directors,
                premiere,
                url,
                trailerUrl,
                posterUrl,
                isBrief: true
            });
        });
        return summaryMovies;
    } catch {
        console.log('Error @parseUpcomingMovies')
        return [];
    }
}

const parseUpcomingFilmDetails = (html_data: string): UpcomingMovieDetails => {
    const $ = load(html_data);
    try {
        const container = $('div.page-content')
        let greekTitle = container.find('li:contains("Ελληνικός Τίτλος")').text().replace('Ελληνικός Τίτλος:', '').trim();
        let originalTitle = container.find('li:contains("Αυθεντικός Τίτλος")').text().replace('Αυθεντικός Τίτλος:', '').trim();
        if (!greekTitle) {
            greekTitle = originalTitle;
            originalTitle = '';
        }
        const year = container.find('li:contains("Χρονιά")').text().replace('Χρονιά:', '').trim();
        const duration = container.find('span.duration').first().text().trim();

        const reviewTags = container.find('li:contains("Είδος")').find('a');
        const tags: string[] = [];
        reviewTags.each((i, tag) => {
            if (tags.length < 4) tags.push($(tag).text().trim());
        })

        // The plot is in the first <em>, next to an image whose <noscript> copy would
        // otherwise come out as escaped <img> HTML in the text.
        const summaryElement = container.find('div.entry-content.e-content').find('div.vc_tta-panels-container').find('em').first().clone();
        summaryElement.find('noscript, img').remove();
        const summary = summaryElement.text().trim();
        const directors = container.find('p:contains("Σκηνοθεσία")').next().text().trim();
        const premiere = container.find('li:contains("Πρεμιέρα")').text().replace('Πρεμιέρα:', '').trim();
        
        return {
            greekTitle,
            originalTitle,
            year,
            duration: parseDuration(duration),
            tags,
            summary,
            directors,
            premiere: convertGreekDate(premiere),
            isBrief: false,
        }
    } catch {
        console.log('Error @parseUpcomingFilmDetails')
        throw('Error @parseUpcomingFilmDetails') ;
    }
}

export {
    parseAthinoramaMovies,
    extractAthinoramaMovieDetails,
    parseAthinoramaSpecials,
    parseMoreTicketLinks,
    addTicketLinks,
    parseUpcomingMovies,
    parseUpcomingFilmDetails,
};