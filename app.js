const PLAYLIST_ID = '17MfYXPoAPYwPn076NlOZR';
const PLAYLIST_URL = `https://open.spotify.com/playlist/${PLAYLIST_ID}`;
const SCENES = ['dusk', 'golden', 'rain'];
const SHAYARI_LINES = [
  'देर रात का सफ़र, यारों की महफ़िल',
  'हाईवे की हवा, बेस का नशा',
  'गाड़ी में गाने, और पूरी टोली',
  'खिड़की खुली है, शहर पीछे छूट रहा'
];

const state = {
  tracks: [],
  currentIdx: 0,
  isPlaying: false,
  isShuffle: false,
  isMuted: false,
  mode: 'full', // 'full' (hidden YT audio) | 'video' (visible YT) | 'spotify' (official dark embed)
  spotifyScope: 'track',
  spotifyLoadedUri: '',
  filter: 'All',
  query: '',
  showAll: false,
  shayariIdx: 0,
  scene: 'dusk',
  coverImage: 'https://image-cdn-fa.spotifycdn.com/image/ab67706c0000bebb77f0b3183eeb87176390f7c5',
  totalTracks: 177,
  ytPlayer: null,
  ytReady: false,
  ytPendingVideo: null,
  ytAttemptedIds: new Set(),
  ytProgressTimer: null,
  consecutiveSkips: 0,
  isSeeking: false
};

const els = {
  clock: document.getElementById('liveClock'),
  liveDot: document.getElementById('liveDot'),
  statusLabel: document.getElementById('statusLabel'),
  rainOverlay: document.getElementById('rainOverlay'),
  sceneBtns: [...document.querySelectorAll('[data-scene]')],
  sceneLayers: [...document.querySelectorAll('[data-scene-layer]')],
  shayariBtn: document.getElementById('shayariBtn'),
  shayariText: document.getElementById('shayariText'),
  vinylDisc: document.getElementById('vinylDisc'),
  coverImg: document.getElementById('coverImg'),
  trackTitle: document.getElementById('trackTitle'),
  trackArtist: document.getElementById('trackArtist'),
  explicitTag: document.getElementById('explicitTag'),
  currentTime: document.getElementById('currentTime'),
  totalTime: document.getElementById('totalTime'),
  seekBar: document.getElementById('seekBar'),
  seekFill: document.getElementById('seekFill'),
  seekThumb: document.getElementById('seekThumb'),
  shuffleBtn: document.getElementById('shuffleBtn'),
  prevBtn: document.getElementById('prevBtn'),
  playBtn: document.getElementById('playBtn'),
  nextBtn: document.getElementById('nextBtn'),
  muteBtn: document.getElementById('muteBtn'),
  modeFullBtn: document.getElementById('modeFullBtn'),
  modeVideoBtn: document.getElementById('modeVideoBtn'),
  modeSpotifyBtn: document.getElementById('modeSpotifyBtn'),
  ytStage: document.getElementById('ytStage'),
  ytStageLabel: document.getElementById('ytStageLabel'),
  ytHideBtn: document.getElementById('ytHideBtn'),
  spotifyDrawer: document.getElementById('spotifyDrawer'),
  spotifyEmbedHost: document.getElementById('spotifyEmbedHost'),
  spotifyScopeBtn: document.getElementById('spotifyScopeBtn'),
  spotifyCloseBtn: document.getElementById('spotifyCloseBtn'),
  dockMeta: document.getElementById('dockMeta'),
  searchInput: document.getElementById('searchInput'),
  filterBar: document.getElementById('filterBar'),
  trackList: document.getElementById('trackList'),
  showMoreBtn: document.getElementById('showMoreBtn'),
  trackCountLabel: document.getElementById('trackCountLabel'),
  audio: document.getElementById('audioEl')
};

