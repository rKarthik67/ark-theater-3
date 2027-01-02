/* ARK Play: TMDB-powered discovery UI. Playback via ARK scraper sources/player embeds; "Where to watch" = TMDB/JustWatch providers. */
const DEFAULT_KEY = '5a917d25f7c40ac92b4317c99a46600d';
const API = 'https://api.themoviedb.org/3', IMG = 'https://image.tmdb.org/t/p';
const ARK_LANGUAGES = [
  ['', 'All Languages'], ['en', 'English'], ['ta', 'Tamil'], ['te', 'Telugu'], ['hi', 'Hindi'], ['ml', 'Malayalam'],
  ['kn', 'Kannada'], ['bn', 'Bengali'], ['mr', 'Marathi'], ['pa', 'Punjabi'], ['gu', 'Gujarati'], ['ur', 'Urdu'],
  ['ko', 'Korean'], ['ja', 'Japanese'], ['zh', 'Chinese'], ['ru', 'Russian'], ['tl', 'Tagalog'], ['vi', 'Vietnamese'],
  ['th', 'Thai'], ['id', 'Indonesian'], ['ms', 'Malay'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'],
  ['it', 'Italian'], ['pt', 'Portuguese'], ['nl', 'Dutch'], ['sv', 'Swedish'], ['no', 'Norwegian'], ['da', 'Danish'],
  ['fi', 'Finnish'], ['pl', 'Polish'], ['cs', 'Czech'], ['hu', 'Hungarian'], ['ro', 'Romanian'], ['uk', 'Ukrainian'],
  ['el', 'Greek'], ['tr', 'Turkish'], ['ar', 'Arabic'], ['he', 'Hebrew'], ['fa', 'Persian'],
];
const YEARS = Array.from({ length: new Date().getFullYear() - 1949 }, (_, i) => new Date().getFullYear() - i);
const RATINGS = [9, 8, 7, 6, 5];
const SORT_GROUPS = {
  movie: [['popular', 'Popular'], ['top_rated', 'Top Rated'], ['hidden_gems', 'Hidden Gems'], ['newest', 'Newest'], ['in_theaters', 'Now Playing'], ['upcoming', 'Upcoming']],
  tv: [['popular', 'Popular'], ['top_rated', 'Top rated'], ['hidden_gems', 'Hidden gems'], ['newest', 'Newest'], ['airing', 'On this week'], ['today', 'On today']],
};
const CERTS = { movie: ['G', 'PG', 'PG-13', 'R'], tv: ['TV-Y', 'TV-PG', 'TV-14', 'TV-MA'] };
const LENGTHS = [['short', 'Under 90m', { lte: 89 }], ['medium', '90m – 2h', { gte: 90, lte: 120 }], ['long', 'Over 2h', { gte: 121 }]];
const CURATED_PROVIDERS = [8, 337, 9, 15, 1899, 350, 531, 386];
const STUDIOS = [['2', 'Disney'], ['3', 'Pixar'], ['420', 'Marvel Studios'], ['174', 'Warner Bros.'], ['33', 'Universal'], ['4', 'Paramount'], ['5', 'Sony Pictures'], ['41077', 'A24'], ['25', '20th Century Studios'], ['521', 'DreamWorks'], ['1632', 'Lionsgate']];
const COUNTRIES = [['US', 'United States'], ['GB', 'United Kingdom'], ['IN', 'India'], ['FR', 'France'], ['JP', 'Japan'], ['KR', 'South Korea'], ['CA', 'Canada'], ['DE', 'Germany'], ['CN', 'China'], ['ES', 'Spain']];
function sortParams(t, key) {
  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const ago45 = new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10);
  const dateField = t === 'tv' ? 'first_air_date' : 'primary_release_date';
  if (key === 'top_rated') return { sort_by: 'vote_average.desc', 'vote_count.gte': 200 };
  if (key === 'hidden_gems') return { sort_by: 'vote_average.desc', 'vote_count.gte': 20, 'vote_count.lte': 300 };
  if (key === 'newest') return { sort_by: `${dateField}.desc`, [`${dateField}.lte`]: today };
  if (key === 'in_theaters' && t === 'movie') return { sort_by: 'popularity.desc', 'release_date.gte': ago45, 'release_date.lte': today };
  if (key === 'airing' && t === 'tv') return { sort_by: 'popularity.desc', 'air_date.gte': today, 'air_date.lte': new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) };
  if (key === 'today' && t === 'tv') return { sort_by: 'popularity.desc', 'air_date.gte': today, 'air_date.lte': today };
  if (key === 'upcoming') return { sort_by: `${dateField}.asc`, [`${dateField}.gte`]: soon };
  return { sort_by: 'popularity.desc' };
}
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const settings = () => ({
  key: (() => { try { return localStorage.getItem('ark_tmdb_key') || DEFAULT_KEY; } catch { return DEFAULT_KEY; } })(), // same raw key ARK Play uses
  region: store.get('ark_region', ((navigator.language || '').split('-')[1] || 'IN').toUpperCase()),
});
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const cache = new Map();

/* ---------- cinejoy-style preferences ---------- */
const PREF_DEFAULTS = { theme: 'default', customColor: '#95ff50', episodeView: 'carousel', detailView: 'page', imageLogos: true, spoilerFree: false, reduceMotion: false };
const prefs = () => ({ ...PREF_DEFAULTS, ...store.get('cj_prefs', {}) });
const setPref = (k, v) => { store.set('cj_prefs', { ...store.get('cj_prefs', {}), [k]: v }); applyPrefs(); };
/* palette values observed on cinejoy's theme picker (accentA / accentB); dark & amoled only change surfaces */
const THEMES = [
  { id: 'default', name: 'Default', a: '#95ff50', b: '#43861e' },
  { id: 'surface', name: 'Surface', a: '#95ff50', b: '#43861e', tint: true },
  { id: 'aero', name: 'Aero', a: '#2f95d0', b: '#8cc63f' },
  { id: 'blue', name: 'Blue', a: '#5d65ae', b: '#756790' },
  { id: 'teal', name: 'Teal', a: '#5dae8b', b: '#677c90' },
  { id: 'forest', name: 'Forest', a: '#4f7d4f', b: '#406d40' },
  { id: 'mocha', name: 'Mocha', a: '#987a4e', b: '#907d67' },
  { id: 'red', name: 'Red', a: '#ae5d65', b: '#9c605c' },
  { id: 'pink', name: 'Pink', a: '#ae5d9c', b: '#906788' },
  { id: 'dark', name: 'Dark', a: '#080808', b: '#0d0d0d', mono: '#080808' },
  { id: 'amoled', name: 'AMOLED', a: '#000000', b: '#141414', mono: '#000000' },
  { id: 'purple', name: 'Purple', a: '#8f5dae', b: '#6f4a8a' },
  { id: 'orange', name: 'Orange', a: '#e08a3d', b: '#b86a2a' },
  { id: 'cyan', name: 'Cyan', a: '#3dc9d9', b: '#2a8f9e' },
  { id: 'sunset', name: 'Sunset', a: '#ff8a65', b: '#d9534f' },
];
function applyPrefs() {
  const p = prefs(), h = document.documentElement;
  const t = p.theme === 'custom' ? { id: 'custom', a: p.customColor, b: `color-mix(in srgb, ${p.customColor} 70%, #000)` } : (THEMES.find(t => t.id === p.theme) || THEMES[0]);
  h.dataset.theme = t.mono ? 'mono' : t.id === 'default' ? 'default' : 'color';
  h.dataset.themeId = t.id;
  h.style.setProperty('--theme-a', t.a);
  h.style.setProperty('--theme-b', t.b);
  h.style.setProperty('--theme-bg', t.mono || (t.id === 'default' ? '#050505' : `color-mix(in srgb, ${t.a} ${t.tint ? 6 : 9}%, #050505)`));
  h.dataset.reduceMotion = p.reduceMotion ? 'on' : 'off';
  h.dataset.spoilerFree = p.spoilerFree ? 'on' : 'off';
}
applyPrefs();

async function api(path, params = {}) {
  const u = new URL(API + path);
  u.searchParams.set('api_key', settings().key);
  for (const [k, v] of Object.entries(params)) if (v != null && v !== '') u.searchParams.set(k, v);
  const key = u.toString();
  if (cache.has(key)) return cache.get(key);
  const p = fetch(u).then(r => { if (!r.ok) throw new Error(r.status === 401 ? 'Invalid TMDB key — update it in Settings.' : 'TMDB request failed.'); return r.json(); });
  cache.set(key, p); p.catch(() => cache.delete(key));
  return p;
}

/* ---------- helpers ---------- */
const kindOf = x => x.media_type === 'tv' || (x.name && !x.title) ? 'tv' : 'movie';
const titleOf = x => x.title || x.name || 'Untitled';
const yearOf = x => (x.release_date || x.first_air_date || '').slice(0, 4);
const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
const hrefOf = x => `#/${kindOf(x) === 'tv' ? 'series' : 'movie'}/${x.id}-${slug(titleOf(x))}${yearOf(x) ? '-' + yearOf(x) : ''}`;
const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>',
  star: '<svg viewBox="0 0 24 24" class="star"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
  tag: '<svg viewBox="0 0 24 24"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  pencil: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  sliders: '<svg viewBox="0 0 24 24"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/></svg>',
  trend: '<svg viewBox="0 0 24 24"><path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/></svg>',
  gem: '<svg viewBox="0 0 24 24"><path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M12 21 8 9l4-6 4 6z"/></svg>',
  film: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M17 4v16M2 9h5M2 15h5M17 9h5M17 15h5"/></svg>',
  radio: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
};
let GENRES = {};
async function loadGenres() {
  if (Object.keys(GENRES).length) return;
  const [m, t] = await Promise.all([api('/genre/movie/list'), api('/genre/tv/list')]);
  for (const g of [...m.genres, ...t.genres]) GENRES[g.id] = g.name;
}
const genreOf = x => x.genres?.[0]?.name || GENRES[x.genre_ids?.[0]] || '';

