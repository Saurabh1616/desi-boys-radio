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
  playableIndices: [],
  currentIdx: 0,
  isPlaying: false,
  isShuffle: false,
  isMuted: false,
  mode: 'preview', // 'preview' | 'spotify'
  spotifyScope: 'track', // 'track' | 'playlist'
  spotifyLoadedUri: '',
  filter: 'All',
  query: '',
  showAll: false,
  shayariIdx: 0,
  scene: 'dusk',
  coverImage: 'https://image-cdn-fa.spotifycdn.com/image/ab67706c0000bebb77f0b3183eeb87176390f7c5',
  saveCount: 564,
  totalTracks: 180
};

// Elements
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
  modePreviewBtn: document.getElementById('modePreviewBtn'),
  modeSpotifyBtn: document.getElementById('modeSpotifyBtn'),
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
  const next = SCENES[(SCENES.indexOf(state.scene) + 1) % SCENES.length];
  setScene(next);
}

/* -------------------------------------------
   UI Sync for Current Track & Playback State
------------------------------------------- */
function setPlayingUI(playing) {
  state.isPlaying = playing;
  els.playBtn.classList.toggle('is-playing', playing);
  els.playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  els.vinylDisc.classList.toggle('is-spinning', playing);
  els.liveDot.classList.toggle('is-playing', playing);
  els.statusLabel.textContent = playing ? 'Now playing' : 'Desi Radio';
}

function updateProgressUI(currentSec, durationSec) {
  const safeDur = durationSec > 0 ? durationSec : 30;
  const pct = Math.max(0, Math.min(100, (currentSec / safeDur) * 100));
  els.currentTime.textContent = formatTime(currentSec);
  els.totalTime.textContent = formatTime(safeDur);
  els.seekFill.style.width = `${pct}%`;
  els.seekThumb.style.left = `${pct}%`;
  els.seekBar.setAttribute('aria-valuemax', String(Math.floor(safeDur)));
  els.seekBar.setAttribute('aria-valuenow', String(Math.floor(currentSec)));
  els.seekBar.setAttribute('aria-valuetext', `${formatTime(currentSec)} of ${formatTime(safeDur)}`);
}

function updateTrackMetaUI(track) {
  if (!track) return;
  els.trackTitle.textContent = track.title;
  els.trackArtist.textContent = track.artists;
  els.explicitTag.hidden = !track.explicit;
  els.totalTime.textContent = state.mode === 'spotify' ? formatTime((track.durationMs || 0) / 1000) : '0:30';

  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artists,
        album: 'Desi Boys',
        artwork: state.coverImage ? [{ src: state.coverImage, sizes: '640x640', type: 'image/jpeg' }] : []
      });
    } catch {
      // ignore unsupported MediaMetadata
    }
  }

  // Highlight active row in list
  els.trackList.querySelectorAll('.track-row').forEach((row) => {
    row.classList.toggle('is-current', Number(row.dataset.idx) === state.currentIdx);
  });
}