/* -------------------------------------------
   Helpers
------------------------------------------- */
function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = String(total % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function tagTrack(t) {
  const hay = `${t.title} ${t.artists}`.toLowerCase();
  const tags = [];
  if (/shubh/.test(hay)) tags.push('Shubh');
  if (/honey singh/.test(hay)) tags.push('Honey Singh');
  if (/sidhu moose wala/.test(hay)) tags.push('Sidhu');
  if (/karan aujla/.test(hay)) tags.push('Karan Aujla');
  if (/kr\$na|seedhe maut|divine|emiway|raftaar|ikka|paradox|mc square|kaleshi chori|raga|panther|maharani|yeda yung/.test(hay)) {
    tags.push('Desi Hip-Hop');
  }
  if (/haryan|jaat|elvish|masoom sharma|raju punjabi|dhanda|billa sonipat|2 woofer|laado|ram ram|blender|yadav/.test(hay)) {
    tags.push('Haryanvi');
  }
  if (/pritam|vishal-shekhar|amit trivedi|shankar-ehsaan-loy|kgf|sanju|desi boyz|character dheela|chammak|zinda|pungi|afghan jalebi|kukkad|vele|chokra|muqabla|bhool bhulaiyaa|garmi|yalgaar|vardaan|bhoothnath|kar har maidaan/.test(hay)) {
    tags.push('Bollywood');
  }
  return tags;
}

function getTrackDurationSec(track) {
  if (!track) return 0;
  if (track.youtubeDurSec > 0) return track.youtubeDurSec;
  return Math.round((track.durationMs || 0) / 1000);
}

/* -------------------------------------------
   Live Clock
------------------------------------------- */
function updateClock() {
  const now = new Date();
  els.clock.textContent = now.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit'
  });
}

/* -------------------------------------------
   Scene Switcher
------------------------------------------- */
function setScene(scene, persist = true) {
  if (!SCENES.includes(scene)) return;
  state.scene = scene;

  els.sceneLayers.forEach((layer) => {
    layer.classList.toggle('is-active', layer.dataset.sceneLayer === scene);
  });
  els.sceneBtns.forEach((btn) => {
    const active = btn.dataset.scene === scene;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  els.rainOverlay.classList.toggle('is-active', scene === 'rain');

  if (persist) {
    try {
      localStorage.setItem('desi-boys-scene', scene);
    } catch {
      // ignore storage errors
    }
  }
}

function cycleScene() {
  setScene(SCENES[(SCENES.indexOf(state.scene) + 1) % SCENES.length]);
}

/* -------------------------------------------
   UI Sync
------------------------------------------- */
function setPlayingUI(playing, labelOverride) {
  state.isPlaying = playing;
  els.playBtn.classList.toggle('is-playing', playing);
  els.playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  els.vinylDisc.classList.toggle('is-spinning', playing);
  els.liveDot.classList.toggle('is-playing', playing);
  els.statusLabel.textContent = labelOverride || (playing ? 'Now playing' : 'Desi Radio');
}

function updateProgressUI(currentSec, durationSec) {
  const safeDur = durationSec > 0 ? durationSec : 1;
  const pct = Math.max(0, Math.min(100, (currentSec / safeDur) * 100));
  els.currentTime.textContent = formatTime(currentSec);
  els.totalTime.textContent = formatTime(durationSec > 0 ? durationSec : 0);
  els.seekFill.style.width = `${pct}%`;
  els.seekThumb.style.left = `${pct}%`;
  els.seekBar.setAttribute('aria-valuemax', String(Math.floor(safeDur)));
  els.seekBar.setAttribute('aria-valuenow', String(Math.floor(currentSec)));
  els.seekBar.setAttribute('aria-valuetext', `${formatTime(currentSec)} of ${formatTime(durationSec)}`);
}

function updateTrackMetaUI(track) {
  if (!track) return;
  els.trackTitle.textContent = track.title;
  els.trackArtist.textContent = track.artists;
  els.explicitTag.hidden = !track.explicit;
  els.ytStageLabel.textContent = `${track.title} — ${track.artists.split(',')[0]}`;

  const dur = getTrackDurationSec(track);
  els.totalTime.textContent = formatTime(dur);

  // Use crisp YouTube art if available, else playlist cover art
  const artUrl = track.youtubeId
    ? `https://i.ytimg.com/vi/${track.youtubeId}/hqdefault.jpg`
    : state.coverImage;
  if (els.coverImg.src !== artUrl) {
    els.coverImg.src = artUrl;
  }

  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artists,
        album: 'Desi Boys',
        artwork: artUrl ? [{ src: artUrl, sizes: '480x360', type: 'image/jpeg' }] : []
      });
    } catch {
      // ignore unsupported MediaMetadata
    }
  }

  els.trackList.querySelectorAll('.track-row').forEach((row) => {
    row.classList.toggle('is-current', Number(row.dataset.idx) === state.currentIdx);
  });
}