/* My List — backed by ARK's Watchlist + SharedWatchlist modules (same storage keys & sync server) */
const inList = x => Watchlist.has(kindOf(x), Number(x.id));
const toWlItem = x => ({
  mediaType: kindOf(x), id: Number(x.id), title: titleOf(x), posterPath: x.poster_path || null,
  voteAverage: x.vote_average ?? null, releaseDate: x.release_date || x.first_air_date || null,
  genreIds: x.genre_ids || (x.genres || []).map(g => g.id), originalLanguage: x.original_language ?? null,
});
const fromWlItem = i => ({
  id: i.id, media_type: i.mediaType, title: i.mediaType === 'movie' ? i.title : undefined, name: i.mediaType === 'tv' ? i.title : undefined,
  poster_path: i.posterPath, vote_average: i.voteAverage,
  release_date: i.mediaType === 'movie' ? i.releaseDate : undefined, first_air_date: i.mediaType === 'tv' ? i.releaseDate : undefined,
});
function toggleList(x) { Watchlist.toggle(toWlItem(x)); return inList(x); }
const isAnimeItem = i => (i.genreIds || []).includes(16) && i.originalLanguage === 'ja';
const WATCHLIST_TABS = [
  { key: 'movie', label: 'Movies', match: i => i.mediaType === 'movie' && !isAnimeItem(i) },
  { key: 'tv', label: 'TV Shows', match: i => i.mediaType === 'tv' && !isAnimeItem(i) },
  { key: 'animeMovie', label: 'Anime Movies', match: i => i.mediaType === 'movie' && isAnimeItem(i) },
  { key: 'animeTv', label: 'Anime Series', match: i => i.mediaType === 'tv' && isAnimeItem(i) },
];
/* Items pulled from the shared server lack genre/language; backfill so anime tabs classify correctly. */
let enrichInFlight = false;
async function enrichWatchlistMetadata() {
  if (enrichInFlight) return;
  const pending = Watchlist.all().filter(i => i.genreIds === undefined);
  if (!pending.length) return;
  enrichInFlight = true;
  let idx = 0, since = 0;
  const worker = async () => {
    while (idx < pending.length) {
      const item = pending[idx++];
      try {
        const d = await api(`/${item.mediaType}/${item.id}`);
        Watchlist.updateMeta(item.mediaType, item.id, { genreIds: (d.genres || []).map(g => g.id), originalLanguage: d.original_language }, { silent: true });
      } catch { Watchlist.updateMeta(item.mediaType, item.id, { genreIds: [], originalLanguage: null }, { silent: true }); }
      if (++since >= 20) { since = 0; document.dispatchEvent(new CustomEvent('ark:watchlist-changed')); }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  enrichInFlight = false;
  document.dispatchEvent(new CustomEvent('ark:watchlist-changed'));
}

/* ambient background */
let ambientFlip = false;
function setAmbient(path) {
  if (!path) return;
  const a = $('#ambient-a'), b = $('#ambient-b'), next = ambientFlip ? a : b, prev = ambientFlip ? b : a;
  ambientFlip = !ambientFlip;
  next.onload = () => { next.classList.add('on'); prev.classList.remove('on'); };
  next.src = `${IMG}/w300${path}`;
}

/* ---------- components ---------- */
function metaRow(x, extra = []) {
  const parts = [];
  if (x.vote_average) parts.push(`<span>${ICON.star}<b>${x.vote_average.toFixed(1)}</b></span>`);
  if (yearOf(x)) parts.push(`<span>${ICON.cal}${yearOf(x)}</span>`);
  if (genreOf(x)) parts.push(`<span>${ICON.tag}${esc(genreOf(x))}</span>`);
  parts.push(...extra);
  return `<div class="meta">${parts.join('<span class="dot">•</span>')}</div>`;
}
function card(x) {
  const img = x.poster_path ? `<img loading="lazy" src="${IMG}/w500${x.poster_path}" alt="${esc(titleOf(x))}">` : '';
  return `<a class="card" href="${hrefOf(x)}" aria-label="${esc(titleOf(x))}"><div class="poster">${img}<div class="veil"></div><div class="hover-info"><span class="play">${ICON.play}</span><b>${esc(titleOf(x))}</b><small>${[yearOf(x), x.vote_average ? '★ ' + x.vote_average.toFixed(1) : ''].filter(Boolean).join(' · ')}</small></div></div><span class="card-title">${esc(titleOf(x))}</span></a>`;
}
function row(title, inner, cls = '') {
  return `<section class="row"><h2>${esc(title)}</h2><button class="arrow l" aria-label="Scroll left">${ICON.left}</button><button class="arrow r" aria-label="Scroll right">${ICON.right}</button><div class="track scrollbar-hide ${cls}">${inner}</div></section>`;
}
const posterRow = (title, items) => items?.length ? row(title, items.filter(i => i.poster_path).map(card).join('')) : '';
const top10Row = (title, items) => row(title, items.slice(0, 10).map((x, i) => `<div class="rank"><span class="num" aria-hidden="true">${i + 1}</span>${card(x)}</div>`).join(''), 'top10');
const providerRow = provs => row('Browse by Provider', provs.map(p => `<a class="tile" href="#/provider/${p.provider_id}"><div class="ico"><img loading="lazy" src="${IMG}/w154${p.logo_path}" alt="${esc(p.provider_name)}"></div><span>${esc(p.provider_name)}</span></a>`).join(''));

/* ---------- Continue Watching (cinejoy-style, backed by watchprogress.js) ---------- */
const cwHref = e => `#/${e.mediaType === 'tv' ? 'series' : 'movie'}/${e.id}-${slug(e.title || '')}`;
const cwPlay = e => `${e.mediaType}:${e.id}${e.mediaType === 'tv' ? `:${e.season}:${e.episode}` : ''}`;
function cwCard(e) {
  const item = { id: e.id, media_type: e.mediaType, title: e.mediaType === 'movie' ? e.title : undefined, name: e.mediaType === 'tv' ? e.title : undefined, poster_path: e.posterPath, backdrop_path: e.backdropPath, vote_average: e.voteAverage, release_date: e.releaseDate };
  remember([item]);
  const pct = Math.round(WatchProgress.fraction(e) * 100);
  const left = WatchProgress.timeLeft(e);
  const sub = [e.mediaType === 'tv' ? `S${e.season} E${e.episode}` : '', left].filter(Boolean).join(' · ') || (e.mediaType === 'tv' ? 'TV Show' : 'Movie');
  const img = e.backdropPath ? `${IMG}/w780${e.backdropPath}` : e.posterPath ? `${IMG}/w500${e.posterPath}` : '';
  const saved = Watchlist.has(e.mediaType, e.id);
  const bar = pct ? `<span class="cw-bar"><i style="width:${Math.max(3, pct)}%"></i></span>` : '';
  return `<div class="cw-card" data-cw="${e.mediaType}:${e.id}">
    <div class="cw-thumb" data-play="${cwPlay(e)}" role="button" tabindex="0" aria-label="Resume ${esc(e.title)}">
      ${img ? `<img loading="lazy" src="${img}" alt="">` : ''}
      ${bar}
      <div class="cw-hover">
        <div class="cw-hover-progress">${bar}<small>${esc(left || sub)}</small></div>
        <div class="cw-hover-actions">
          <button class="cw-resume" data-play="${cwPlay(e)}">${ICON.play} Resume</button>
          <a class="cw-info" data-action="info" href="${cwHref(e)}">${ICON.info} More Info</a>
          <button class="cw-add${saved ? ' saved' : ''}" data-list="${e.mediaType}:${e.id}" aria-label="My List">${saved ? ICON.check : ICON.plus}</button>
        </div>
      </div>
    </div>
    <button class="cw-remove" data-cw-remove="${e.mediaType}:${e.id}" aria-label="Remove from Continue Watching">${ICON.close}</button>
    <b class="cw-title">${esc(e.title)}</b><small class="cw-sub">${esc(sub)}</small>
  </div>`;
}
function continueRow() {
  const entries = WatchProgress.all();
  if (!entries.length) return '';
  return `<section class="row cw-row-section" id="cw-row"><div class="cw-head"><h2>Continue Watching <span class="cw-chev">${ICON.right}</span></h2><button class="cw-edit" aria-label="Edit Continue Watching">${ICON.pencil}</button></div><button class="arrow l" aria-label="Scroll left">${ICON.left}</button><button class="arrow r" aria-label="Scroll right">${ICON.right}</button><div class="track scrollbar-hide cw-track">${entries.map(cwCard).join('')}</div></section>`;
}
/* Swap in TMDB's English "titled" backdrop (the poster art with the logo
   on it, as cinejoy uses) once it's known; the plain backdrop shows first. */
async function upgradeCwArt(root) {
  for (const c of root.querySelectorAll('.cw-card')) {
    const [kind, id] = c.dataset.cw.split(':');
    api(`/${kind}/${id}/images`, { include_image_language: 'en,null' }).then(d => {
      const b = (d.backdrops || []).find(x => x.iso_639_1 === 'en');
      const img = c.querySelector('.cw-thumb img');
      if (b && img) img.src = `${IMG}/w780${b.file_path}`;
    }).catch(() => {});
  }
}
document.addEventListener('click', e => {
  const edit = e.target.closest('.cw-edit');
  if (edit) { const sec = edit.closest('.cw-row-section'); const on = sec.classList.toggle('editing'); edit.innerHTML = on ? ICON.check : ICON.pencil; return; }
  const rm = e.target.closest('[data-cw-remove]');
  if (rm) {
    e.stopPropagation();
    const [kind, id] = rm.dataset.cwRemove.split(':');
    const card = rm.closest('.cw-card'), sec = rm.closest('.cw-row-section');
    WatchProgress.remove(kind, Number(id));
    card.remove();
    if (sec && !sec.querySelector('.cw-card')) sec.remove();
  }
}, true);

async function logoFor(kind, id) {
  if (!prefs().imageLogos) return null;
  try {
    const d = await api(`/${kind}/${id}/images`, { include_image_language: 'en,null' });
    const l = d.logos?.find(l => l.iso_639_1 === 'en') || d.logos?.[0];
    return l ? `${IMG}/w500${l.file_path}` : null;
  } catch { return null; }
}
function heroCopy(x, logo, overviewFull) {
  const t = esc(titleOf(x));
  const saved = inList(x);
  return `<div class="hero-copy">
    ${logo ? `<img class="hero-logo" src="${logo}" alt="${t}">` : `<h1 class="hero-title">${t}</h1>`}
    ${metaRow(x, x.runtime ? [`<span>${ICON.clock}${Math.floor(x.runtime / 60)}h ${x.runtime % 60}m</span>`] : x.number_of_seasons ? [`<span>${x.number_of_seasons} Season${x.number_of_seasons > 1 ? 's' : ''}</span>`] : [])}
    ${x.overview ? `<p class="hero-overview" ${overviewFull ? 'style="-webkit-line-clamp:5"' : ''}>${esc(x.overview)}</p>` : ''}
    <div class="actions">
      ${(() => { const cw = WatchProgress.get(kindOf(x), x.id); return cw
        ? `<button class="btn-primary" data-play="${kindOf(x)}:${x.id}${cw.season ? `:${cw.season}:${cw.episode}` : ''}">${ICON.play} Resume${cw.season ? ` S${cw.season} E${cw.episode}` : ''}</button>`
        : `<button class="btn-primary" data-play="${kindOf(x)}:${x.id}">${ICON.play} Play</button>`; })()}
      <div class="action-pill"><button data-list="${kindOf(x)}:${x.id}" aria-label="Add to list" class="${saved ? 'saved' : ''}">${saved ? ICON.check : ICON.plus}</button><span class="sep"></span><a href="${hrefOf(x)}"><button aria-label="More info" tabindex="-1">${ICON.info}</button></a></div>
    </div></div>`;
}
const itemIndex = new Map(); // "kind:id" -> item, for list/play buttons
const remember = arr => (arr || []).forEach(x => itemIndex.set(`${kindOf(x)}:${x.id}`, x));

/* ---------- hero carousel ---------- */
let heroTimer;
async function hero(items) {
  clearInterval(heroTimer);
  const slides = items.slice(0, 7);
  const logos = await Promise.all(slides.map(x => logoFor(kindOf(x), x.id)));
  const el = document.createElement('div');
  el.className = 'hero';
  el.innerHTML = slides.map((x, i) => `<div class="hero-slide${i ? '' : ' on'}" inert><img src="${IMG}/w1280${x.backdrop_path}" alt=""></div>`).join('') +
    `<div class="hero-content"></div><div class="dots">${slides.map((_, i) => `<button aria-label="Go to slide ${i + 1}"><span></span></button>`).join('')}</div>`;
  let cur = -1;
  const show = i => {
    cur = (i + slides.length) % slides.length;
    el.querySelectorAll('.hero-slide').forEach((s, j) => s.classList.toggle('on', j === cur));
    el.querySelectorAll('.dots button').forEach((d, j) => { d.classList.toggle('on', j === cur); const s = d.firstChild; s.style.animation = 'none'; s.offsetWidth; s.style.animation = ''; });
    el.querySelector('.hero-content').innerHTML = heroCopy(slides[cur], logos[cur]);
    setAmbient(slides[cur].backdrop_path);
  };
  el.querySelectorAll('.dots button').forEach((d, j) => d.onclick = () => { show(j); restart(); });
  const restart = () => { clearInterval(heroTimer); if (prefs().reduceMotion) return; heroTimer = setInterval(() => document.body.contains(el) ? show(cur + 1) : clearInterval(heroTimer), 8000); };
  show(0); restart();
  return el;
}

/* ---------- pages ---------- */
async function pageHome() {
  await loadGenres();
  const { region } = settings();
  const [trendAll, trendMovies, trendTv, topMovies, topTv, provs] = await Promise.all([
    api('/trending/all/day'), api('/trending/movie/week'), api('/trending/tv/week'),
    api('/movie/top_rated'), api('/tv/top_rated'), api('/watch/providers/movie', { watch_region: region }),
  ]);
  const heroItems = trendAll.results.filter(x => x.backdrop_path && (x.media_type === 'movie' || x.media_type === 'tv'));
  [trendAll, trendMovies, trendTv, topMovies, topTv].forEach(r => remember(r.results));
  const providers = provs.results.sort((a, b) => (a.display_priorities?.[region] ?? a.display_priority) - (b.display_priorities?.[region] ?? b.display_priority)).slice(0, 16);
  const heroEl = await hero(heroItems);
  app.innerHTML = '';
  app.append(heroEl);
  const rows = document.createElement('div');
  rows.className = 'rows';
  rows.innerHTML = continueRow() + providerRow(providers) + top10Row('Top 10 today', trendAll.results.filter(x => x.poster_path)) +
    posterRow('Trending Movies', trendMovies.results) + posterRow('Trending Shows', trendTv.results) +
    posterRow('Top Rated Movies', topMovies.results) + posterRow('Top Rated Shows', topTv.results) +
    (Watchlist.all().length ? posterRow('My List', Watchlist.sorted('addedAt').map(fromWlItem)) : '');
  app.append(rows);
  upgradeCwArt(rows);
}

const FILTER_DEFAULTS = () => ({ genre: '', sortKey: 'popular', yearMin: 1920, yearMax: new Date().getFullYear(), rating: 0, cert: '', length: '', providers: [], studios: [], countries: [], theme: '' });
/* cinejoy's "Browse by theme" row - TMDB keyword ids (checked against
   /search/keyword); Romcom uses the Romance+Comedy genres on movies. */
const THEMES_BROWSE = [
  ['true-story', 'True story', { with_keywords: '9672' }],
  ['heist', 'Heist', { with_keywords: '10051' }],
  ['whodunit', 'Whodunit', { with_keywords: '12570' }],
  ['time-travel', 'Time travel', { with_keywords: '4379' }],
  ['serial-killers', 'Serial killers', { with_keywords: '10714' }],
  ['spies', 'Spies', { with_keywords: '470' }],
  ['survival', 'Survival', { with_keywords: '10349' }],
  ['dark-comedy', 'Dark comedy', { with_keywords: '10123' }],
  ['coming-of-age', 'Coming of age', { with_keywords: '10683' }],
  ['superheroes', 'Superheroes', { with_keywords: '9715' }],
  ['slasher', 'Slasher', { with_keywords: '12339' }],
  ['romcom', 'Romcom', { movie: { with_genres: '10749,35' }, tv: { with_keywords: '389245' } }],
  ['anime', 'Anime', { with_keywords: '210024' }],
  ['musical', 'Musical', { with_keywords: '4344' }],
];
const themeParams = (t, key) => {
  const th = THEMES_BROWSE.find(x => x[0] === key);
  if (!th) return {};
  return th[2][t] || (th[2].movie || th[2].tv ? {} : th[2]);
};
const SORT_ICONS = { popular: 'trend', top_rated: 'star', hidden_gems: 'gem', newest: 'cal', in_theaters: 'film', airing: 'radio', today: 'cal', upcoming: 'cal' };
const RATING_STEPS = [[0, 'Any rating'], [6, '6+'], [7, '7+'], [8, '8+']];

async function pageBrowse(kind, opts = {}) {
  await loadGenres();
  const t = kind === 'tv' ? 'tv' : 'movie';
  const noun = t === 'tv' ? 'shows' : 'movies';
  const thisYear = new Date().getFullYear();
  const dateField = t === 'tv' ? 'first_air_date' : 'primary_release_date';

  /* Provider / category pages keep the plain title + grid layout. */
  if (opts.provider || opts.endpoint) {
    let page = 1;
    app.innerHTML = `<section class="page"><div class="page-title-row"><h1>${esc(opts.title || (t === 'tv' ? 'Shows' : 'Movies'))}</h1></div><p class="sub">${esc(opts.sub || 'Popular right now')}</p><div class="grid" id="grid"></div><div class="more"><button class="chip" id="more">Load more</button></div></section>`;
    const grid = $('#grid');
    const load = async () => {
      const resp = opts.endpoint ? await api(opts.endpoint, { page }) : await api(`/discover/${t}`, { page, sort_by: 'popularity.desc' });
      remember(resp.results);
      grid.insertAdjacentHTML('beforeend', resp.results.filter(x => x.poster_path).map(x => card({ ...x, media_type: t })).join(''));
      $('#more').hidden = page >= resp.total_pages;
      if (page === 1 && resp.results[0]) setAmbient(resp.results[0].backdrop_path);
    };
    $('#more').onclick = () => { page++; load(); };
    await load();
    return;
  }

  const [genres, trending, provs] = await Promise.all([
    api(`/genre/${t}/list`).then(r => r.genres),
    api(`/trending/${t}/week`),
    api(`/watch/providers/${t}`, { watch_region: settings().region }).then(r => r.results).catch(() => []),
  ]);
  remember(trending.results);
  const providers = provs.filter(p => CURATED_PROVIDERS.includes(p.provider_id))
    .sort((a, b) => CURATED_PROVIDERS.indexOf(a.provider_id) - CURATED_PROVIDERS.indexOf(b.provider_id));
  const sorts = SORT_GROUPS[t];
  const f = FILTER_DEFAULTS();
  let d2 = null; // draft for the "All filters" panel
  let lang = '';
  let page = 1, totalPages = 1, loading = false;

  const sortLabel = key => (sorts.find(s => s[0] === key) || sorts[0])[1];
  const genreName = id => genres.find(g => String(g.id) === String(id))?.name;
  const yearText = st => (st.yearMin <= 1920 && st.yearMax >= thisYear) ? 'Any year' : (st.yearMin === st.yearMax ? `${st.yearMin}` : `${st.yearMin <= 1920 ? 'Older' : st.yearMin} – ${st.yearMax >= thisYear ? 'Now' : st.yearMax}`);
  const decades = [[`${thisYear}:${thisYear}`, `${thisYear}`], ['2020:2029', '2020s'], ['2010:2019', '2010s'], ['2000:2009', '2000s'], ['1990:1999', '90s'], ['1980:1989', '80s'], ['1970:1979', '70s'], ['1920:1969', 'Older']];
  const check = on => on ? `<span class="bw-check">${ICON.check}</span>` : '';

  const heroEl = trending.results.some(x => x.backdrop_path) ? await hero(trending.results.filter(x => x.backdrop_path).slice(0, 8).map(x => ({ ...x, media_type: t }))) : null;
  app.innerHTML = '';
  if (heroEl) app.append(heroEl);
  const pageEl = el(`<section class="page browse-page">
    <div class="bw-title-row">
      <div class="bw-title">
        <button class="bw-sort-btn" data-pop="sort"><span class="bw-sort-word">${esc(sortLabel(f.sortKey))}</span> ${t === 'tv' ? 'TV Series' : 'Movies'}<span class="bw-title-chev">${ICON.chev}</span></button>
      </div>
      <div class="bw-bar" id="bw-bar">
        <button class="bw-round" data-action="surprise" aria-label="Surprise me" title="Surprise me">${ICON.shuffle}</button>
        <button class="bw-pill" data-pop="genre"><span>Genre</span>${ICON.chev}</button>
        <button class="bw-pill" data-pop="year"><span>Year</span>${ICON.chev}</button>
        <button class="bw-pill" data-pop="rating"><span>Rating</span>${ICON.chev}</button>
        <button class="bw-pill" data-pop="service"><span>Service</span>${ICON.chev}</button>
        <button class="bw-pill" data-pop="lang"><span>Language</span>${ICON.chev}</button>
        <button class="bw-pill bw-pill-all" data-pop="all">${ICON.sliders}<span>All filters</span>${ICON.chev}</button>
      </div>
    </div>
    <div class="bw-active" id="bw-active"></div>
    <section class="row bw-themes"><h2>Browse by theme</h2><button class="arrow l" aria-label="Scroll left">${ICON.left}</button><button class="arrow r" aria-label="Scroll right">${ICON.right}</button>
      <div class="track scrollbar-hide" id="bw-themes">${THEMES_BROWSE.map(([k, l]) => `<button class="bw-theme" data-theme="${k}"><img alt="" loading="lazy"><span>${esc(l)}</span></button>`).join('')}</div></section>
    <h2 class="bw-grid-title" id="bw-grid-title">All ${noun}</h2>
    <div class="grid" id="grid"></div>
    <div class="more" id="bw-more"><div class="bw-spinner"></div></div>
    <div class="bw-pop glass-pop" id="bw-pop" hidden></div>
    <div class="bw-float" id="bw-float" aria-hidden="true">
      <button class="bw-float-filters" data-pop="all">${ICON.sliders} Filters</button>
      <div class="bw-float-genres scrollbar-hide"><button class="bw-fg${f.genre ? '' : ' on'}" data-fg="">All</button>${genres.map(g => `<button class="bw-fg" data-fg="${g.id}">${esc(g.name.replace('Science Fiction', 'Sci-Fi'))}</button>`).join('')}</div>
      <button class="bw-float-more" data-action="fg-scroll" aria-label="More genres">${ICON.right}</button>
      <button class="bw-round" data-action="surprise" aria-label="Surprise me">${ICON.shuffle}</button>
    </div>
  </section>`);
  app.append(pageEl);
  const q = s => pageEl.querySelector(s);
  const grid = q('#grid'), pop = q('#bw-pop');

  /* ---- query ---- */
  const buildParams = (st, pg) => {
    const sp = sortParams(t, st.sortKey);
    const explicitGte = st.yearMin > 1920 ? `${st.yearMin}-01-01` : undefined;
    const explicitLte = st.yearMax < thisYear ? `${st.yearMax}-12-31` : undefined;
    const th = themeParams(t, st.theme);
    const genresParam = [st.genre, th.with_genres].filter(Boolean).join(',');
    return {
      page: pg, with_genres: genresParam || undefined, with_keywords: th.with_keywords, with_original_language: lang || undefined,
      ...sp,
      'vote_count.gte': sp['vote_count.gte'] ?? (st.rating ? 100 : 50),
      'vote_average.gte': st.rating || undefined,
      [`${dateField}.gte`]: explicitGte ?? sp[`${dateField}.gte`],
      [`${dateField}.lte`]: explicitLte ?? sp[`${dateField}.lte`],
      certification_country: st.cert ? 'US' : undefined, certification: st.cert || undefined,
      'with_runtime.gte': (LENGTHS.find(l => l[0] === st.length) || [])[2]?.gte, 'with_runtime.lte': (LENGTHS.find(l => l[0] === st.length) || [])[2]?.lte,
      with_watch_providers: st.providers.join('|') || undefined, watch_region: st.providers.length ? settings().region : undefined,
      with_companies: st.studios.join('|') || undefined, with_origin_country: st.countries.join('|') || undefined,
    };
  };
  let loadToken = 0;
  const load = async (reset) => {
    if (reset) { page = 1; grid.innerHTML = ''; }
    const token = ++loadToken;
    loading = true;
    try {
      const resp = await api(`/discover/${t}`, buildParams(f, page));
      if (token !== loadToken) return;
      totalPages = Math.min(resp.total_pages || 1, 500);
      remember(resp.results);
      grid.insertAdjacentHTML('beforeend', resp.results.filter(x => x.poster_path).map(x => card({ ...x, media_type: t })).join(''));
      if (reset && !resp.results.length) grid.innerHTML = `<p class="empty bw-empty">No ${noun} match these filters.</p>`;
      q('#bw-more').hidden = page >= totalPages;
    } finally { if (token === loadToken) loading = false; }
  };
  const apply = () => { syncBar(); load(true); };

  /* ---- bar state ---- */
  const syncBar = () => {
    q('.bw-sort-word').textContent = sortLabel(f.sortKey);
    const set = (pop, text, on) => { const b = q(`.bw-bar [data-pop="${pop}"]`); b.querySelector('span').textContent = text; b.classList.toggle('on', on); };
    set('genre', genreName(f.genre) || 'Genre', !!f.genre);
    set('year', yearText(f) === 'Any year' ? 'Year' : yearText(f), yearText(f) !== 'Any year');
    set('rating', f.rating ? `${f.rating}+` : 'Rating', !!f.rating);
    set('service', f.providers.length ? (f.providers.length === 1 ? (providers.find(p => p.provider_id === f.providers[0])?.provider_name || '1 service') : `${f.providers.length} services`) : 'Service', !!f.providers.length);
    set('lang', lang ? ARK_LANGUAGES.find(([v]) => v === lang)?.[1] : 'Language', !!lang);
    const extra = [f.cert, f.length, ...f.studios, ...f.countries].filter(Boolean).length;
    q('.bw-bar [data-pop="all"] span').textContent = extra ? `All filters · ${extra}` : 'All filters';
    q('.bw-bar [data-pop="all"]').classList.toggle('on', !!extra);
    pageEl.querySelectorAll('.bw-theme').forEach(b => b.classList.toggle('on', b.dataset.theme === f.theme));
    pageEl.querySelectorAll('.bw-fg').forEach(b => b.classList.toggle('on', b.dataset.fg === String(f.genre)));
    const th = THEMES_BROWSE.find(x => x[0] === f.theme);
    q('#bw-grid-title').innerHTML = th ? `${esc(th[1])} ${noun}<button class="bw-clear-theme" data-action="clear-theme" aria-label="Clear theme">${ICON.close}</button>` : `All ${noun}`;
  };

  /* ---- popovers ---- */
  let popFor = null;
  const closePop = () => { pop.hidden = true; popFor?.classList.remove('open'); popFor = null; };
  const providerGrid = (st, attr) => providers.length
    ? `<div class="bw-logo-grid">${providers.map(p => `<button class="bw-logo${st.providers.includes(p.provider_id) ? ' on' : ''}" ${attr}="${p.provider_id}" title="${esc(p.provider_name)}"><img src="${IMG}/w154${p.logo_path}" alt="${esc(p.provider_name)}"></button>`).join('')}</div>`
    : '<p class="empty">Unavailable in your region.</p>';
  const yearBlock = (st, prefix) => `<div class="bw-pop-head"><b>Released</b><span id="${prefix}-year-label">${esc(yearText(st))}</span></div>
    <div class="f-range bw-range" data-range="${prefix}"><div class="f-range-track"></div><div class="f-range-fill"></div><input type="range" class="f-range-min" min="1920" max="${thisYear}" value="${st.yearMin}"><input type="range" class="f-range-max" min="1920" max="${thisYear}" value="${st.yearMax}"></div>
    <div class="f-range-labels"><span>Older</span><span>Now</span></div>
    <div class="bw-chip-grid">${decades.map(([v, l]) => `<button class="bw-chip${`${st.yearMin}:${st.yearMax}` === v ? ' on' : ''}" data-decade="${v}">${l}</button>`).join('')}</div>`;
  const wireYear = (st, prefix, onChange) => {
    const box = pop.querySelector(`[data-range="${prefix}"]`); if (!box) return;
    const lo = box.querySelector('.f-range-min'), hi = box.querySelector('.f-range-max'), fill = box.querySelector('.f-range-fill');
    const paint = () => {
      fill.style.left = `${(st.yearMin - 1920) / (thisYear - 1920) * 100}%`;
      fill.style.right = `${100 - (st.yearMax - 1920) / (thisYear - 1920) * 100}%`;
      const lab = pop.querySelector(`#${prefix}-year-label`); if (lab) lab.textContent = yearText(st);
      pop.querySelectorAll('[data-decade]').forEach(c => c.classList.toggle('on', c.dataset.decade === `${st.yearMin}:${st.yearMax}`));
    };
    lo.oninput = () => { st.yearMin = Math.min(Number(lo.value), st.yearMax); lo.value = st.yearMin; paint(); onChange(); };
    hi.oninput = () => { st.yearMax = Math.max(Number(hi.value), st.yearMin); hi.value = st.yearMax; paint(); onChange(); };
    pop.querySelectorAll('[data-decade]').forEach(c => c.onclick = () => {
      const [a, b] = c.dataset.decade.split(':').map(Number);
      const same = st.yearMin === a && st.yearMax === b;
      st.yearMin = same ? 1920 : a; st.yearMax = same ? thisYear : b; lo.value = st.yearMin; hi.value = st.yearMax; paint(); onChange();
    });
    paint();
  };
  let yearTimer;
  const renderPop = (which) => {
    if (which === 'sort') {
      pop.className = 'bw-pop glass-pop bw-pop-list';
      pop.innerHTML = sorts.map(([k, l]) => `<button class="bw-item" data-sort="${k}">${ICON[SORT_ICONS[k]] || ''}<span>${esc(l)}</span>${check(k === f.sortKey)}</button>`).join('');
      pop.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { f.sortKey = b.dataset.sort; closePop(); apply(); });
    } else if (which === 'genre') {
      pop.className = 'bw-pop glass-pop bw-pop-genre';
      pop.innerHTML = `<button class="bw-item" data-g=""><span>All ${noun}</span>${check(!f.genre)}</button>` + genres.map(g => `<button class="bw-item" data-g="${g.id}"><span>${esc(g.name)}</span>${check(String(g.id) === String(f.genre))}</button>`).join('');
      pop.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { f.genre = b.dataset.g; closePop(); apply(); });
    } else if (which === 'year') {
      pop.className = 'bw-pop glass-pop bw-pop-year';
      pop.innerHTML = yearBlock(f, 'bwq');
      wireYear(f, 'bwq', () => { syncBar(); clearTimeout(yearTimer); yearTimer = setTimeout(() => load(true), 350); });
    } else if (which === 'rating') {
      pop.className = 'bw-pop glass-pop bw-pop-list';
      pop.innerHTML = RATING_STEPS.map(([v, l]) => `<button class="bw-item" data-rating="${v}"><span>${l}</span>${check(f.rating === v)}</button>`).join('');
      pop.querySelectorAll('[data-rating]').forEach(b => b.onclick = () => { f.rating = Number(b.dataset.rating); closePop(); apply(); });
    } else if (which === 'service') {
      pop.className = 'bw-pop glass-pop bw-pop-service';
      pop.innerHTML = `<div class="bw-pop-head"><b>Service</b><span>${f.providers.length ? `${f.providers.length} selected` : 'Any'}</span></div>${providerGrid(f, 'data-prov')}`;
      pop.querySelectorAll('[data-prov]').forEach(b => b.onclick = () => {
        const id = Number(b.dataset.prov);
        f.providers = f.providers.includes(id) ? f.providers.filter(x => x !== id) : [...f.providers, id];
        b.classList.toggle('on'); pop.querySelector('.bw-pop-head span').textContent = f.providers.length ? `${f.providers.length} selected` : 'Any';
        apply();
      });
    } else if (which === 'lang') {
      pop.className = 'bw-pop glass-pop bw-pop-genre';
      pop.innerHTML = ARK_LANGUAGES.map(([v, l]) => `<button class="bw-item" data-lang="${v}"><span>${esc(l)}</span>${check(v === lang)}</button>`).join('');
      pop.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { lang = b.dataset.lang; closePop(); apply(); });
    } else if (which === 'all') {
      d2 = { ...f, providers: [...f.providers], studios: [...f.studios], countries: [...f.countries] };
      pop.className = 'bw-pop glass-pop bw-pop-all';
      const seg = (name, list, cur) => `<div class="bw-chip-grid">${list.map(([v, l]) => `<button class="bw-chip${String(cur) === String(v) ? ' on' : ''}" data-${name}="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
      const checks = (name, list, cur) => `<details class="bw-details"><summary>${cur.length ? `${cur.length} selected` : `Choose ${name === 'studio' ? 'studios' : 'countries'}`}${ICON.chev}</summary><div class="bw-check-list">${list.map(([v, l]) => `<label><input type="checkbox" data-${name}="${v}" ${cur.includes(v) ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div></details>`;
      pop.innerHTML = `<div class="bw-all-body">
        <h3>Filters</h3>
        ${yearBlock(d2, 'bwa')}
        <div class="bw-pop-head"><b>Rating</b><span>${d2.rating ? d2.rating + '+' : 'Any'}</span></div>${seg('rate', [[0, 'Any'], [6, '6+'], [7, '7+'], [8, '8+']], d2.rating)}
        <div class="bw-pop-head"><b>${t === 'tv' ? 'TV rating' : 'Age rating'}</b><span>${d2.cert || 'Any'}</span></div>${seg('cert', [['', 'Any'], ...CERTS[t].map(c => [c, c])], d2.cert)}
        ${t === 'movie' ? `<div class="bw-pop-head"><b>Length</b><span>${d2.length ? LENGTHS.find(l => l[0] === d2.length)[1] : 'Any'}</span></div>${seg('len', [['', 'Any'], ...LENGTHS.map(l => [l[0], l[1]])], d2.length)}` : ''}
        <div class="bw-pop-head"><b>Service</b><span>${d2.providers.length ? d2.providers.length + ' selected' : 'Any'}</span></div>${providerGrid(d2, 'data-aprov')}
        <div class="bw-pop-head"><b>Studio</b><span>${d2.studios.length ? d2.studios.length + ' selected' : 'Any'}</span></div>${checks('studio', STUDIOS, d2.studios)}
        <div class="bw-pop-head"><b>Country</b><span>${d2.countries.length ? d2.countries.length + ' selected' : 'Any'}</span></div>${checks('country', COUNTRIES, d2.countries)}
      </div>
      <div class="bw-all-foot"><button class="bw-reset" data-act="reset">Reset</button><button class="bw-show" data-act="show">Show ${noun}</button></div>`;
      let countTimer;
      const liveCount = () => {
        clearTimeout(countTimer);
        countTimer = setTimeout(async () => {
          try {
            const r = await api(`/discover/${t}`, buildParams(d2, 1));
            pop.querySelector('[data-act="show"]').textContent = `Show ${r.total_results >= 10000 ? '10,000+' : r.total_results.toLocaleString()} ${noun}`;
          } catch { /* keep label */ }
        }, 300);
      };
      const segWire = (name, key, parse = v => v) => pop.querySelectorAll(`[data-${name}]`).forEach(b => {
        if (b.tagName !== 'BUTTON') return;
        b.onclick = () => {
          d2[key] = parse(b.dataset[name]);
          pop.querySelectorAll(`button[data-${name}]`).forEach(x => x.classList.toggle('on', x === b));
          b.closest('.bw-chip-grid').previousElementSibling.querySelector('span').textContent = b.textContent === 'Any' ? 'Any' : b.textContent;
          liveCount();
        };
      });
      wireYear(d2, 'bwa', liveCount);
      segWire('rate', 'rating', Number); segWire('cert', 'cert'); segWire('len', 'length');
      pop.querySelectorAll('[data-aprov]').forEach(b => b.onclick = () => {
        const id = Number(b.dataset.aprov);
        d2.providers = d2.providers.includes(id) ? d2.providers.filter(x => x !== id) : [...d2.providers, id];
        b.classList.toggle('on'); b.closest('.bw-logo-grid').previousElementSibling.querySelector('span').textContent = d2.providers.length ? d2.providers.length + ' selected' : 'Any';
        liveCount();
      });
      const checkWire = (name, key) => pop.querySelectorAll(`input[data-${name}]`).forEach(cb => cb.onchange = () => {
        d2[key] = [...pop.querySelectorAll(`input[data-${name}]:checked`)].map(x => x.dataset[name]);
        const details = cb.closest('details');
        details.querySelector('summary').firstChild.textContent = d2[key].length ? `${d2[key].length} selected` : `Choose ${name === 'studio' ? 'studios' : 'countries'}`;
        details.previousElementSibling.querySelector('span').textContent = d2[key].length ? `${d2[key].length} selected` : 'Any';
        liveCount();
      });
      checkWire('studio', 'studios'); checkWire('country', 'countries');
      pop.querySelector('[data-act="reset"]').onclick = () => { const keep = { sortKey: f.sortKey, genre: f.genre, theme: f.theme }; d2 = { ...FILTER_DEFAULTS(), ...keep }; Object.assign(f, d2); closePop(); apply(); };
      pop.querySelector('[data-act="show"]').onclick = () => { Object.assign(f, d2); closePop(); apply(); };
      liveCount();
    }
  };
  const openPop = (which, anchor) => {
    if (popFor === anchor && !pop.hidden) { closePop(); return; }
    closePop();
    renderPop(which);
    popFor = anchor; anchor.classList.add('open');
    pop.hidden = false;
    // Position under the anchor, kept inside the page horizontally; the
    // floating bar's "Filters" opens upwards above it instead.
    const pr = pageEl.getBoundingClientRect(), ar = anchor.getBoundingClientRect();
    const w = pop.offsetWidth, maxLeft = pr.width - w - 16;
    const alignRight = which === 'all' || which === 'service' || ar.left - pr.left + w > pr.width - 16;
    let left = alignRight ? ar.right - pr.left - w : ar.left - pr.left;
    left = Math.max(16, Math.min(left, maxLeft));
    pop.style.left = `${left}px`;
    if (anchor.closest('.bw-float')) {
      pop.classList.add('bw-pop-up');
      pop.style.top = 'auto';
      pop.style.position = 'fixed';
      pop.style.left = `${Math.max(16, Math.min(ar.left, innerWidth - w - 16))}px`;
      pop.style.bottom = `${innerHeight - ar.top + 10}px`;
    } else {
      pop.style.position = ''; pop.style.bottom = '';
      pop.style.top = `${ar.bottom - pr.top + 10}px`;
    }
  };

  pageEl.addEventListener('click', e => {
    const p = e.target.closest('[data-pop]');
    if (p) { e.stopPropagation(); openPop(p.dataset.pop, p); return; }
    const th = e.target.closest('[data-theme]');
    if (th) { f.theme = f.theme === th.dataset.theme ? '' : th.dataset.theme; apply(); q('#bw-grid-title').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const fg = e.target.closest('[data-fg]');
    if (fg) { f.genre = fg.dataset.fg; apply(); return; }
    const act = e.target.closest('[data-action]')?.dataset.action;
    if (act === 'clear-theme') { f.theme = ''; apply(); }
    else if (act === 'fg-scroll') q('.bw-float-genres').scrollBy({ left: 240, behavior: 'smooth' });
    else if (act === 'surprise') surprise();
  });
  const outside = e => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('[data-pop]')) closePop(); };
  const onKey = e => { if (e.key === 'Escape') closePop(); };
  document.addEventListener('click', outside);
  document.addEventListener('keydown', onKey);

  async function surprise() {
    try {
      const first = await api(`/discover/${t}`, buildParams(f, 1));
      const pg = 1 + Math.floor(Math.random() * Math.min(first.total_pages || 1, 20));
      const r = pg === 1 ? first : await api(`/discover/${t}`, buildParams(f, pg));
      const pool = r.results.filter(x => x.poster_path);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) location.hash = hrefOf({ ...pick, media_type: t });
    } catch { /* ignore */ }
  }

  /* Theme art: the most popular title's backdrop for each theme. */
  pageEl.querySelectorAll('.bw-theme').forEach(b => {
    api(`/discover/${t}`, { sort_by: 'popularity.desc', 'vote_count.gte': 200, ...themeParams(t, b.dataset.theme) })
      .then(r => { const x = r.results.find(i => i.backdrop_path); if (x) b.querySelector('img').src = `${IMG}/w500${x.backdrop_path}`; })
      .catch(() => {});
  });

  /* Infinite scroll + the floating filter bar once the main bar scrolls away. */
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.target.id === 'bw-more' && en.isIntersecting && !loading && page < totalPages) { page++; load(); }
      if (en.target.id === 'bw-bar') { const show = !en.isIntersecting && en.boundingClientRect.top < 0; q('#bw-float').classList.toggle('show', show); if (!show && popFor?.closest('.bw-float')) closePop(); }
    });
  }, { rootMargin: '0px 0px 400px 0px' });
  io.observe(q('#bw-more')); io.observe(q('#bw-bar'));
  listCleanup = () => { io.disconnect(); document.removeEventListener('click', outside); document.removeEventListener('keydown', onKey); };

  syncBar();
  await load(true);
}

function pageLiveTv() {
  app.innerHTML = `<section class="page live-tv-page">
    <div class="live-tv-intro"><div><p class="live-eyebrow">LIVE TV</p><h1>Free channels from around the world</h1><p class="sub">Free-to-view sources; availability may vary by country.</p></div><span id="live-count"></span></div>
    <div class="live-tv-filters"><input id="live-search" placeholder="Search channels or countries"><select id="live-language"><option value="">All languages</option></select><select id="live-category"><option value="">All categories</option></select></div>
    <div id="live-player"></div>
    <div class="live-tv-grid" id="live-grid"><div class="player-empty">Loading channels…</div></div>
  </section>`;
  const grid = $('#live-grid');
  fetch('https://arkscraper.duckdns.org/api/v2/live-tv/channels').then(async r => {
    const body = await r.json();
    if (!r.ok || body.success !== true) throw new Error(body.error || 'Could not load channels.');
    return body.channels || [];
  }).then(channels => {
    const language = $('#live-language'), category = $('#live-category');
    [...new Set(channels.map(x => x.language).filter(Boolean))].sort().forEach(x => language.appendChild(el(`<option>${esc(x)}</option>`)));
    [...new Set(channels.map(x => x.category).filter(Boolean))].sort().forEach(x => category.appendChild(el(`<option>${esc(x)}</option>`)));
    let shown = [];
    const draw = () => {
      const term = $('#live-search').value.toLowerCase();
      shown = channels.filter(x => (!term || `${x.name} ${x.country || ''}`.toLowerCase().includes(term)) && (!language.value || x.language === language.value) && (!category.value || x.category === category.value));
      $('#live-count').textContent = `${shown.length} channels`;
      $('#live-grid').innerHTML = shown.map((c, i) => `<button class="live-tv-card" data-idx="${i}">${c.logo ? `<img src="${esc(c.logo)}" alt="">` : '<div class="live-tv-logo">TV</div>'}<strong>${esc(c.name)}</strong><span>${esc(c.country || '')} · ${esc(c.language || '')}</span><small>${esc(c.category || '')}</small></button>`).join('') || '<div class="player-empty">No channels match.</div>';
    };
    $('#live-grid').onclick = e => {
      const btn = e.target.closest('.live-tv-card');
      if (!btn) return;
      const c = shown[Number(btn.dataset.idx)];
      $('#live-player').innerHTML = `<div class="live-tv-player"><div><strong>${esc(c.name)}</strong><span>${esc(c.country || '')} · ${esc(c.language || '')} · ${esc(c.category || '')}</span></div><video controls autoplay playsinline src="${esc(c.url)}">Your browser cannot play this channel.</video></div>`;
    };
    app.querySelectorAll('.live-tv-filters input,.live-tv-filters select').forEach(control => control.addEventListener('input', draw));
    draw();
  }).catch(err => { grid.innerHTML = `<div class="player-empty">${esc(err.message || 'Could not load channels.')}</div>`; });
}

async function pageProvider(id) {
  const provs = await api('/watch/providers/movie', { watch_region: settings().region });
  const p = provs.results.find(x => String(x.provider_id) === String(id));
  const name = p?.provider_name || 'Provider';
  app.innerHTML = `<section class="page"><h1>${esc(name)}</h1><p class="sub">Available on ${esc(name)} in ${esc(settings().region)}</p><div class="chips"><button class="chip on" data-k="movie">Movies</button><button class="chip" data-k="tv">Shows</button></div><div class="grid" id="grid"></div></section>`;
  const load = async k => {
    const d = await api(`/discover/${k}`, { with_watch_providers: id, watch_region: settings().region, sort_by: 'popularity.desc' });
    remember(d.results);
    $('#grid').innerHTML = d.results.filter(x => x.poster_path).map(x => card({ ...x, media_type: k })).join('') || '<p class="empty">Nothing listed.</p>';
  };
  app.querySelectorAll('.chip[data-k]').forEach(c => c.onclick = () => { app.querySelectorAll('.chip[data-k]').forEach(x => x.classList.remove('on')); c.classList.add('on'); load(c.dataset.k); });
  await load('movie');
}

let creditsCleanup = null;
/* ported from ark-theater-play-web's renderCredits() - same filters, search,
   infinite "Show more", and hidden adult-results toggle (Ctrl/Cmd+Shift+A, or
   triple-tap the heading) wired to TMDB's include_adult on person search/popular. */
function pageCredits() {
  app.innerHTML = `<section class="page credits-page">
    <div class="credits-heading"><p>Behind every great story</p><h1>Credits</h1><p class="sub">Discover actors, actresses, writers, and directors.</p></div>
    <form class="credits-search"><input placeholder="Search people" aria-label="Search people" autocomplete="off"><button class="chip on">Search</button></form>
    <div class="chips credits-filters">
      <button class="chip on" data-filter="all">All people</button>
      <button class="chip" data-filter="actor">Actors</button>
      <button class="chip" data-filter="actress">Actresses</button>
      <button class="chip" data-filter="Writing">Writers</button>
      <button class="chip" data-filter="Directing">Directors</button>
    </div>
    <div class="credits-grid" id="credits-grid"></div>
    <div class="more"><button class="chip" id="credits-more">Show more</button></div>
  </section>`;
  let people = [], active = 'all', pageNo = 1, includeAdult = false;
  const grid = $('#credits-grid');
  const matchesFilter = p => active === 'all'
    || (active === 'actor' && p.known_for_department === 'Acting' && p.gender === 2)
    || (active === 'actress' && p.known_for_department === 'Acting' && p.gender === 1)
    || p.known_for_department === active;
  const draw = () => {
    grid.innerHTML = people.filter(matchesFilter).map(p => `<button class="credit-card" data-person="${p.id}">${p.profile_path ? `<img loading="lazy" src="${IMG}/w342${p.profile_path}" alt="">` : '<div class="credit-placeholder">No photo</div>'}<strong>${esc(p.name)}</strong><span>${esc(p.known_for_department || 'Film & TV')}</span></button>`).join('') || '<p class="empty">No people found.</p>';
  };
  grid.onclick = e => { const c = e.target.closest('[data-person]'); if (c) location.hash = `#/person/${c.dataset.person}`; };
  async function fetchPeople(query) {
    let results;
    if (query) {
      results = (await api('/search/person', { query, page: pageNo, include_adult: includeAdult })).results;
    } else {
      const randomPages = [...new Set(Array.from({ length: 5 }, () => Math.floor(Math.random() * 500) + 1))];
      const responses = await Promise.all(randomPages.map(p => api('/person/popular', { page: p, include_adult: includeAdult })));
      results = responses.flatMap(r => r.results || []);
    }
    people = pageNo === 1 ? results : [...new Map([...people, ...results].map(p => [p.id, p])).values()];
    draw();
  }
  $('.credits-search').onsubmit = async e => { e.preventDefault(); pageNo = 1; await fetchPeople(e.currentTarget.querySelector('input').value.trim()); };
  app.querySelectorAll('[data-filter]').forEach(b => b.onclick = async () => {
    active = b.dataset.filter;
    app.querySelectorAll('[data-filter]').forEach(x => x.classList.toggle('on', x === b));
    if (active === 'all' && !$('.credits-search input').value.trim()) { pageNo = 1; await fetchPeople(''); } else draw();
  });
  async function setAdultResults(enabled) { includeAdult = enabled; pageNo = 1; await fetchPeople($('.credits-search input').value.trim()); }
  const shortcut = event => { if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'a') { event.preventDefault(); setAdultResults(!includeAdult); } };
  document.addEventListener('keydown', shortcut);
  let headingTapCount = 0, headingTapTimer = null;
  const heading = $('.credits-heading');
  heading.addEventListener('pointerup', () => {
    headingTapCount++;
    clearTimeout(headingTapTimer);
    if (headingTapCount === 3) { headingTapCount = 0; setAdultResults(!includeAdult); return; }
    headingTapTimer = setTimeout(() => { headingTapCount = 0; }, 800);
  });
  creditsCleanup = () => { document.removeEventListener('keydown', shortcut); clearTimeout(headingTapTimer); };
  $('#credits-more').onclick = () => { pageNo++; fetchPeople($('.credits-search input').value.trim()); };
  fetchPeople('').catch(() => { grid.innerHTML = '<p class="empty">Could not load people.</p>'; });
}

async function pagePerson(id) {
  const p = await api(`/person/${id}`, { append_to_response: 'combined_credits' });
  const credits = (p.combined_credits?.cast || [])
    .filter(c => c.poster_path && (c.media_type === 'movie' || c.media_type === 'tv'))
    .sort((a, b) => (b.release_date || b.first_air_date || '').localeCompare(a.release_date || a.first_air_date || ''));
  const movieCredits = credits.filter(c => c.media_type === 'movie');
  const tvCredits = credits.filter(c => c.media_type === 'tv');
  const startTab = movieCredits.length >= tvCredits.length ? 'movie' : 'tv';
  app.innerHTML = `<section class="page person-page">
    <div class="person-head">
      <div class="person-poster">${p.profile_path ? `<img src="${IMG}/w342${p.profile_path}" alt="${esc(p.name)}">` : `<div class="person-placeholder">${esc((p.name || '?')[0])}</div>`}</div>
      <div class="person-info">
        <h1>${esc(p.name)}</h1>
        <div class="facts">${[p.known_for_department, p.birthday ? 'Born ' + p.birthday : '', p.place_of_birth].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div>
        <p class="sub person-bio">${esc(p.biography || 'No biography available.')}</p>
      </div>
    </div>
    <div class="chips"><button class="chip ${startTab === 'movie' ? 'on' : ''}" data-tab="movie">Movies (${movieCredits.length})</button><button class="chip ${startTab === 'tv' ? 'on' : ''}" data-tab="tv">TV Shows (${tvCredits.length})</button></div>
    <div class="grid" id="grid"></div>
  </section>`;
  const drawTab = tab => {
    const list = tab === 'tv' ? tvCredits : movieCredits;
    $('#grid').innerHTML = list.map(x => card({ ...x, media_type: tab })).join('') || `<p class="empty">No ${tab === 'tv' ? 'TV Shows' : 'Movies'} found</p>`;
  };
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { app.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b)); drawTab(b.dataset.tab); });
  drawTab(startTab);
}