/* -------------------------------------------
   Quick Radio (HTML5 MP3 Preview Engine)
------------------------------------------- */
function playTrackPreview(trackIdx, autoplay = true) {
  const track = state.tracks[trackIdx];
  if (!track) return;

  // If track lacks direct preview URL, fall back to Spotify or open search
  if (!track.previewUrl) {
    if (track.uri) {
      switchMode('spotify');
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

  state.currentIdx = trackIdx;
  updateTrackMetaUI(track);
  updateProgressUI(0, 30);

  if (els.audio.src !== track.previewUrl) {
    els.audio.src = track.previewUrl;
  }
  els.audio.muted = state.isMuted;

  if (autoplay) {
    els.audio
      .play()
      .then(() => setPlayingUI(true))
      .catch(() => setPlayingUI(false));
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
   Mode Switch (Quick Radio vs Spotify Full)
------------------------------------------- */
function switchMode(mode) {
  state.mode = mode;
  const isSpotify = mode === 'spotify';

  els.modePreviewBtn.classList.toggle('is-active', !isSpotify);
  els.modePreviewBtn.setAttribute('aria-selected', String(!isSpotify));
  els.modeSpotifyBtn.classList.toggle('is-active', isSpotify);
  els.modeSpotifyBtn.setAttribute('aria-selected', String(isSpotify));

  if (isSpotify) {
    // Pause HTML5 audio cleanly
    if (!els.audio.paused) els.audio.pause();
    setPlayingUI(false);

    const track = state.tracks[state.currentIdx];
    const targetUri =
      state.spotifyScope === 'playlist'
        ? `spotify:playlist:${PLAYLIST_ID}`
        : track?.uri || `spotify:playlist:${PLAYLIST_ID}`;
    const targetScope = targetUri.includes(':playlist:') ? 'playlist' : 'track';
    loadSpotifyUri(targetUri, targetScope);
  } else {
    els.spotifyDrawer.classList.remove('is-open');
    els.spotifyDrawer.setAttribute('aria-hidden', 'true');
    // Unmount iframe after drawer collapses so background audio stops cleanly
    setTimeout(() => {
      if (state.mode !== 'spotify') {
        els.spotifyEmbedHost.innerHTML = '';
        state.spotifyLoadedUri = '';
      }
    }, 280);
    setPlayingUI(false);
    const track = state.tracks[state.currentIdx];
    if (track) {
      updateTrackMetaUI(track);
      updateProgressUI(els.audio.currentTime || 0, els.audio.duration || 30);
    }
  }
}

/* -------------------------------------------
   Transport Controls
------------------------------------------- */
function getNextIndex(direction = 1) {
  const pool =
    state.mode === 'spotify'
      ? state.tracks.map((t, idx) => (t.uri ? idx : -1)).filter((i) => i >= 0)
      : state.playableIndices;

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
  const nextPos = (pos + direction + pool.length) % pool.length;
  return pool[nextPos];
}

function togglePlay() {
  if (state.mode === 'spotify') {
    const track = state.tracks[state.currentIdx];
    loadSpotifyUri(track?.uri || `spotify:playlist:${PLAYLIST_ID}`, track?.uri ? 'track' : 'playlist');
    els.spotifyDrawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  if (!state.tracks.length) return;
  if (els.audio.paused) {
    const track = state.tracks[state.currentIdx];
    if (!els.audio.src && track?.previewUrl) {
      els.audio.src = track.previewUrl;
    }
    els.audio
      .play()
      .then(() => setPlayingUI(true))
      .catch(() => setPlayingUI(false));
  } else {
    els.audio.pause();
    setPlayingUI(false);
  }
}

function stepTrack(direction) {
  const nextIdx = getNextIndex(direction);
  const track = state.tracks[nextIdx];
  if (!track) return;

  state.currentIdx = nextIdx;
  updateTrackMetaUI(track);

  if (state.mode === 'spotify') {
    if (track.uri) {
      loadSpotifyUri(track.uri, 'track');
    }
  } else {
    playTrackPreview(nextIdx, true);
  }
}

function toggleShuffle() {
  state.isShuffle = !state.isShuffle;
  els.shuffleBtn.classList.toggle('is-active', state.isShuffle);
  els.shuffleBtn.setAttribute('aria-pressed', String(state.isShuffle));
}

function toggleMute() {
  state.isMuted = !state.isMuted;
  els.audio.muted = state.isMuted;
  els.muteBtn.classList.toggle('is-muted', state.isMuted);
  els.muteBtn.setAttribute('aria-pressed', String(state.isMuted));
}

function seekToFraction(fraction) {
  const clamped = Math.max(0, Math.min(1, fraction));
  if (state.mode === 'spotify') {
    els.spotifyDrawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  const dur = els.audio.duration || 30;
  els.audio.currentTime = clamped * dur;
  updateProgressUI(clamped * dur, dur);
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
      const badge = track.previewUrl
        ? '<span class="track-row__badge track-row__badge--live">Playable</span>'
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
          <span class="track-row__dur">${formatTime((track.durationMs || 0) / 1000)}</span>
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
   Load Playlist Snapshot + Optional Live Sync
------------------------------------------- */
function hydratePlaylist(tracks, meta = {}) {
  state.tracks = tracks.map((t, i) => ({
    ...t,
    index: t.index || i + 1,
    tags: t.tags?.length ? t.tags : tagTrack(t)
  }));
  state.playableIndices = state.tracks
    .map((t, idx) => (t.previewUrl ? idx : -1))
    .filter((i) => i >= 0);

  if (meta.coverImage) {
    state.coverImage = meta.coverImage;
    els.coverImg.src = meta.coverImage;
  }
  if (meta.totalTracks) {
    state.totalTracks = meta.totalTracks;
  }

  els.dockMeta.textContent = `Curated by ${meta.owner || 'Siuuuuyash'} · ${state.tracks.length} songs · ~9 hrs`;

  const firstIdx = state.playableIndices[0] ?? 0;
  if (!els.audio.src && !state.isPlaying) {
    state.currentIdx = firstIdx;
    updateTrackMetaUI(state.tracks[firstIdx]);
  }
  renderTrackList();
}

async function initPlaylistData() {
  try {
    const res = await fetch('/data/playlist.json');
    if (!res.ok) throw new Error('Snapshot missing');
    const data = await res.json();
    hydratePlaylist(data.tracks || [], data);

    // Background live refresh from Vercel serverless endpoint (updates newly added Spotify songs)
    fetch('/api/playlist')
      .then((r) => (r.ok ? r.json() : null))
      .then((live) => {
        if (!live?.tracks?.length) return;
        const knownUris = new Set(state.tracks.map((t) => t.uri).filter(Boolean));
        const liveFresh = live.tracks.map((lt) => {
          const prev = state.tracks.find((st) => st.uri && st.uri === lt.uri);
          return {
            ...prev,
            ...lt,
            tags: tagTrack(lt)
          };
        });
        const tail = state.tracks.filter((t) => !t.uri);
        const merged = [...liveFresh, ...tail];
        const hasNew = live.tracks.some((t) => t.uri && !knownUris.has(t.uri));
        if (hasNew || !state.isPlaying) {
          state.tracks = merged;
          state.playableIndices = state.tracks
            .map((t, idx) => (t.previewUrl ? idx : -1))
            .filter((i) => i >= 0);
          renderTrackList();
        }
      })
      .catch(() => {
        // Offline or local static server without /api/playlist — snapshot works cleanly
      });
  } catch (err) {
    console.error('Failed to load playlist:', err);
    els.trackList.innerHTML = `<p class="tracklist__empty">Could not load track list. <a href="${PLAYLIST_URL}" target="_blank" rel="noopener noreferrer">Open Desi Boys on Spotify</a>.</p>`;
  }
}

/* -------------------------------------------
   Event Listeners
------------------------------------------- */
function bindEvents() {
  // Scene switcher
  els.sceneBtns.forEach((btn) => {
    btn.addEventListener('click', () => setScene(btn.dataset.scene));
  });

  // Shayari cycle
  els.shayariBtn.addEventListener('click', () => {
    state.shayariIdx = (state.shayariIdx + 1) % SHAYARI_LINES.length;
    els.shayariText.textContent = SHAYARI_LINES[state.shayariIdx];
  });

  // Transport controls
  els.playBtn.addEventListener('click', togglePlay);
  els.prevBtn.addEventListener('click', () => stepTrack(-1));
  els.nextBtn.addEventListener('click', () => stepTrack(1));
  els.shuffleBtn.addEventListener('click', toggleShuffle);
  els.muteBtn.addEventListener('click', toggleMute);

  // Mode toggle
  els.modePreviewBtn.addEventListener('click', () => switchMode('preview'));
  els.modeSpotifyBtn.addEventListener('click', () => switchMode('spotify'));
  els.spotifyCloseBtn.addEventListener('click', () => switchMode('preview'));
  els.spotifyScopeBtn.addEventListener('click', () => {
    const nextScope = state.spotifyScope === 'playlist' ? 'track' : 'playlist';
    const track = state.tracks[state.currentIdx];
    const uri =
      nextScope === 'playlist'
        ? `spotify:playlist:${PLAYLIST_ID}`
        : track?.uri || `spotify:playlist:${PLAYLIST_ID}`;
    loadSpotifyUri(uri, nextScope);
  });

  // Audio events (Quick Radio)
  els.audio.addEventListener('timeupdate', () => {
    if (state.mode !== 'preview') return;
    updateProgressUI(els.audio.currentTime || 0, els.audio.duration || 30);
  });
  els.audio.addEventListener('ended', () => {
    if (state.mode !== 'preview') return;
    stepTrack(1);
  });
  els.audio.addEventListener('error', () => {
    if (state.mode !== 'preview' || !state.isPlaying) return;
    stepTrack(1);
  });

  // Seek bar click / drag / keyboard
  let isSeeking = false;
  const handleSeekPointer = (e) => {
    const rect = els.seekBar.getBoundingClientRect();
    const frac = (e.clientX - rect.left) / rect.width;
    seekToFraction(frac);
  };
  els.seekBar.addEventListener('pointerdown', (e) => {
    isSeeking = true;
    els.seekBar.setPointerCapture(e.pointerId);
    handleSeekPointer(e);
  });
  els.seekBar.addEventListener('pointermove', (e) => {
    if (isSeeking) handleSeekPointer(e);
  });
  els.seekBar.addEventListener('pointerup', () => {
    isSeeking = false;
  });
  els.seekBar.addEventListener('keydown', (e) => {
    const dur = state.mode === 'spotify' ? (state.tracks[state.currentIdx]?.durationMs || 0) / 1000 : els.audio.duration || 30;
    const cur = state.mode === 'spotify' ? Number(els.seekBar.getAttribute('aria-valuenow')) : els.audio.currentTime || 0;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      seekToFraction((cur + 5) / (dur || 30));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      seekToFraction((cur - 5) / (dur || 30));
    }
  });

  // Track list click
  els.trackList.addEventListener('click', (e) => {
    const row = e.target.closest('.track-row');
    if (!row) return;
    const idx = Number(row.dataset.idx);
    const track = state.tracks[idx];
    if (!track) return;

    if (state.mode === 'spotify') {
      state.currentIdx = idx;
      updateTrackMetaUI(track);
      if (track.uri) {
        loadSpotifyUri(track.uri, 'track');
      } else {
        window.open(
          `https://open.spotify.com/search/${encodeURIComponent(`${track.title} ${track.artists.split(',')[0]}`)}`,
          '_blank',
          'noopener,noreferrer'
        );
      }
    } else {
      playTrackPreview(idx, true);
    }

    if (window.scrollY > 360) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  // Search + filter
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

  // Media Session controls (lock screen / hardware keys)
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', () => togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => stepTrack(-1));
      navigator.mediaSession.setActionHandler('nexttrack', () => stepTrack(1));
    } catch {
      // ignore unsupported handlers
    }
  }
}

/* -------------------------------------------
   Boot
------------------------------------------- */
try {
  const savedScene = localStorage.getItem('desi-boys-scene');
  if (savedScene && SCENES.includes(savedScene)) setScene(savedScene, false);
} catch {
  // ignore
}

updateClock();
setInterval(updateClock, 15000);
bindEvents();
initPlaylistData();