/* -------------------------------------------
   YouTube Full-Song Engine (with auto-fallback)
------------------------------------------- */
let ytApiLoaded = false;

function initYouTubeAPI() {
  if (ytApiLoaded) return;
  ytApiLoaded = true;

  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => {
    if (typeof prev === 'function') prev();
    createYouTubePlayer();
  };

  if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    document.body.appendChild(tag);
  } else if (window.YT?.Player) {
    createYouTubePlayer();
  }
}

function createYouTubePlayer() {
  if (state.ytPlayer) return;
  const firstTrack = state.tracks[state.currentIdx];
  const initialId = state.ytPendingVideo?.id || firstTrack?.youtubeId || 'N1s-GN1SWqY';

  state.ytPlayer = new window.YT.Player('ytPlayerMount', {
    videoId: initialId,
    playerVars: {
      autoplay: 0,
      controls: 1,
      rel: 0,
      modestbranding: 1,
      playsinline: 1,
      origin: window.location.origin
    },
    events: {
      onReady: () => {
        state.ytReady = true;
        if (state.isMuted) {
          try { state.ytPlayer.mute(); } catch {}
        }
        if (state.ytPendingVideo) {
          const { id, autoplay } = state.ytPendingVideo;
          state.ytPendingVideo = null;
          if (autoplay) {
            state.ytPlayer.loadVideoById(id);
          } else {
            state.ytPlayer.cueVideoById(id);
          }
        }
      },
      onStateChange: handleYouTubeStateChange,
      onError: handleYouTubeError
    }
  });
}

function startProgressPolling() {
  stopProgressPolling();
  state.ytProgressTimer = setInterval(() => {
    if (state.isSeeking || state.mode === 'spotify' || !state.ytReady || !state.ytPlayer) return;
    try {
      const cur = state.ytPlayer.getCurrentTime?.() || 0;
      const dur = state.ytPlayer.getDuration?.() || getTrackDurationSec(state.tracks[state.currentIdx]);
      if (dur > 0) updateProgressUI(cur, dur);
    } catch {
      // ignore player timing errors
    }
  }, 300);
}

function stopProgressPolling() {
  if (state.ytProgressTimer) {
    clearInterval(state.ytProgressTimer);
    state.ytProgressTimer = null;
  }
}

function handleYouTubeStateChange(event) {
  if (state.mode === 'spotify') return;
  const YT = window.YT?.PlayerState;
  if (!YT) return;

  if (event.data === YT.PLAYING) {
    state.consecutiveSkips = 0;
    if (!els.audio.paused) els.audio.pause();
    setPlayingUI(true);
    startProgressPolling();
    const dur = state.ytPlayer.getDuration?.() || 0;
    if (dur > 0) {
      updateProgressUI(state.ytPlayer.getCurrentTime?.() || 0, dur);
    }
  } else if (event.data === YT.PAUSED) {
    setPlayingUI(false);
    stopProgressPolling();
  } else if (event.data === YT.BUFFERING) {
    setPlayingUI(true, 'Loading…');
  } else if (event.data === YT.ENDED) {
    stopProgressPolling();
    stepTrack(1);
  }
}