let listCleanup = null;
function pageList() {
  app.innerHTML = `<section class="page"><h1>My List</h1><p class="sub" id="wl-sub"></p>
    <div class="chips" id="wl-tabs">${WATCHLIST_TABS.map((t, i) => `<button class="chip${i ? '' : ' on'}" data-tab="${t.key}">${t.label}</button>`).join('')}</div>
    <div class="wl-toolbar">
      <div class="wl-search glass"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="wl-search" placeholder="Search your list…" autocomplete="off"></div>
      <select id="wl-sort" class="season-select"><option value="addedAt">Recently Added</option><option value="title">Title (A–Z)</option><option value="titleDesc">Title (Z–A)</option><option value="rating">Rating</option><option value="releaseDate">Release Date</option></select>
      <button class="chip" id="wl-export">Export</button>
      <label class="chip wl-import">Import<input id="wl-import" type="file" accept="application/json" hidden></label>
      <button class="chip danger" id="wl-clear">Clear</button>
    </div>
    <div class="grid" id="wl-grid"></div>
    <p class="attrib" style="margin-top:32px">Sync this list across devices from <a href="#/settings" style="text-decoration:underline">Settings → Share Across Devices</a>.</p></section>`;
  let activeTab = 'movie';
  const draw = () => {
    if (!$('#wl-grid')) return;
    const all = Watchlist.sorted($('#wl-sort').value), q = $('#wl-search').value.trim().toLowerCase();
    $('#wl-sub').textContent = all.length ? `${all.length} saved title${all.length > 1 ? 's' : ''}` : 'Titles you save will appear here.';
    app.querySelectorAll('#wl-tabs .chip').forEach(c => { const t = WATCHLIST_TABS.find(t => t.key === c.dataset.tab); c.textContent = `${t.label} (${all.filter(t.match).length})`; });
    let items = all.filter(WATCHLIST_TABS.find(t => t.key === activeTab).match);
    if (q) items = items.filter(i => (i.title || '').toLowerCase().includes(q));
    $('#wl-grid').innerHTML = items.map(i => card(fromWlItem(i))).join('') || `<p class="empty">${q ? 'No matches in your list.' : 'Nothing here yet. Tap + on any title.'}</p>`;
  };
  $('#wl-tabs').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; app.querySelectorAll('#wl-tabs .chip').forEach(x => x.classList.remove('on')); c.classList.add('on'); activeTab = c.dataset.tab; draw(); };
  $('#wl-sort').onchange = draw;
  $('#wl-search').oninput = draw;
  $('#wl-export').onclick = () => Watchlist.exportJson();
  $('#wl-import').onchange = async e => { const f = e.target.files[0]; if (f) { await Watchlist.importJson(f); enrichWatchlistMetadata(); } e.target.value = ''; };
  $('#wl-clear').onclick = () => { if (confirm('Empty your entire list?')) Watchlist.clear(); };
  document.addEventListener('ark:watchlist-changed', draw);
  listCleanup = () => document.removeEventListener('ark:watchlist-changed', draw);
  draw();
  enrichWatchlistMetadata();
}

