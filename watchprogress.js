/* Continue Watching + resume positions, modeled on ARKTheater's
   RecentlyWatchedService + PlaybackPositionService (same rules: positions
   under 10s are not worth saving, 95%+ counts as finished and drops the
   title, entries older than 120 days are pruned, 20 titles max).

   One entry per movie, and per show (the episode you were last on) - so
   the Continue Watching row shows "S2 E5 · 23m left" and resumes that
   episode instead of listing every episode separately.

   Starting playback also marks the title as watched on the watchlist
   (Watchlist.markWatched), which is what re-orders "Recently Added" in all
   three apps when the shared watchlist is linked. */

const WatchProgress = (() => {
  const KEY = 'ark_continue_watching_v1';
  const MAX = 20;
  const MIN_SAVEABLE = 10;          // seconds
  const FINISHED = 0.95;            // fraction of duration
  const MAX_AGE = 120 * 86400000;   // ms

  const titleKey = (mediaType, id) => `${mediaType}:${id}`;

  function read() {
    try {
      const list = JSON.parse(localStorage.getItem(KEY)) || [];
      const cutoff = Date.now() - MAX_AGE;
      return list.filter(e => e && e.updatedAt > cutoff);
    } catch { return []; }
  }

  function write(list, { silent = false } = {}) {
    list.sort((a, b) => b.updatedAt - a.updatedAt);
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); } catch { /* storage full/blocked */ }
    if (!silent) document.dispatchEvent(new CustomEvent('ark:continue-watching-changed'));
  }

  /** Newest first. */
  function all() { return read().sort((a, b) => b.updatedAt - a.updatedAt); }

  function get(mediaType, id) {
    return read().find(e => e.key === titleKey(mediaType, Number(id))) || null;
  }

  /** Saved position (seconds) for exactly this movie / episode, or 0. */
  function resumePosition(mediaType, id, season, episode) {
    const e = get(mediaType, id);
    if (!e || !e.position || e.position < MIN_SAVEABLE) return 0;
    if (mediaType === 'tv' && (e.season !== Number(season) || e.episode !== Number(episode))) return 0;
    return e.position;
  }

  function upsert(meta, patch, opts) {
    const list = read();
    const key = titleKey(meta.mediaType, Number(meta.id));
    const index = list.findIndex(e => e.key === key);
    const prev = index >= 0 ? list[index] : {};
    const sameEpisode = meta.mediaType !== 'tv'
      || (prev.season === Number(meta.season) && prev.episode === Number(meta.episode));
    const next = {
      key,
      mediaType: meta.mediaType,
      id: Number(meta.id),
      title: meta.title ?? prev.title ?? 'Untitled',
      posterPath: meta.posterPath ?? prev.posterPath ?? null,
      backdropPath: meta.backdropPath ?? prev.backdropPath ?? null,
      voteAverage: meta.voteAverage ?? prev.voteAverage ?? null,
      releaseDate: meta.releaseDate ?? prev.releaseDate ?? null,
      season: meta.mediaType === 'tv' ? Number(meta.season) || 1 : null,
      episode: meta.mediaType === 'tv' ? Number(meta.episode) || 1 : null,
      episodeName: meta.episodeName ?? (sameEpisode ? prev.episodeName : null) ?? null,
      position: sameEpisode ? prev.position || 0 : 0,
      duration: sameEpisode ? prev.duration || 0 : 0,
      updatedAt: Date.now(),
      ...patch,
    };
    if (index >= 0) list.splice(index, 1);
    list.push(next);
    write(list, opts);
    return next;
  }

  /** Call when playback of a title starts (any source, embed or native). */
  function record(meta) {
    upsert(meta, {});
    try { Watchlist.markWatched(meta.mediaType, Number(meta.id)); } catch { /* watchlist module missing */ }
  }

  /** Returns true when the title just counted as finished (and was dropped). */
  function saveProgress(meta, position, duration) {
    if (!(duration > 0) || !(position >= MIN_SAVEABLE)) return false;
    if (position / duration >= FINISHED) {
      remove(meta.mediaType, meta.id);
      return true;
    }
    upsert(meta, { position: Math.floor(position), duration: Math.floor(duration) }, { silent: true });
    return false;
  }

  function remove(mediaType, id) {
    write(read().filter(e => e.key !== titleKey(mediaType, Number(id))));
  }

  function clear() { write([]); }

  const fmtClock = s => {
    s = Math.max(0, Math.floor(s));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
  };

  /** "1hr 8m left" / "23m left" like cinejoy, or '' when unknown. */
  function timeLeft(entry) {
    if (!entry?.duration || !entry.position) return '';
    const left = Math.max(0, Math.round((entry.duration - entry.position) / 60));
    const h = Math.floor(left / 60), m = left % 60;
    return h ? `${h}hr ${m}m left` : `${Math.max(1, m)}m left`;
  }

  function fraction(entry) {
    return entry?.duration ? Math.min(1, Math.max(0, entry.position / entry.duration)) : 0;
  }

  /* Small "Resumed from 12:34 · Start over" toast. Fixed to the viewport so
     it works whichever skin (ArkPlayer / Plyr / classic) wraps the video. */
  function toast(video, seconds) {
    document.querySelector('.ark-resume-toast')?.remove();
    const box = document.createElement('div');
    box.className = 'ark-resume-toast';
    box.innerHTML = `<span>Resumed from ${fmtClock(seconds)}</span><button type="button">Start over</button>`;
    box.querySelector('button').onclick = () => { video.currentTime = 0; box.remove(); };
    const host = document.fullscreenElement || document.body;
    host.appendChild(box);
    setTimeout(() => box.classList.add('out'), 5000);
    setTimeout(() => box.remove(), 5600);
  }

  /* Watches one <video>: resumes to the saved spot whenever a new source
     finishes loading (first play, or switching server/quality mid-way), and
     saves the position every few seconds, on pause/seek and when leaving.
     getMeta() is read on every save so a changed season/episode is picked up.
     Returns a stop() that saves once more and removes the listeners. */
  function track(video, getMeta) {
    if (!video) return () => {};
    let lastSaved = -1;
    let toasted = false;
    let stopped = false;

    const save = () => {
      if (stopped) return;
      const meta = getMeta();
      if (!meta || !video.duration || !Number.isFinite(video.duration)) return;
      if (Math.abs(video.currentTime - lastSaved) < 1) return;
      lastSaved = video.currentTime;
      if (saveProgress(meta, video.currentTime, video.duration)) lastSaved = -1;
    };
    const onTime = () => { if (Math.abs(video.currentTime - lastSaved) >= 5) save(); };
    const onMeta = () => {
      const meta = getMeta();
      if (!meta) return;
      const at = resumePosition(meta.mediaType, meta.id, meta.season, meta.episode);
      if (at && video.duration && at < video.duration * FINISHED && video.currentTime < at - 5) {
        video.currentTime = at;
        lastSaved = at;
        if (!toasted) { toasted = true; toast(video, at); }
      }
    };
    const onHide = () => { if (document.visibilityState === 'hidden') save(); };

    video.addEventListener('loadedmetadata', onMeta);
    video.addEventListener('timeupdate', onTime);
    video.addEventListener('pause', save);
    video.addEventListener('seeked', save);
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onHide);
    if (video.readyState >= 1) onMeta();

    return function stop() {
      save();
      stopped = true;
      video.removeEventListener('loadedmetadata', onMeta);
      video.removeEventListener('timeupdate', onTime);
      video.removeEventListener('pause', save);
      video.removeEventListener('seeked', save);
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onHide);
    };
  }

  return { all, get, resumePosition, record, saveProgress, remove, clear, track, timeLeft, fraction };
})();