async function handleYouTubeError() {
  if (state.mode === 'spotify') return;
  const track = state.tracks[state.currentIdx];
  if (!track) return;

  // 1) Try alternate mapped video ID if available and not tried yet
  if (track.youtubeAltId && !state.ytAttemptedIds.has(track.youtubeAltId)) {
    state.ytAttemptedIds.add(track.youtubeAltId);
    loadYouTubeVideoId(track.youtubeAltId, true);
    return;
  }

  // 2) Try live dynamic YouTube lookup via serverless API
  try {
    const res = await fetch(`/api/youtube?q=${encodeURIComponent(`${track.title} ${track.artists.split(',')[0]}`)}`);
    if (res.ok) {
      const found = await res.json();
      if (found?.youtubeId && !state.ytAttemptedIds.has(found.youtubeId)) {
        track.youtubeId = found.youtubeId;
        state.ytAttemptedIds.add(found.youtubeId);
        loadYouTubeVideoId(found.youtubeId, true);
        return;
      }
    }
  } catch {
    // proceed to audio fallback
  }

  // 3) Seamless fallback: stop YT cleanly, then play Spotify 30s preview or skip (capped)
  stopProgressPolling();
  try { state.ytPlayer?.pauseVideo?.(); } catch {}
  if (track.previewUrl) {
    els.audio.src = track.previewUrl;
    els.audio.muted = state.isMuted;
    els.audio.play().then(() => setPlayingUI(true, 'Preview (30s)')).catch(() => {
      if (state.consecutiveSkips < 3) {
        state.consecutiveSkips++;
        stepTrack(1);
      } else {
        setPlayingUI(false);
      }
    });
  } else if (state.consecutiveSkips < 3) {
    state.consecutiveSkips++;
    stepTrack(1);
  } else {
    setPlayingUI(false);
  }
}

function loadYouTubeVideoId(videoId, autoplay = true) {
  initYouTubeAPI();
  if (!state.ytReady || !state.ytPlayer) {
    state.ytPendingVideo = { id: videoId, autoplay };
    return;
  }
  try {
    if (autoplay) {
      state.ytPlayer.loadVideoById(videoId);
    } else {
      state.ytPlayer.cueVideoById(videoId);
    }
  } catch {
    state.ytPendingVideo = { id: videoId, autoplay };
  }
}

async function playTrackAtIndex(trackIdx, autoplay = true) {
  const track = state.tracks[trackIdx];
  if (!track) return;

  state.currentIdx = trackIdx;
  state.ytAttemptedIds.clear();
  stopProgressPolling();
  if (!els.audio.paused) els.audio.pause();
  updateTrackMetaUI(track);
  updateProgressUI(0, getTrackDurationSec(track));

  if (state.mode === 'spotify') {
    if (state.ytReady && state.ytPlayer) {
      try { state.ytPlayer.pauseVideo(); } catch {}
    }
    if (track.uri) {
      loadSpotifyUri(track.uri, 'track');
    } else {
      window.open(
        `https://open.spotify.com/search/${encodeURIComponent(`${track.title} ${track.artists.split(',')[0]}`)}`,
        '_blank',
        'noopener,noreferrer'
      );
    }
    return;
  }

  if (track.youtubeId) {
    state.ytAttemptedIds.add(track.youtubeId);
    if (autoplay) setPlayingUI(true, 'Loading…');
    loadYouTubeVideoId(track.youtubeId, autoplay);
    return;
  }

  // Dynamic YouTube lookup for unmapped or newly added Spotify tracks
  setPlayingUI(true, 'Finding song…');
  try {
    const res = await fetch(`/api/youtube?q=${encodeURIComponent(`${track.title} ${track.artists.split(',')[0]}`)}`);
    if (res.ok) {
      const found = await res.json();
      if (found?.youtubeId) {
        track.youtubeId = found.youtubeId;
        track.youtubeDurSec = found.durSec || track.youtubeDurSec;
        state.ytAttemptedIds.add(found.youtubeId);
        updateTrackMetaUI(track);
        loadYouTubeVideoId(found.youtubeId, autoplay);
        return;
      }
    }
  } catch {
    // fallback below
  }

  // Final fallback: pause YT cleanly, play preview MP3 or skip (capped)
  stopProgressPolling();
  try { state.ytPlayer?.pauseVideo?.(); } catch {}
  if (track.previewUrl) {
    els.audio.src = track.previewUrl;
    els.audio.muted = state.isMuted;
    els.audio.play().then(() => setPlayingUI(true, 'Preview (30s)')).catch(() => setPlayingUI(false));
  } else if (state.consecutiveSkips < 3) {
    state.consecutiveSkips++;
    stepTrack(1);
  } else {
    setPlayingUI(false);
  }
}