function drawShare() {
  const body = $('#sw-body'), status = $('#sw-status');
  const setStatus = (m, err) => { status.textContent = m; status.classList.toggle('err', !!err); };
  if (SharedWatchlist.isLinked()) {
    body.innerHTML = '<button class="chip on" id="sw-sync">Sync Now</button><button class="chip danger" id="sw-unlink">Unlink Device</button>';
    $('#sw-sync').onclick = async () => { setStatus('Syncing…'); try { const r = await SharedWatchlist.pullSync(); setStatus(`Synced — ${r.items.length} item(s) in the shared library (revision ${r.revision}).`); } catch (e) { setStatus(e.message, true); } };
    $('#sw-unlink').onclick = () => { SharedWatchlist.unlink(); setStatus('Unlinked from shared library.'); drawShare(); };
  } else {
    body.innerHTML = '<button class="chip on" id="sw-create">Create Pairing Code</button><input id="sw-code" class="code-input" placeholder="Code" maxlength="4" inputmode="numeric"><button class="chip" id="sw-join">Join with Code</button>';
    $('#sw-create').onclick = async () => { setStatus('Creating pairing code…'); try { const { code, expiresAt } = await SharedWatchlist.createPairingCode(); const mins = Math.max(1, Math.round((new Date(expiresAt) - Date.now()) / 60000)); setStatus(`Pairing code: ${code} — enter it on your other device within ~${mins} min.`); } catch (e) { setStatus(e.message, true); } };
    $('#sw-join').onclick = async () => { const code = $('#sw-code').value.trim(); if (!code) return; setStatus('Joining…'); try { await SharedWatchlist.joinPairingCode(code); setStatus('Linked! This device now shares the same library.'); drawShare(); enrichWatchlistMetadata(); } catch (e) { setStatus(e.message, true); } };
  }
}