/* -------------------------------------------
   Official Spotify Dark Embed (theme=0)
------------------------------------------- */
function loadSpotifyUri(uri, scope = 'track') {
  state.spotifyScope = scope;
  state.spotifyLoadedUri = uri;
  els.spotifyScopeBtn.textContent =
    scope === 'playlist' ? 'Switch to single track' : 'Switch to full playlist';

  els.spotifyDrawer.classList.add('is-open');
  els.spotifyDrawer.setAttribute('aria-hidden', 'false');

  const isPlaylist = scope === 'playlist';
  const id = (uri || `spotify:playlist:${PLAYLIST_ID}`).split(':').pop();
  const src = isPlaylist
    ? `https://open.spotify.com/embed/playlist/${PLAYLIST_ID}?utm_source=generator&theme=0`
    : `https://open.spotify.com/embed/track/${id}?utm_source=generator&theme=0`;
  const height = isPlaylist ? 352 : 152;

  const existing = els.spotifyEmbedHost.querySelector('iframe');
  if (existing && existing.src === src) return;

  els.spotifyEmbedHost.innerHTML = `<iframe src="${src}" height="${height}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="eager" title="Desi Boys Spotify player" style="color-scheme:dark;"></iframe>`;
}

/* -------------------------------------------
   Mode Switch: Full song | Video | Spotify
------------------------------------------- */
function switchMode(mode) {
  state.mode = mode;

  els.modeFullBtn.classList.toggle('is-active', mode === 'full');
  els.modeFullBtn.setAttribute('aria-selected', String(mode === 'full'));
  els.modeVideoBtn.classList.toggle('is-active', mode === 'video');
  els.modeVideoBtn.setAttribute('aria-selected', String(mode === 'video'));
  els.modeSpotifyBtn.classList.toggle('is-active', mode === 'spotify');
  els.modeSpotifyBtn.setAttribute('aria-selected', String(mode === 'spotify'));

  // Toggle video visibility
  const showVideo = mode === 'video';
  els.ytStage.classList.toggle('is-video', showVideo);
  els.ytStage.setAttribute('aria-hidden', String(!showVideo));

  if (mode === 'spotify') {
    stopProgressPolling();
    if (!els.audio.paused) els.audio.pause();
    if (state.ytReady && state.ytPlayer) {
      try { state.ytPlayer.pauseVideo(); } catch {}
    }
    setPlayingUI(false);
    const track = state.tracks[state.currentIdx];
    const targetUri =
      state.spotifyScope === 'playlist'
        ? `spotify:playlist:${PLAYLIST_ID}`
        : track?.uri || `spotify:playlist:${PLAYLIST_ID}`;
    loadSpotifyUri(targetUri, targetUri.includes(':playlist:') ? 'playlist' : 'track');
    return;
  }

  // Closing Spotify drawer when returning to Full song or Video mode
  els.spotifyDrawer.classList.remove('is-open');
  els.spotifyDrawer.setAttribute('aria-hidden', 'true');
  setTimeout(() => {
    if (state.mode !== 'spotify') {
      els.spotifyEmbedHost.innerHTML = '';
      state.spotifyLoadedUri = '';
    }
  }, 280);

  initYouTubeAPI();
  const track = state.tracks[state.currentIdx];
  if (track) updateTrackMetaUI(track);
}

/* -------------------------------------------
   Transport Controls
------------------------------------------- */
function getPlayablePool() {
  if (state.mode === 'spotify') {
    return state.tracks.map((t, i) => (t.uri ? i : -1)).filter((i) => i >= 0);
  }
  const ytPool = state.tracks.map((t, i) => (t.youtubeId ? i : -1)).filter((i) => i >= 0);
  return ytPool.length ? ytPool : state.tracks.map((_, i) => i);
}

function getNextIndex(direction = 1) {
  const pool = getPlayablePool();
  if (!pool.length) return 0;

  if (state.isShuffle && pool.length > 1) {
    let candidate = state.currentIdx;
    while (candidate === state.currentIdx) {
      candidate = pool[Math.floor(Math.random() * pool.length)];
    }
    return candidate;
  }

  const pos = pool.indexOf(state.currentIdx);
  if (pos === -1) return pool[0];
  return pool[(pos + direction + pool.length) % pool.length];
}