/* Scraper Sources unlock, surfaced in Settings → Account (in addition to the
   inline form inside the player's Servers panel) so it can be set up once
   ahead of time, same four-digit ArkPlay unlock code either way. */
function drawUnlock() {
  const body = $('#unlock-body'), status = $('#unlock-status');
  const setStatus = (m, err) => { status.textContent = m; status.classList.toggle('err', !!err); };
  const saved = store.get(STREAM_TOKEN, null);
  if (streamToken()) {
    const until = saved?.expiresAt ? new Date(saved.expiresAt).toLocaleDateString() : null;
    body.innerHTML = '<button class="chip danger" id="unlock-lock">Lock</button>';
    setStatus(until ? `Unlocked until ${until}.` : 'Unlocked.');
    $('#unlock-lock').onclick = () => { lockPlayback(); setStatus('Locked.'); drawUnlock(); };
  } else {
    body.innerHTML = '<input id="unlock-code" class="code-input" placeholder="Code" maxlength="4" inputmode="numeric"><button class="chip on" id="unlock-submit">Unlock</button>';
    setStatus('Locked — scraper playback is unavailable until unlocked.');
    $('#unlock-submit').onclick = async () => {
      const code = $('#unlock-code').value.trim();
      if (!code) return;
      setStatus('Unlocking…');
      try { await unlockPlayback(code); setStatus('Unlocked!'); drawUnlock(); }
      catch (e) { setStatus(e.message, true); }
    };
  }
}

async function pageDetail(kind, id, root = app) {
  const q = sel => root.querySelector(sel);
  await loadGenres();
  const d = await api(`/${kind}/${id}`, { append_to_response: 'credits,recommendations,similar,watch/providers' });
  d.media_type = kind;
  remember([d]); remember(d.recommendations?.results);
  const logo = await logoFor(kind, id);
  setAmbient(d.backdrop_path);
  const wp = d['watch/providers']?.results?.[settings().region];
  const group = (label, arr) => arr?.length ? `<div class="wtw-group"><b>${label}</b>${arr.map(p => `<a href="${wp.link}" target="_blank" rel="noreferrer" title="${esc(p.provider_name)}"><img src="${IMG}/w92${p.logo_path}" alt="${esc(p.provider_name)}"></a>`).join('')}</div>` : '';
  const wtw = wp ? group('Stream', wp.flatrate) + group('Free', [...(wp.free || []), ...(wp.ads || [])]) + group('Rent', wp.rent) + group('Buy', wp.buy) : '';
  const cast = (d.credits?.cast || []).slice(0, 20);
  const crew = kind === 'movie' ? (d.credits?.crew || []).filter(c => c.job === 'Director').map(c => c.name) : (d.created_by || []).map(c => c.name);
  const seasons = kind === 'tv' ? (d.seasons || []).filter(s => s.season_number > 0) : [];

  root.innerHTML = `<div class="hero detail-hero"><div class="hero-slide on" inert>${d.backdrop_path ? `<img src="${IMG}/original${d.backdrop_path}" alt="">` : ''}</div><div class="hero-content">${heroCopy(d, logo, true)}</div></div>
  <div class="detail-body">
    <section><h2 class="section-title">Where to watch</h2>${wtw ? `<div class="wtw">${wtw}</div><p class="attrib">Availability in ${esc(settings().region)} by JustWatch.</p>` : `<p class="attrib">No streaming providers listed for ${esc(settings().region)}. Change region in Settings.</p>`}</section>
    <section class="facts">
      ${crew.length ? `<div><b>${kind === 'movie' ? 'Director' : 'Created by'}</b>${esc(crew.join(', '))}</div>` : ''}
      ${d.genres?.length ? `<div><b>Genres</b>${esc(d.genres.map(g => g.name).join(', '))}</div>` : ''}
      ${d.spoken_languages?.length ? `<div><b>Language</b>${esc(d.spoken_languages.map(l => l.english_name).join(', '))}</div>` : ''}
      ${d.status ? `<div><b>Status</b>${esc(d.status)}</div>` : ''}
    </section>
    ${seasons.length ? `<section><h2 class="section-title">Episodes</h2><select class="season-select" id="season">${seasons.map(s => `<option value="${s.season_number}">${esc(s.name)}</option>`).join('')}</select><div class="episodes ${prefs().episodeView}" id="episodes"></div></section>` : ''}
  </div>
  <div class="rows">
    ${cast.length ? row('Cast', cast.map(c => `<div class="person"><div class="face">${c.profile_path ? `<img loading="lazy" src="${IMG}/w185${c.profile_path}" alt="">` : ''}</div><b>${esc(c.name)}</b><small>${esc(c.character || '')}</small></div>`).join('')) : ''}
    ${posterRow('More Like This', (d.recommendations?.results?.length ? d.recommendations.results : d.similar?.results || []).map(x => ({ ...x, media_type: x.media_type || kind })))}
  </div>`;

  if (seasons.length) {
    const loadSeason = async n => {
      const s = await api(`/tv/${id}/season/${n}`);
      const sf = prefs().spoilerFree;
      q('#episodes').innerHTML = s.episodes.map(e => `<div class="ep" data-play="tv:${id}:${s.season_number}:${e.episode_number}"><div class="still">${e.still_path ? `<img loading="lazy" src="${IMG}/w300${e.still_path}" alt="">` : ''}<span class="ep-num">E${e.episode_number}</span><span class="ep-play">${ICON.play}</span></div><div class="ep-copy"><b>${sf ? `Episode ${e.episode_number}` : `${e.episode_number}. ${esc(e.name)}`}</b><small>${[e.air_date, e.runtime ? e.runtime + 'm' : ''].filter(Boolean).join(' · ')}</small>${sf ? '' : `<p>${esc(e.overview || '')}</p>`}</div></div>`).join('');
    };
    q('#season').onchange = e => loadSeason(e.target.value);
    loadSeason(seasons[0].season_number);
  }
}

/* ---------- Player Servers: public iframe embeds, no unlock needed - ported
   from ark-theater-play-web's player-sources.js ---------- */
const PLAYER_SOURCES = [
  ['vidsrc-sh', 'VidSrc', id => `https://vidsrc.sh/embed/movie/${id}`, (id, s, e) => `https://vidsrc.sh/embed/tv/${id}/${s}/${e}?autonext=1`],
  ['vidsync', 'VidSync', id => `https://vidsync.pro/embed/movie/${id}`, (id, s, e) => `https://vidsync.pro/embed/tv/${id}/${s}/${e}`],
  ['moviesnexus', 'MoviesNexus', id => `https://www.moviesnexus.fun/movie/${id}?sv=multiaudio2`, (id, s, e) => `https://www.moviesnexus.fun/tv/${id}/${s}/${e}?sv=multiaudio2`],
  ['vidsrcme', 'VidSrc.me', id => `https://vidsrcme.ru/embed/movie/${id}`, (id, s, e) => `https://vidsrcme.ru/embed/tv?tmdb=${id}&season=${s}&episode=${e}`],
  ['vidsrcpro', 'VidSrc Pro', id => `https://pro.vidsrc.sbs/embed/movie/${id}`, (id, s, e) => `https://pro.vidsrc.sbs/embed/tv/${id}/${s}/${e}`],
  ['vidcore', 'VidCore', id => `https://vidcore.org/embed/movie/${id}`, (id, s, e) => `https://vidcore.org/embed/tv/${id}/${s}/${e}`],
  ['vidlink', 'VidLink', id => `https://vidlink.pro/movie/${id}`, (id, s, e) => `https://vidlink.pro/tv/${id}/${s}/${e}`],
  ['vidrift', 'VidRift', id => `https://embed.vidrift.net/embed/movie/${id}`, (id, s, e) => `https://embed.vidrift.net/embed/tv/${id}/${s}/${e}`],
  ['vidrock', 'VidRock', id => `https://vidrock.net/movie/${id}`, (id, s, e) => `https://vidrock.net/tv/${id}/${s}/${e}`],
  ['codeera', 'Codeera', id => `https://iembed.codeera.dev/embed/movie/${id}`, (id, s, e) => `https://iembed.codeera.dev/embed/tv/${id}/${s}/${e}`],
  ['videasy', 'Videasy', id => `https://player.videasy.net/movie/${id}`, (id, s, e) => `https://player.videasy.net/tv/${id}/${s}/${e}`],
  ['vidstuck', 'VidStuck', id => `https://vidstuck.cc/embed/movie/${id}`, (id, s, e) => `https://vidstuck.cc/embed/tv/${id}/${s}/${e}`],
  ['vidy', 'Vidy', id => `https://www.vidy.st/movie/${id}`, (id, s, e) => `https://www.vidy.st/tv/${id}/${s}/${e}`],
  ['atlantic', 'Atlantic', id => `https://atlantic.bz/embed/movie/${id}`, (id, s, e) => `https://atlantic.bz/embed/tv/${id}/${s}/${e}`],
  ['vixsrc', 'VixSrc', id => `https://vixsrc.to/movie/${id}`, (id, s, e) => `https://vixsrc.to/tv/${id}/${s}/${e}`],
  ['vidfast', 'VidFast', id => `https://vidfast.pro/movie/${id}`, (id, s, e) => `https://vidfast.pro/tv/${id}/${s}/${e}`],
  ['vidzee', 'VidZee', id => `https://player.vidzee.wtf/embed/movie/${id}`, (id, s, e) => `https://player.vidzee.wtf/embed/tv/${id}/${s}/${e}`],
  ['cinesrc', 'CineSrc', id => `https://cinesrc.st/embed/movie/${id}`, (id, s, e) => `https://cinesrc.st/embed/tv/${id}/${s}/${e}`],
  ['vidnest', 'VidNest', id => `https://vidnest.fun/movie/${id}`, (id, s, e) => `https://vidnest.fun/tv/${id}/${s}/${e}`],
].map(([id, label, movie, tv]) => ({ id, label, movie, tv }));
const playerSourceUrl = (sourceId, kind, id, season = 1, episode = 1) => {
  const source = PLAYER_SOURCES.find(s => s.id === sourceId) || PLAYER_SOURCES[0];
  return kind === 'tv' ? source.tv(id, season, episode) : source.movie(id);
};