function togglePlay() {
  if (state.mode === 'spotify') {
    const track = state.tracks[state.currentIdx];
    loadSpotifyUri(track?.uri || `spotify:playlist:${PLAYLIST_ID}`, track?.uri ? 'track' : 'playlist');
    els.spotifyDrawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  if (!state.tracks.length) return;

  // If HTML5 fallback audio is active
  if (els.audio.src && !els.audio.paused) {
    els.audio.pause();
    setPlayingUI(false);
    return;
  }

  if (!state.ytReady || !state.ytPlayer) {
    playTrackAtIndex(state.currentIdx, true);
    return;
  }

  try {
    const ytState = state.ytPlayer.getPlayerState?.();
    if (ytState === window.YT.PlayerState.PLAYING || ytState === window.YT.PlayerState.BUFFERING) {
      state.ytPlayer.pauseVideo();
      setPlayingUI(false);
    } else {
      const currentVid = state.ytPlayer.getVideoData?.()?.video_id;
      const track = state.tracks[state.currentIdx];
      if (!currentVid || (track?.youtubeId && currentVid !== track.youtubeId && currentVid !== track.youtubeAltId)) {
        playTrackAtIndex(state.currentIdx, true);
      } else {
        state.ytPlayer.playVideo();
        setPlayingUI(true);
      }
    }
  } catch {
    playTrackAtIndex(state.currentIdx, true);
  }
}

function stepTrack(direction) {
  const nextIdx = getNextIndex(direction);
  playTrackAtIndex(nextIdx, true);
}

function toggleShuffle() {
  state.isShuffle = !state.isShuffle;
  els.shuffleBtn.classList.toggle('is-active', state.isShuffle);
  els.shuffleBtn.setAttribute('aria-pressed', String(state.isShuffle));
}

function toggleMute() {
  state.isMuted = !state.isMuted;
  els.audio.muted = state.isMuted;
  if (state.ytReady && state.ytPlayer) {
    try {
      if (state.isMuted) state.ytPlayer.mute();
      else state.ytPlayer.unMute();
    } catch {}
  }
  els.muteBtn.classList.toggle('is-muted', state.isMuted);
  els.muteBtn.setAttribute('aria-pressed', String(state.isMuted));
}

function seekToFraction(fraction) {
  const clamped = Math.max(0, Math.min(1, fraction));
  if (state.mode === 'spotify') {
    els.spotifyDrawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  if (els.audio.src && !els.audio.paused) {
    const dur = els.audio.duration || 30;
    els.audio.currentTime = clamped * dur;
    updateProgressUI(clamped * dur, dur);
    return;
  }

  if (state.ytReady && state.ytPlayer) {
    const dur = state.ytPlayer.getDuration?.() || getTrackDurationSec(state.tracks[state.currentIdx]);
    if (dur > 0) {
      const target = clamped * dur;
      state.ytPlayer.seekTo(target, true);
      updateProgressUI(target, dur);
    }
  }
}

/* -------------------------------------------
   Track Explorer Rendering
------------------------------------------- */
function getFilteredTracks() {
  const q = state.query.trim().toLowerCase();
  return state.tracks
    .map((track, idx) => ({ track, idx }))
    .filter(({ track }) => {
      if (state.filter !== 'All' && !(track.tags || []).includes(state.filter)) return false;
      if (!q) return true;
      return `${track.title} ${track.artists}`.toLowerCase().includes(q);
    });
}

function renderTrackList() {
  const matches = getFilteredTracks();
  const limit = state.showAll || state.query.trim() || state.filter !== 'All' ? matches.length : 30;
  const visible = matches.slice(0, limit);

  if (!visible.length) {
    els.trackList.innerHTML = `<p class="tracklist__empty">No tracks match “${escapeHtml(state.query)}”.</p>`;
    els.showMoreBtn.hidden = true;
    els.trackCountLabel.textContent = '0 tracks';
    return;
  }

  els.trackList.innerHTML = visible
    .map(({ track, idx }) => {
      const isCurrent = idx === state.currentIdx;
      const badge = track.youtubeId
        ? '<span class="track-row__badge track-row__badge--live">Full</span>'
        : '<span class="track-row__badge">Spotify</span>';
      const exp = track.explicit ? '<span class="explicit-tag">E</span>' : '';
      return `
        <button type="button" role="listitem" class="track-row${isCurrent ? ' is-current' : ''}" data-idx="${idx}">
          <span class="track-row__num">${idx + 1}</span>
          <span class="track-row__info">
            <span class="track-row__title-wrap">
              <span class="track-row__title">${escapeHtml(track.title)}</span>
              ${exp}
            </span>
            <span class="track-row__artist">${escapeHtml(track.artists)}</span>
          </span>
          ${badge}
          <span class="track-row__dur">${formatTime(getTrackDurationSec(track))}</span>
        </button>
      `;
    })
    .join('');

  const remaining = matches.length - visible.length;
  if (remaining > 0) {
    els.showMoreBtn.hidden = false;
    els.showMoreBtn.textContent = `Show all ${matches.length} tracks`;
  } else {
    els.showMoreBtn.hidden = true;
  }
  els.trackCountLabel.textContent = `Showing ${visible.length} of ${matches.length} songs`;
}

/* -------------------------------------------
   Load Playlist Snapshot + Live Spotify Sync
------------------------------------------- */
function hydratePlaylist(tracks, meta = {}) {
  state.tracks = tracks.map((t, i) => ({
    ...t,
    index: t.index || i + 1,
    tags: t.tags?.length ? t.tags : tagTrack(t)
  }));
  if (meta.coverImage) state.coverImage = meta.coverImage;
  state.totalTracks = state.tracks.length;

  els.dockMeta.textContent = `Curated by ${meta.owner || 'Siuuuuyash'} · ${state.tracks.length} full songs · ~9 hrs`;

  const firstIdx = state.tracks.findIndex((t) => Boolean(t.youtubeId));
  state.currentIdx = firstIdx >= 0 ? firstIdx : 0;
  updateTrackMetaUI(state.tracks[state.currentIdx]);
  updateProgressUI(0, getTrackDurationSec(state.tracks[state.currentIdx]));
  renderTrackList();
  initYouTubeAPI();
}

async function initPlaylistData() {
  try {
    const res = await fetch('/data/playlist.json?v=yt2', { cache: 'no-cache' });
    if (!res.ok) throw new Error('Snapshot missing');
    const data = await res.json();
    hydratePlaylist(data.tracks || [], data);

    // Background live sync from Vercel serverless Spotify endpoint (keeps playlist fresh)
    fetch('/api/playlist')
      .then((r) => (r.ok ? r.json() : null))
      .then((live) => {
        if (!live?.tracks?.length) return;
        const byUri = new Map(state.tracks.filter((t) => t.uri).map((t) => [t.uri, t]));
        const hasNew = live.tracks.some((lt) => lt.uri && !byUri.has(lt.uri));
        if (!hasNew) return;
        const mergedTop = live.tracks.map((lt) => {
          const prev = byUri.get(lt.uri);
          return { ...prev, ...lt, tags: tagTrack(lt) };
        });
        const tail = state.tracks.filter((t) => !t.uri);
        state.tracks = [...mergedTop, ...tail];
        renderTrackList();
      })
      .catch(() => {});
  } catch (err) {
    console.error('Failed to load playlist:', err);
    els.trackList.innerHTML = `<p class="tracklist__empty">Could not load track list. <a href="${PLAYLIST_URL}" target="_blank" rel="noopener noreferrer">Open Desi Boys on Spotify</a>.</p>`;
  }
}

/* -------------------------------------------
   Event Listeners
------------------------------------------- */
function bindEvents() {
  els.sceneBtns.forEach((btn) => btn.addEventListener('click', () => setScene(btn.dataset.scene)));

  els.shayariBtn.addEventListener('click', () => {
    state.shayariIdx = (state.shayariIdx + 1) % SHAYARI_LINES.length;
    els.shayariText.textContent = SHAYARI_LINES[state.shayariIdx];
  });

  els.playBtn.addEventListener('click', togglePlay);
  els.prevBtn.addEventListener('click', () => stepTrack(-1));
  els.nextBtn.addEventListener('click', () => stepTrack(1));
  els.shuffleBtn.addEventListener('click', toggleShuffle);
  els.muteBtn.addEventListener('click', toggleMute);

  els.modeFullBtn.addEventListener('click', () => switchMode('full'));
  els.modeVideoBtn.addEventListener('click', () => switchMode('video'));
  els.modeSpotifyBtn.addEventListener('click', () => switchMode('spotify'));
  els.ytHideBtn.addEventListener('click', () => switchMode('full'));
  els.spotifyCloseBtn.addEventListener('click', () => switchMode('full'));

  els.spotifyScopeBtn.addEventListener('click', () => {
    const nextScope = state.spotifyScope === 'playlist' ? 'track' : 'playlist';
    const track = state.tracks[state.currentIdx];
    const uri = nextScope === 'playlist' ? `spotify:playlist:${PLAYLIST_ID}` : track?.uri || `spotify:playlist:${PLAYLIST_ID}`;
    loadSpotifyUri(uri, nextScope);
  });

  // Fallback HTML5 audio listeners (only used if YouTube ever fails)
  els.audio.addEventListener('timeupdate', () => {
    if (els.audio.paused) return;
    updateProgressUI(els.audio.currentTime || 0, els.audio.duration || 30);
  });
  els.audio.addEventListener('ended', () => stepTrack(1));

  // Seek bar
  const handleSeekPointer = (e) => {
    const rect = els.seekBar.getBoundingClientRect();
    seekToFraction((e.clientX - rect.left) / rect.width);
  };
  els.seekBar.addEventListener('pointerdown', (e) => {
    state.isSeeking = true;
    els.seekBar.setPointerCapture(e.pointerId);
    handleSeekPointer(e);
  });
  els.seekBar.addEventListener('pointermove', (e) => {
    if (state.isSeeking) handleSeekPointer(e);
  });
  els.seekBar.addEventListener('pointerup', () => {
    state.isSeeking = false;
  });
  els.seekBar.addEventListener('keydown', (e) => {
    const dur = Number(els.seekBar.getAttribute('aria-valuemax')) || 180;
    const cur = Number(els.seekBar.getAttribute('aria-valuenow')) || 0;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      seekToFraction((cur + 5) / dur);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      seekToFraction((cur - 5) / dur);
    }
  });

  // Track list clicks
  els.trackList.addEventListener('click', (e) => {
    const row = e.target.closest('.track-row');
    if (!row) return;
    const idx = Number(row.dataset.idx);
    playTrackAtIndex(idx, true);
    if (window.scrollY > 360) window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Search & filters
  els.searchInput.addEventListener('input', (e) => {
    state.query = e.target.value;
    renderTrackList();
  });

  els.filterBar.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    state.filter = chip.dataset.filter;
    els.filterBar.querySelectorAll('.chip').forEach((c) => {
      const active = c === chip;
      c.classList.toggle('is-active', active);
      c.setAttribute('aria-pressed', String(active));
    });
    renderTrackList();
  });

  els.showMoreBtn.addEventListener('click', () => {
    state.showAll = true;
    renderTrackList();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'ArrowRight') {
      stepTrack(1);
    } else if (e.key === 'ArrowLeft') {
      stepTrack(-1);
    } else if (e.key.toLowerCase() === 's') {
      toggleShuffle();
    } else if (e.key.toLowerCase() === 'm') {
      toggleMute();
    } else if (e.key.toLowerCase() === 'b') {
      cycleScene();
    } else if (e.key === '/') {
      e.preventDefault();
      els.searchInput.focus();
      els.searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', () => togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => stepTrack(-1));
      navigator.mediaSession.setActionHandler('nexttrack', () => stepTrack(1));
    } catch {}
  }
}

try {
  const savedScene = localStorage.getItem('desi-boys-scene');
  if (savedScene && SCENES.includes(savedScene)) setScene(savedScene, false);
} catch {}

updateClock();
setInterval(updateClock, 15000);
bindEvents();
initPlaylistData();