/* ---------- Cinejoy-style protected player ---------- */
let activePlayback = null;
const STREAM_TOKEN = 'arkplay_stream_token';
function streamToken() {
  const saved = store.get(STREAM_TOKEN, null);
  if (!saved?.token || saved.expiresAt <= Date.now()) { localStorage.removeItem(STREAM_TOKEN); return null; }
  return saved.token;
}
async function unlockPlayback(code) {
  const r = await fetch('/.netlify/functions/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passphrase: code }) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(body.error || 'Unlock failed.');
  store.set(STREAM_TOKEN, { token: body.token, expiresAt: body.expiresAt });
}
function lockPlayback() { localStorage.removeItem(STREAM_TOKEN); }
async function streamProviders(token) {
  const r = await fetch('/.netlify/functions/providers?' + new URLSearchParams({ token }));
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !Array.isArray(b.providers)) throw Error(b.error || 'Could not load playback sources.');
  return b.providers.filter(p => p.enabled);
}
async function providerStream(token, { kind, id, provider, season, episode }) {
  const params = new URLSearchParams({ token, type: kind, tmdbId: id, provider: provider.id });
  if (kind === 'tv') { params.set('season', String(season || 1)); params.set('episode', String(episode || 1)); }
  const r = await fetch('/.netlify/functions/stream?' + params);
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.links?.length) throw Error(b.error || 'No playable stream found.');
  return b.links.map(link => ({ ...link, providerName: b.provider || provider.name || 'Source' }));
}
async function scraperSubtitles(token, { id, kind, season, episode }) {
  const params = new URLSearchParams({ token, tmdbId: id });
  if (kind === 'tv') { params.set('season', String(season || 1)); params.set('episode', String(episode || 1)); }
  const r = await fetch('/.netlify/functions/subtitles?' + params);
  const b = await r.json().catch(() => ({}));
  if (!r.ok || b.success === false) throw Error(b.error || 'Subtitle search failed.');
  return b.subtitles || [];
}
function loadHls(video, url) {
  if (video.canPlayType('application/vnd.apple.mpegurl')) { video.src = url; return Promise.resolve(); }
  if (window.Hls?.isSupported()) {
    activePlayback?.hls?.destroy(); const hls = new window.Hls({ enableWorker: true, lowLatencyMode: true });
    activePlayback.hls = hls;
    // Ported from ark-theater-play-web's attachNativePlayback: without this,
    // a transient fatal error (common on some scraper providers' CDNs) left
    // playback stuck, or forced a full reload back to the start - the exact
    // "gets stuck and plays and/or starts from the beginning" bug already
    // fixed there.
    // Feeds ArkPlayer's Quality and Audio cards (see startCinejoyPlayer).
    hls.on(window.Hls.Events.MANIFEST_PARSED, (_event, data) => activePlayback?.onHlsReady?.(hls, data));
    hls.on(window.Hls.Events.AUDIO_TRACKS_UPDATED, () => activePlayback?.onHlsAudio?.(hls));
    hls.on(window.Hls.Events.AUDIO_TRACK_SWITCHED, () => activePlayback?.onHlsAudio?.(hls));
    let recoveryAttempts = 0;
    hls.on(window.Hls.Events.ERROR, (_event, data) => {
      if (!data.fatal) return;
      if (recoveryAttempts++ >= 3) { hls.destroy(); return; }
      if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
      else if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
      else hls.destroy();
    });
    hls.loadSource(url); hls.attachMedia(video); return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.18/dist/hls.min.js';
    s.onload = () => window.Hls?.isSupported() ? resolve(loadHls(video, url)) : reject(Error('This browser does not support HLS playback.'));
    s.onerror = () => reject(Error('Could not load the HLS player.')); document.head.appendChild(s);
  });
}
function formatTime(n) { if (!Number.isFinite(n)) return '0:00'; return Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0'); }
async function startCinejoyPlayer(kind, id, title, season, episode, detail = null) {
  try { activePlayback?.stopProgress?.(); } catch {}
  try { activePlayback?.ark?.destroy(); } catch {}
  try { activePlayback?.hls?.destroy(); } catch {}
  const slot = $('#player-slot');
  const token = streamToken();
  const s = Number(season) || 1, e = Number(episode) || 1;
  const epBadge = kind === 'tv' ? ` <small class="cj-ep-badge">S${s}E${e}</small>` : '';
  slot.innerHTML = `<div class="cj-player"><div class="cj-top"><span class="cj-title">${esc(title)}${epBadge}</span><button class="cj-close" data-close>×</button></div><video class="cj-video" playsinline></video><iframe class="cj-iframe" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe><div class="cj-scrim"></div><div class="cj-center"><button class="cj-big-play" aria-label="Play">▶</button></div><div class="cj-bottom"><div class="cj-progress"><input type="range" min="0" max="100" value="0" aria-label="Seek"><span class="cj-buffer"></span></div><div class="cj-controls"><button data-cj-play>▶</button><span class="cj-time">0:00 / 0:00</span><button data-cj-mute>⌕</button><input class="cj-volume" type="range" min="0" max="1" step=".05" value="1" aria-label="Volume"><span class="cj-grow"></span><button data-cj-subs>CC</button><button data-cj-sources>Servers</button><button data-cj-fullscreen>⛶</button></div></div><aside class="cj-panel"><div class="cj-panel-head"><b data-cj-panel-title>Servers</b><button data-cj-sources>×</button></div><div class="cj-server-list"></div></aside></div>`;
  const root = slot.firstElementChild, video = root.querySelector('video'), iframe = root.querySelector('.cj-iframe'), list = root.querySelector('.cj-server-list'), seek = root.querySelector('.cj-progress input'), time = root.querySelector('.cj-time');
  // Player Servers is always available, unlock or not - load it immediately
  // so there's something playable right away, exactly like ark-theater-play-
  // web's #player-frame iframe, which defaults to vidsrc-sh on page load
  // rather than waiting on a Scraper Sources unlock.
  iframe.src = playerSourceUrl('vidsrc-sh', kind, id, s, e);
  root.classList.add('showing-iframe');
  activePlayback = { root, video, hls: null, links: [], failures: [], activeLink: null, token, kind, id, season: s, episode: e, playerSource: 'vidsrc-sh', providersSettled: false };
  activePlayback.detail = detail;
  /* Continue Watching: record the start (re-orders the watchlist in every
     linked app) and resume/save this movie or episode's position. */
  const progressMeta = {
    mediaType: kind, id: Number(id), title, posterPath: detail?.poster_path ?? null, backdropPath: detail?.backdrop_path ?? null,
    voteAverage: detail?.vote_average ?? null, releaseDate: detail?.release_date || detail?.first_air_date || null,
    season: kind === 'tv' ? s : null, episode: kind === 'tv' ? e : null,
  };
  WatchProgress.record(progressMeta);
  activePlayback.stopProgress = WatchProgress.track(video, () => progressMeta);

  /* ---- ArkPlayer for Scraper Sources (same chrome as ark-theater-play-web
     and ARKTheater's "new player (beta)"): wraps the <video> whenever a
     scraper link plays; iframe Player Servers keep the cinejoy chrome. ---- */
  const arkMeta = (() => {
    const d = detail || {};
    const runtimeNum = kind === 'tv' ? (d.episode_run_time || [])[0] : d.runtime;
    const h = runtimeNum ? Math.floor(runtimeNum / 60) : 0, m = runtimeNum ? runtimeNum % 60 : 0;
    return {
      title: esc(title),
      eyebrow: kind === 'tv' ? `TV Show · S${s} E${e}` : 'Movie',
      year: (d.release_date || d.first_air_date || '').slice(0, 4) || null,
      runtimeLabel: runtimeNum ? (h ? `${h}h ${m}m` : `${m}m`) : null,
      rating: d.vote_average ? d.vote_average.toFixed(1) : null,
      genresLabel: (d.genres || []).slice(0, 3).map(g => esc(g.name)).join(', ') || null,
      overview: d.overview ? esc(d.overview) : null,
      onBack: () => closeOverlays(),
    };
  })();
  logoFor(kind, id).then(url => { if (url) arkMeta.logoUrl = url; }).catch(() => {});
  // Some providers serve raw SRT labelled as VTT; <track> only parses WebVTT.
  const srtToVtt = text => /^\uFEFF?WEBVTT/i.test(text.trim()) ? text
    : `WEBVTT\n\n${text.replace(/\r+/g, '').replace(/^\d+\s*$/gm, '').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2').trim()}\n`;
  const assignTrackSrc = (trackEl, url) => {
    fetch(url).then(r => r.text())
      .then(text => { trackEl.src = URL.createObjectURL(new Blob([srtToVtt(text)], { type: 'text/vtt' })); })
      .catch(() => { trackEl.src = url; });
  };
  const destroyArk = () => {
    try { activePlayback?.ark?.destroy(); } catch {}
    if (activePlayback) activePlayback.ark = null;
    root.classList.remove('ark-mode');
  };
  const selectSubtitleIndex = (link, index) => {
    [...video.textTracks].forEach((t, i) => { t.mode = i === index ? 'showing' : 'disabled'; });
    activePlayback?.ark?.setSubtitles(
      (link?.subtitles || []).map((sub, i) => ({ ...sub, active: i === index })),
      next => selectSubtitleIndex(link, next === null || next === undefined ? -1 : next)
    );
  };
  const addExternalSubtitle = (link, sub) => {
    const t = document.createElement('track');
    t.kind = 'subtitles'; t.label = sub.display || sub.label || 'Subtitle';
    video.append(t); assignTrackSrc(t, sub.url);
    link.subtitles = [...(link.subtitles || []), { file: sub.url, label: t.label }];
    selectSubtitleIndex(link, video.textTracks.length - 1);
  };
  /* ArkPlayer menus follow ARKTheater's Android beta player: Server lists
     each provider once (plus the embed Player Servers), Quality picks among
     that provider's links with the same audio, Audio picks among its
     languages. The cinejoy Servers panel still lists every link. */
  const audioOf = link => ArkPlayer.audioLabelForLink(link);
  const qualityOf = link => link?.quality || 'Auto';
  const providerLinks = name => activePlayback.links.filter(l => l.providerName === name);
  const playLink = link => { select(link, null); if (list.dataset.mode !== 'subtitles') renderSources(); };
  const syncArkQuality = () => {
    const ark = activePlayback?.ark; if (!ark) return;
    const current = activePlayback.activeLink, hls = activePlayback.hls;
    const sameAudio = current ? providerLinks(current.providerName).filter(l => audioOf(l) === audioOf(current)) : [];
    const qualities = [...new Set(sameAudio.map(qualityOf))];
    if (qualities.length > 1) {
      ark.setQualityLevels(
        qualities.map((q, index) => ({ index, label: esc(q), active: q === qualityOf(current) })),
        index => { const next = sameAudio.find(l => qualityOf(l) === qualities[index]); if (next && next !== activePlayback.activeLink) playLink(next); },
        { auto: false }
      );
      return;
    }
    const levels = activePlayback.hlsLevels || [];
    if (hls && levels.length > 1) {
      const selectLevel = levelIndex => {
        hls.currentLevel = levelIndex;
        ark.setQualityLevels(levels.map(l => ({ ...l, active: l.index === levelIndex })), selectLevel);
      };
      selectLevel(hls.currentLevel);
      return;
    }
    ark.setQualityLevels(null, null);
  };
  const syncArkAudio = () => {
    const ark = activePlayback?.ark; if (!ark) return;
    const current = activePlayback.activeLink, hls = activePlayback.hls;
    const siblings = current ? providerLinks(current.providerName) : [];
    const labels = [...new Set(siblings.map(audioOf))];
    if (labels.length > 1) {
      ark.setAudioTracks(
        labels.map((label, index) => ({ index, label: esc(label), active: label === audioOf(current) })),
        index => {
          const options = siblings.filter(l => audioOf(l) === labels[index]);
          const next = options.find(l => qualityOf(l) === qualityOf(activePlayback.activeLink)) || options[0];
          if (next && next !== activePlayback.activeLink) playLink(next);
        }
      );
      return;
    }
    if (!hls || !hls.audioTracks || hls.audioTracks.length < 2) { ark.setAudioTracks(null, null); return; }
    ark.setAudioTracks(
      hls.audioTracks.map((t, index) => ({ index, label: esc(t.name || t.lang || `Track ${index + 1}`), active: index === hls.audioTrack })),
      index => { hls.audioTrack = index; syncArkAudio(); }
    );
  };
  const syncArkServers = () => {
    const ark = activePlayback?.ark; if (!ark) return;
    const current = activePlayback.activeLink;
    const providers = [...new Set(activePlayback.links.map(l => l.providerName))];
    const servers = providers.map(name => ({ id: 'provider:' + name, label: esc(name || 'Source'), active: name === current?.providerName }))
      .concat(PLAYER_SOURCES.map(src => ({ id: 'embed:' + src.id, label: esc(`Embed · ${src.label}`), active: false })));
    ark.setServers(servers, sid => {
      if (sid.startsWith('embed:')) {
        const src = PLAYER_SOURCES.find(x => 'embed:' + x.id === sid);
        if (src) selectPlayerSource(src, null);
        return;
      }
      const name = sid.slice('provider:'.length);
      if (name === activePlayback.activeLink?.providerName) return;
      const links = providerLinks(name), cur = activePlayback.activeLink;
      const next = links.find(l => cur && audioOf(l) === audioOf(cur) && qualityOf(l) === qualityOf(cur))
        || links.find(l => cur && audioOf(l) === audioOf(cur)) || links[0];
      if (next) playLink(next);
    });
    syncArkQuality();
    syncArkAudio();
  };
  activePlayback.onHlsAudio = hls => { if (hls === activePlayback?.hls) syncArkAudio(); };
  activePlayback.onHlsReady = (hls, data) => {
    if (hls !== activePlayback?.hls) return;
    activePlayback.hlsLevels = (data.levels || []).map((l, index) => ({
      index, sortKey: l.height || l.bitrate || 0,
      label: l.height ? `${l.height}p` : `${Math.round(l.bitrate / 1000)} kbps`,
    })).sort((x, y) => y.sortKey - x.sortKey);
    syncArkQuality();
    syncArkAudio();
  };
  const attachArk = link => {
    const ark = ArkPlayer.attach(video, arkMeta);
    activePlayback.ark = ark;
    activePlayback.hlsLevels = [];
    root.classList.add('ark-mode');
    selectSubtitleIndex(link, link.subtitles?.length ? 0 : -1);
    syncArkServers();
    ark.setSubtitleSearch(
      () => scraperSubtitles(token, { id, kind, season: activePlayback.season, episode: activePlayback.episode }),
      sub => addExternalSubtitle(link, sub)
    );
  };

  const setPlaying = () => root.classList.toggle('is-playing', !video.paused);
  root.querySelectorAll('[data-cj-play],.cj-big-play').forEach(b => b.onclick = () => video.paused ? video.play() : video.pause());
  root.querySelectorAll('[data-cj-sources]').forEach(b => b.onclick = () => {
    if (list.dataset.mode === 'subtitles') renderSources();
    root.classList.toggle('panel-open');
  });
  root.querySelector('[data-cj-fullscreen]').onclick = () => root.requestFullscreen?.();
  root.querySelector('[data-cj-mute]').onclick = () => { video.muted = !video.muted; };
  root.querySelector('.cj-volume').oninput = e => { video.volume = e.target.value; video.muted = false; };
  video.onplay = video.onpause = setPlaying;
  video.ontimeupdate = () => { seek.value = video.duration ? video.currentTime / video.duration * 100 : 0; time.textContent = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`; };
  seek.oninput = () => { if (video.duration) video.currentTime = video.duration * seek.value / 100; };
  const select = async (link, button) => {
    root.querySelectorAll('.cj-server').forEach(x => x.classList.toggle('active', x === button));
    root.querySelectorAll('.cj-chip').forEach(x => x.classList.remove('active'));
    activePlayback.playerSource = null; iframe.src = 'about:blank'; root.classList.remove('showing-iframe');
    activePlayback.activeLink = link; activePlayback.hls?.destroy(); activePlayback.hls = null; video.replaceChildren();
    destroyArk();
    for (const [i, sub] of (link.subtitles || []).entries()) { const t = document.createElement('track'); t.kind = 'subtitles'; t.label = sub.label || 'Subtitle'; t.default = i === 0; video.append(t); assignTrackSrc(t, sub.file); }
    attachArk(link);
    try { link.isM3U8 ? await loadHls(video, link.url) : (video.src = link.url); await video.play(); root.classList.remove('panel-open'); }
    catch (e) { list.querySelector('.cj-panel-state')?.replaceChildren(document.createTextNode(e.message)); }
  };
  const sourceButton = link => {
    const b = document.createElement('button'); b.className = 'cj-server' + (activePlayback.activeLink === link ? ' active' : '');
    b.innerHTML = `<span><b>${esc(link.providerName)}</b><small>${esc(link.server || 'Server')}${link.quality ? ' · ' + esc(link.quality) : ''}</small></span><em>${esc(link.quality || 'HD')}</em>`;
    b.onclick = () => select(link, b); return b;
  };
  // Player Servers never needs the unlock code - mirrors ark-theater-play-
  // web, where "Scraper Sources" (gated) and "Player Servers" (public
  // iframe embeds) are two independent chip rows, not one gated list.
  const selectPlayerSource = (source, button) => {
    destroyArk();
    root.querySelectorAll('.cj-chip').forEach(x => x.classList.toggle('active', x === button));
    root.querySelectorAll('.cj-server').forEach(x => x.classList.remove('active'));
    activePlayback.playerSource = source.id; activePlayback.activeLink = null;
    activePlayback.hls?.destroy(); activePlayback.hls = null; video.pause(); video.removeAttribute('src'); video.load();
    iframe.src = playerSourceUrl(source.id, kind, id, activePlayback.season, activePlayback.episode);
    root.classList.add('showing-iframe');
    root.classList.remove('panel-open');
  };
  const playerSourcesSection = () => {
    const wrap = document.createElement('div');
    wrap.innerHTML = '<div class="cj-divider">Player Servers</div><div class="cj-chip-row"></div>';
    const row = wrap.querySelector('.cj-chip-row');
    PLAYER_SOURCES.forEach(source => {
      const b = document.createElement('button');
      b.className = 'cj-chip' + (activePlayback.playerSource === source.id ? ' active' : '');
      b.textContent = source.label;
      b.onclick = () => selectPlayerSource(source, b);
      row.append(b);
    });
    return wrap;
  };
  const renderSources = () => {
    list.dataset.mode = 'sources'; root.querySelector('[data-cj-panel-title]').textContent = 'Servers'; list.replaceChildren();
    list.append(el('<div class="cj-divider">Scraper Sources</div>'));
    if (!activePlayback.links.length) {
      list.append(el(`<div class="cj-panel-state">${activePlayback.providersSettled ? 'No sources were returned for this title.' : 'Finding sources…'}</div>`));
    } else {
      activePlayback.links.forEach(link => list.append(sourceButton(link)));
      if (activePlayback.failures.length) {
        const note = document.createElement('div'); note.className = 'cj-source-note'; note.textContent = `${activePlayback.failures.length} provider${activePlayback.failures.length === 1 ? '' : 's'} returned no playable source.`; list.append(note);
      }
    }
    if (!token) list.append(playerSourcesSection());
  };
  const add = link => {
    activePlayback.links.push(link); renderSources(); syncArkServers();
    if (activePlayback.links.length === 1) select(link, list.querySelector('.cj-server'));
  };
  root.querySelector('[data-cj-subs]').onclick = async () => {
    root.classList.add('panel-open');
    root.querySelector('[data-cj-panel-title]').textContent = 'Subtitles';
    list.dataset.mode = 'subtitles';
    if (!activePlayback.activeLink) { list.innerHTML = '<div class="cj-panel-state">Select a server before searching subtitles.</div>'; return; }
    list.innerHTML = '<div class="cj-panel-state">Searching subtitles…</div>';
    try {
      const subs = await scraperSubtitles(token, { id, kind, season: activePlayback.season, episode: activePlayback.episode });
      if (!subs.length) { list.innerHTML = '<div class="cj-panel-state">No subtitles found.</div>'; return; }
      list.replaceChildren();
      subs.forEach(sub => {
        const b = document.createElement('button'); b.className = 'cj-server'; b.innerHTML = `<span><b>${esc(sub.display || sub.label || 'Subtitle')}</b><small>${esc(sub.language || 'External subtitle')}</small></span><em>CC</em>`;
        b.onclick = () => {
          const track = document.createElement('track'); track.kind = 'subtitles'; track.src = sub.url; track.label = sub.display || sub.label || 'Subtitle'; track.default = true; video.append(track);
          for (const t of video.textTracks) t.mode = 'disabled';
          track.track.mode = 'showing'; b.classList.add('active');
        }; list.append(b);
      });
    } catch (e) { list.innerHTML = `<div class="cj-panel-state">${esc(e.message)}</div>`; }
  };
  if (!token) {
    list.innerHTML = '<div class="cj-divider">Scraper Sources</div><form class="cj-unlock"><b>Unlock playback</b><small>Enter the four-digit code from your configured source service.</small><input inputmode="numeric" maxlength="4" pattern="\\d{4}" placeholder="••••"><button>Unlock</button><p></p></form>';
    list.querySelector('form').onsubmit = async evt => { evt.preventDefault(); const form = evt.currentTarget, code = form.querySelector('input').value; try { await unlockPlayback(code); await startCinejoyPlayer(kind, id, title, activePlayback.season, activePlayback.episode, activePlayback.detail); } catch (x) { form.querySelector('p').textContent = x.message; } };
    list.append(playerSourcesSection());
    return;
  }
  try {
    const providers = await streamProviders(token);
    await Promise.all(providers.map(p => providerStream(token, { kind, id, provider: p, season: activePlayback.season, episode: activePlayback.episode })
      .then(links => links.forEach(add))
      .catch(() => activePlayback.failures.push(p.name || p.id))));
    activePlayback.providersSettled = true;
    renderSources();
  } catch (e) {
    activePlayback.providersSettled = true;
    list.innerHTML = `<div class="cj-panel-state">${esc(e.message)}</div>`;
  }
}
async function play(kind, id, season, episode) {
  if (kind === 'tv' && !season) {
    const cw = WatchProgress.get('tv', id);
    if (cw) { season = cw.season; episode = cw.episode; }
  }
  $('#player-overlay').hidden = false;
  $('#player-slot').innerHTML = '<div class="player-empty skeleton"></div>';
  const detail = await api(`/${kind}/${id}`).catch(() => ({ title: 'Now playing' }));
  await startCinejoyPlayer(kind, id, titleOf(detail), season, episode, detail);
}
function closeOverlays() {
  try { activePlayback?.stopProgress?.(); } catch {}
  try { activePlayback?.ark?.destroy(); } catch {}
  activePlayback?.hls?.destroy(); activePlayback = null;
  document.querySelectorAll('.overlay').forEach(o => o.hidden = true);
  $('#player-slot').innerHTML = '';
  $('#detail-slot').innerHTML = '';
  document.body.classList.remove('modal-open');
}

/* ---------- search ---------- */
let searchTimer, searchResults = [];
$('#search-lang-select').innerHTML = ARK_LANGUAGES.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('');
function openSearch() {
  $('#search-overlay').hidden = false;
  const inp = $('#search-input');
  inp.focus(); inp.select();
}
function drawSearchResults() {
  const lang = $('#search-lang-select').value;
  const r = lang ? searchResults.filter(x => x.original_language === lang) : searchResults;
  $('#search-results').innerHTML = r.map(card).join('') || '<p class="empty">No results.</p>';
}
$('#search-input').addEventListener('input', e => {
  clearTimeout(searchTimer);
  const q = e.target.value.trim();
  searchTimer = setTimeout(async () => {
    if (!q) { searchResults = []; $('#search-results').innerHTML = ''; return; }
    const d = await api('/search/multi', { query: q, include_adult: false });
    searchResults = d.results.filter(x => (x.media_type === 'movie' || x.media_type === 'tv') && x.poster_path);
    remember(searchResults);
    drawSearchResults();
  }, 280);
});
$('#search-lang-select').addEventListener('change', drawSearchResults);

/* ---------- settings: cinejoy layout + cinejoy options + ARK Play options ---------- */
const SICON = {
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  palette: '<svg viewBox="0 0 24 24"><path d="M12 22a10 10 0 1 1 10-10c0 2.8-2.2 4-4 4h-2a2 2 0 0 0-1.5 3.3A1.7 1.7 0 0 1 12 22z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="12" cy="7" r="1"/><circle cx="16.5" cy="10.5" r="1"/></svg>',
  type: '<svg viewBox="0 0 24 24"><path d="M4 7V4h16v3M9 20h6M12 4v16"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="m6 4 14 8-14 8z"/></svg>',
  db: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
};
const REGIONS = [['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['CA', 'Canada'], ['AU', 'Australia']];

function pageSettings() {
  const p = prefs(), s = settings();
  const curFont = localStorage.getItem('ark_font') || 'Inter';
  const curAccent = localStorage.getItem('ark_accent') || '';
  const curTextColor = localStorage.getItem('ark_text_color') || '';
  const srow = (title, sub, control, cls = '') => `<div class="srow ${cls}"><div class="srow-text"><b>${title}</b><span>${sub}</span></div><div class="srow-ctl">${control}</div></div>`;
  const seg = (key, opts) => `<div class="seg" data-pref="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${p[key] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const tog = key => `<button class="toggle ${p[key] ? 'on' : ''}" data-toggle="${key}" role="switch" aria-checked="${!!p[key]}"><span></span></button>`;
  const swatch = t => `<span class="tswatch" style="background:linear-gradient(90deg,${t.a} 50%,${t.b} 50%)"></span>`;
  const curTheme = p.theme === 'custom' ? { name: 'Custom', a: p.customColor, b: p.customColor } : (THEMES.find(t => t.id === p.theme) || THEMES[0]);
  const tabs = [['account', 'Account', SICON.user], ['appearance', 'Appearance', SICON.palette], ['font', 'Font & Accent', SICON.type], ['playback', 'Playback', SICON.play], ['data', 'Data', SICON.db]];

  app.innerHTML = `<section class="settings-wrap">
    <div class="settings-title"><button class="icon-btn back-btn" onclick="history.length>1?history.back():location.hash='#/'" aria-label="Back">${SICON.back}</button>${SICON.gear}<h1>Settings</h1></div>
    <nav class="stabs scrollbar-hide">${tabs.map(([id, l, ic], i) => `<button data-tab="${id}" class="${i ? '' : 'on'}">${ic}${l}</button>`).join('')}</nav>

    <div class="scard" id="sec-account"><div class="scard-head"><h2>Account</h2><p>Sync your watchlist across devices with ARK Theater's shared library.</p></div>
      ${srow(SharedWatchlist.isLinked() ? 'Linked to shared library' : 'Not linked', SharedWatchlist.isLinked() ? 'This browser shares its list with your paired devices.' : 'Create a pairing code here, or join one from ARK Theater.', '')}
      <div class="srow column"><div class="share-actions" id="sw-body"></div><div class="share-status" id="sw-status"></div></div>
      ${srow('Scraper Sources', 'Enter the four-digit code from ARKTheater\'s Settings → ArkPlay unlock code to enable scraper playback here (separate from Player Servers, which never need a code).', '')}
      <div class="srow column"><div class="share-actions" id="unlock-body"></div><div class="share-status" id="unlock-status"></div></div>
    </div>

    <div class="scard" id="sec-appearance"><div class="scard-head"><h2>Appearance</h2><p>Change the look of the site to suit your needs.</p></div>
      ${srow('Theme', 'Pick a color palette for the entire interface.', `<div class="tpick"><button class="tpick-btn" id="tpick-btn">${swatch(curTheme)}<span>${esc(curTheme.name)}</span>${SICON.chev}</button>
        <div class="tmenu" id="tmenu" hidden>
          <label class="titem custom"><span class="tplus">${SICON.plus}</span><span>Custom</span><input type="color" id="tcustom" value="${esc(p.customColor)}"></label>
          <div class="tsep"></div>
          ${THEMES.map(t => `<button class="titem" data-theme="${t.id}">${swatch(t)}<span>${t.name}</span>${p.theme === t.id ? SICON.check : ''}</button>`).join('')}
        </div></div>`)}
      ${srow('Episode View Style', 'Choose how episodes appear on series pages.', seg('episodeView', [['carousel', 'Carousel'], ['grid', 'Grid']]))}
      ${srow('Detail View Type', 'Pick between a full page or a compact modal.', seg('detailView', [['page', 'Page'], ['modal', 'Modal']]))}
      ${srow('Use Image Logos', 'Display movie and series titles as image logos.', tog('imageLogos'))}
      ${srow('Spoiler-Free Mode', 'Hide information about episodes.', tog('spoilerFree'))}
      ${srow('Reduce Motion', 'Reduce effects and stop the hero carousel from auto-advancing.', tog('reduceMotion'))}
    </div>

    <div class="scard" id="sec-font"><div class="scard-head"><h2>App Font</h2><p>From ARK Play — applies to the whole interface.</p></div>
      <div class="font-grid">${ARK_FONTS.map(f => `<button class="font-option${f.family === curFont ? ' active' : ''}" data-font="${esc(f.family)}" style="font-family:'${esc(f.family)}',sans-serif"><span class="fname">${esc(f.label)}</span><span class="fdesc">${esc(f.desc)}</span></button>`).join('')}</div>
      <div class="scard-head" style="margin-top:28px"><h2>Accent Color</h2><p>From ARK Play — tints the logo, Top 10 numerals, slide progress and saved state.</p></div>
      <div class="accent-grid"><button class="accent-swatch${curAccent ? '' : ' active'}" data-accent="" aria-label="Default" title="Default" style="background:linear-gradient(135deg,#e6ffd0,#95ff50 45%,#5fc41f 75%,#2e6b0b)"></button>${ARK_ACCENTS.map(a => `<button class="accent-swatch${a.id === curAccent ? ' active' : ''}" data-accent="${a.id}" aria-label="${esc(a.name)}" title="${esc(a.name)}" style="background:linear-gradient(135deg,${a.c1},${a.c2} 45%,${a.c3} 75%,${a.c4})"></button>`).join('')}</div>
      <div class="scard-head" style="margin-top:28px"><h2>Text Color</h2><p>From ARK Play — changes the default reading color used across the interface.</p></div>
      <div class="accent-grid"><button class="accent-swatch${curTextColor ? '' : ' active'}" data-text-color="" aria-label="Default" title="Default" style="background:#ffffff"></button>${ARK_TEXT_COLORS.map(t => `<button class="accent-swatch${t.id === curTextColor ? ' active' : ''}" data-text-color="${t.id}" aria-label="${esc(t.name)}" title="${esc(t.name)}" style="background:${t.c}"></button>`).join('')}</div>
    </div>

    <div class="scard" id="sec-data"><div class="scard-head"><h2>Data</h2><p>Metadata source and region (from ARK Play).</p></div>
      <div class="srow column"><div class="srow-text"><b>TMDB API Key</b><span>Used to fetch movie &amp; TV metadata. Stored only in this browser. Leave empty to use the built-in key.</span></div>
        <div class="set-inline"><input id="set-key" class="set-input" placeholder="TMDB API Key (v3)" autocomplete="off" value="${esc(localStorage.getItem('ark_tmdb_key') || '')}"><button class="btn-primary sm" id="set-key-save">Save Key</button></div><div class="share-status" id="key-status"></div></div>
      ${srow('Streaming Region', 'Country for “Where to watch” and Browse by Provider.', `<div class="set-inline"><select class="season-select" id="set-region">${REGIONS.map(([v, l]) => `<option value="${v}" ${s.region === v ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn-primary sm" id="set-region-save">Save</button></div>`)}
    </div>
    <p class="attrib settings-foot">Metadata from TMDB · availability from JustWatch. This site does not host or stream any titles.</p>
  </section>`;

  /* tabs scroll to their section + scrollspy */
  const tabBtns = [...app.querySelectorAll('.stabs button')];
  tabBtns.forEach(b => b.onclick = () => { const el = $('#sec-' + b.dataset.tab); window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 150, behavior: prefs().reduceMotion ? 'auto' : 'smooth' }); });
  const spy = () => { if (!$('.stabs')) return window.removeEventListener('scroll', spy); let cur = tabBtns[0]; tabBtns.forEach(b => { if ($('#sec-' + b.dataset.tab).getBoundingClientRect().top < 220) cur = b; }); tabBtns.forEach(b => b.classList.toggle('on', b === cur)); };
  window.addEventListener('scroll', spy, { passive: true });

  /* appearance */
  app.querySelectorAll('.seg').forEach(g => g.onclick = e => { const b = e.target.closest('button'); if (!b) return; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); setPref(g.dataset.pref, b.dataset.v); });
  app.querySelectorAll('[data-toggle]').forEach(t => t.onclick = () => { const on = !t.classList.contains('on'); t.classList.toggle('on', on); t.setAttribute('aria-checked', on); setPref(t.dataset.toggle, on); });
  const menu = $('#tmenu');
  $('#tpick-btn').onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; };
  document.addEventListener('click', function closeT(e) { if (!document.body.contains(menu)) return document.removeEventListener('click', closeT); if (!e.target.closest('.tpick')) menu.hidden = true; });
  menu.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => { setPref('theme', b.dataset.theme); pageSettingsKeepScroll(); });
  $('#tcustom').oninput = e => { store.set('cj_prefs', { ...store.get('cj_prefs', {}), theme: 'custom', customColor: e.target.value }); applyPrefs(); };
  $('#tcustom').onchange = () => pageSettingsKeepScroll();

  /* ARK font + accent */
  app.querySelectorAll('[data-font]').forEach(o => o.onclick = () => { applyArkFont(o.dataset.font); app.querySelectorAll('[data-font]').forEach(x => x.classList.remove('active')); o.classList.add('active'); });
  app.querySelectorAll('[data-accent]').forEach(o => o.onclick = () => {
    if (o.dataset.accent) applyArkAccent(o.dataset.accent);
    else { ['--gold-1', '--gold-2', '--gold-3', '--gold-4'].forEach(v => document.documentElement.style.removeProperty(v)); try { localStorage.removeItem('ark_accent'); } catch {} }
    app.querySelectorAll('[data-accent]').forEach(x => x.classList.remove('active')); o.classList.add('active');
  });
  app.querySelectorAll('[data-text-color]').forEach(o => o.onclick = () => {
    applyArkTextColor(o.dataset.textColor);
    app.querySelectorAll('[data-text-color]').forEach(x => x.classList.remove('active')); o.classList.add('active');
  });

  /* data */
  $('#set-key-save').onclick = () => {
    const v = $('#set-key').value.trim();
    try { v ? localStorage.setItem('ark_tmdb_key', v) : localStorage.removeItem('ark_tmdb_key'); } catch {}
    cache.clear();
    api('/configuration').then(() => { $('#key-status').textContent = v ? 'API key saved and verified.' : 'Using built-in key.'; $('#key-status').classList.remove('err'); })
      .catch(e => { $('#key-status').textContent = e.message; $('#key-status').classList.add('err'); });
  };
  $('#set-region-save').onclick = () => {
    const r = $('#set-region').value;
    store.set('ark_region', r); cache.clear(); $('#set-region-save').textContent = 'Saved ✓'; setTimeout(() => { const b = $('#set-region-save'); if (b) b.textContent = 'Save'; }, 1500);
  };
  drawShare();
  drawUnlock();
}
function pageSettingsKeepScroll() { const y = scrollY; pageSettings(); window.scrollTo(0, y); }

/* ---------- global events ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-action],[data-play],[data-list],[data-close],.arrow');
  if (!t) { if (e.target.classList.contains('overlay')) closeOverlays(); return; }
  if (t.dataset.action === 'search') openSearch();
  else if (t.dataset.action === 'settings') location.hash = '#/settings';
  else if (t.dataset.action === 'more') $('#more-overlay').hidden = false;
  else if (t.dataset.close != null) closeOverlays();
  else if (t.dataset.play) { const [k, id, s, ep] = t.dataset.play.split(':'); play(k, id, s, ep); }
  else if (t.dataset.list) {
    const x = itemIndex.get(t.dataset.list); if (!x) return;
    const added = toggleList(x);
    t.classList.toggle('saved', added); t.innerHTML = added ? ICON.check : ICON.plus;
  } else if (t.classList.contains('arrow')) {
    const tr = t.parentElement.querySelector('.track');
    tr.scrollBy({ left: (t.classList.contains('l') ? -1 : 1) * tr.clientWidth * 0.8 });
  }
});
document.addEventListener('click', e => {
  const c = e.target.closest('a.card');
  if (c && prefs().detailView === 'modal') {
    const m = c.getAttribute('href').match(/^#\/(movie|series)\/(\d+)/);
    if (m) { e.preventDefault(); openDetailModal(m[1] === 'series' ? 'tv' : 'movie', m[2]); return; }
  }
  if (e.target.closest('#search-results .card')) closeOverlays();
});
async function openDetailModal(kind, id) {
  $('#search-overlay').hidden = true;
  const o = $('#detail-overlay'), slot = $('#detail-slot');
  o.hidden = false; document.body.classList.add('modal-open'); o.scrollTop = 0;
  slot.innerHTML = '<div class="hero skeleton"></div>';
  try { await pageDetail(kind, id, slot); } catch (err) { slot.innerHTML = `<section class="page"><h1>Something went wrong</h1><p class="sub">${esc(err.message)}</p></section>`; }
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeOverlays();
  if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); openSearch(); }
});

/* ---------- nav pill ---------- */
function updateNav(section) {
  document.querySelectorAll('[data-route]').forEach(a => a.classList.toggle('active', a.dataset.route === section));
  const active = document.querySelector('.desktop-nav .nav-item.active'), pill = $('#nav-pill');
  if (active) { pill.style.opacity = 1; pill.style.width = active.offsetWidth + 'px'; pill.style.transform = `translate3d(${active.offsetLeft}px,0,0)`; }
  else pill.style.opacity = 0;
}
window.addEventListener('resize', () => updateNav(document.querySelector('[data-route].active')?.dataset.route ?? null));

/* ---------- router ---------- */
async function route() {
  clearInterval(heroTimer);
  if (listCleanup) { listCleanup(); listCleanup = null; }
  if (creditsCleanup) { creditsCleanup(); creditsCleanup = null; }
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const [a, b, c] = parts;
  const section = !a ? '' : a === 'movie' ? 'movies' : ['movies', 'series', 'lists', 'live', 'credits'].includes(a) ? a : null;
  updateNav(section);
  window.scrollTo(0, 0);
  app.innerHTML = '<div class="hero skeleton"></div>';
  try {
    const id = (b || '').split('-')[0];
    if (!a) await pageHome();
    else if (a === 'movies') await pageBrowse('movie');
    else if (a === 'series' && !b) await pageBrowse('tv');
    else if (a === 'lists') pageList();
    else if (a === 'live') pageLiveTv();
    else if (a === 'credits') pageCredits();
    else if (a === 'settings') pageSettings();
    else if (a === 'movie' && id) await pageDetail('movie', id);
    else if (a === 'series' && id) await pageDetail('tv', id);
    else if (a === 'provider' && id) await pageProvider(id);
    else if (a === 'person' && id) await pagePerson(id);
    else if (a === 'category' && b && c) await pageBrowse(b, { endpoint: `/${c === 'trending' ? 'trending/' + b + '/week' : b + '/' + c}`, title: `${c === 'trending' ? 'Trending' : 'Top Rated'} ${b === 'tv' ? 'Shows' : 'Movies'}`, sub: ' ', provider: 'x' });
    else app.innerHTML = '<section class="page"><h1>Not found</h1><p class="sub">This page doesn’t exist.</p></section>';
  } catch (err) {
    app.innerHTML = `<section class="page"><h1>Something went wrong</h1><p class="sub">${esc(err.message)}</p></section>`;
  }
}
initArkFont();
initArkAccent();
initArkTextColor();
window.addEventListener('hashchange', route);
route();

/* Shared-watchlist: local adds/removes push immediately (Watchlist.add/remove);
   this poll only picks up changes made on other linked devices. */
const pollShared = () => SharedWatchlist.isLinked() && SharedWatchlist.pullSync().catch(() => {});
pollShared();
setInterval(pollShared, 15000);
/* keep any visible +/✓ buttons in sync when the list changes from elsewhere */
document.addEventListener('ark:watchlist-changed', () => {
  document.querySelectorAll('[data-list]').forEach(b => { const x = itemIndex.get(b.dataset.list); if (!x) return; const on = inList(x); b.classList.toggle('saved', on); b.innerHTML = on ? ICON.check : ICON.plus; });
});
