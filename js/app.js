const STATE_KEY = 'pd_music_web_state_v1';

const defaultSettings = {
  accent: '#E50914',
  bgStyle: 'obsidian',
  artStyle: 'rounded',
  quality: '320',
  eq: 'flat',
  speed: 1,
  lang: 'en'
};

const I18N = {
  en: { nav_home: 'Home', nav_search: 'Search', nav_library: 'Library', nav_customize: 'Customize', cust_title: 'Customize Pd Music' },
  hi: { nav_home: 'होम', nav_search: 'खोजें', nav_library: 'लाइब्रेरी', nav_customize: 'थीम', cust_title: 'Pd Music कस्टमाइज़ करें' }
};

let state = {
  settings: { ...defaultSettings },
  liked: [],
  downloads: [],
  recent: [],
  queue: [],
  currentIndex: -1,
  shuffle: false,
  repeat: false,
  activeLibTab: 'liked',
  lyricsLines: [],
  sleepTimerId: null
};

try {
  const saved = JSON.parse(localStorage.getItem(STATE_KEY) || '{}');
  if (saved.settings) state.settings = { ...defaultSettings, ...saved.settings };
  if (Array.isArray(saved.liked)) state.liked = saved.liked;
  if (Array.isArray(saved.downloads)) state.downloads = saved.downloads;
  if (Array.isArray(saved.recent)) state.recent = saved.recent;
} catch {}

function saveState() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify({
      settings: state.settings,
      liked: state.liked.slice(0, 100),
      downloads: state.downloads.slice(0, 100),
      recent: state.recent.slice(0, 60)
    }));
  } catch {}
  updateLibCounts();
}

const audio = document.getElementById('audioEl');
let audioCtx = null, eqFilterLow = null, eqFilterMid = null, eqFilterHigh = null;

function ensureEq() {
  try {
    if (audioCtx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = new Ctx();
    const src = audioCtx.createMediaElementSource(audio);
    eqFilterLow = audioCtx.createBiquadFilter();
    eqFilterLow.type = 'lowshelf'; eqFilterLow.frequency.value = 180;
    eqFilterMid = audioCtx.createBiquadFilter();
    eqFilterMid.type = 'peaking'; eqFilterMid.frequency.value = 1200;
    eqFilterHigh = audioCtx.createBiquadFilter();
    eqFilterHigh.type = 'highshelf'; eqFilterHigh.frequency.value = 4500;
    src.connect(eqFilterLow);
    eqFilterLow.connect(eqFilterMid);
    eqFilterMid.connect(eqFilterHigh);
    eqFilterHigh.connect(audioCtx.destination);
    applyEqPreset(state.settings.eq);
  } catch {}
}

function applyEqPreset(preset) {
  if (!eqFilterLow) return;
  const presets = {
    flat: [0, 0, 0],
    bass: [8, -1, 2],
    vocal: [-2, 6, 4],
    club: [6, 2, 5],
    soft: [-3, 1, -2]
  };
  const [l, m, h] = presets[preset] || presets.flat;
  eqFilterLow.gain.value = l;
  eqFilterMid.gain.value = m;
  eqFilterHigh.gain.value = h;
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 2400);
}

function fmtTime(sec) {
  if (!sec || !isFinite(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function proxiedImg(url) {
  if (!url) return '/logo.jpg';
  return `/api/img?url=${encodeURIComponent(url)}`;
}

function getStreamUrl(song, isDownload = false) {
  const q = state.settings.quality || '320';
  const raw = song.qualities?.[q] || song.url;
  const params = new URLSearchParams({ url: raw });
  if (isDownload) {
    params.set('download', '1');
    params.set('name', `${song.title} - ${song.artist}`.slice(0, 60));
  }
  return `/api/stream?${params.toString()}`;
}

function applyThemeSettings() {
  const { accent, bgStyle, artStyle, quality, eq, speed, lang } = state.settings;
  document.documentElement.style.setProperty('--accent', accent);
  document.documentElement.style.setProperty('--accent-glow', `${accent}66`);
  document.body.className = `bg-${bgStyle}`;
  const fpArt = document.getElementById('fpArt');
  fpArt.classList.remove('rounded', 'vinyl', 'sharp');
  fpArt.classList.add(artStyle);
  document.getElementById('fpQualityBadge').textContent = `${quality} KBPS`;
  audio.playbackRate = Number(speed) || 1;
  applyEqPreset(eq);

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (I18N[lang]?.[key]) el.textContent = I18N[lang][key];
  });

  document.querySelectorAll('#colorSwatches .swatch').forEach(b => b.classList.toggle('active', b.dataset.color.toLowerCase() === accent.toLowerCase()));
  document.getElementById('customColorPicker').value = accent;
  document.querySelectorAll('#bgStyleGroup .opt-pill').forEach(b => b.classList.toggle('active', b.dataset.bg === bgStyle));
  document.querySelectorAll('#artStyleGroup .opt-pill').forEach(b => b.classList.toggle('active', b.dataset.art === artStyle));
  document.querySelectorAll('#qualityGroup .opt-pill').forEach(b => b.classList.toggle('active', b.dataset.q === quality));
  document.querySelectorAll('#eqGroup .opt-pill').forEach(b => b.classList.toggle('active', b.dataset.eq === eq));
  document.querySelectorAll('#speedGroup .opt-pill').forEach(b => b.classList.toggle('active', Number(b.dataset.spd) === Number(speed)));
}

function switchTab(tab) {
  document.querySelectorAll('.tab-view').forEach(s => s.classList.toggle('active', s.id === `tab-${tab}`));
  document.querySelectorAll('.nav-btn, .bnav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  if (tab === 'library') renderLibrary();
}

document.querySelectorAll('.nav-btn, .bnav-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});
document.getElementById('openCustomBtn').addEventListener('click', () => switchTab('customize'));
document.getElementById('langToggleBtn').addEventListener('click', () => {
  state.settings.lang = state.settings.lang === 'en' ? 'hi' : 'en';
  saveState(); applyThemeSettings();
});

// Customization Bindings
document.querySelectorAll('#colorSwatches .swatch').forEach(b => b.addEventListener('click', () => {
  state.settings.accent = b.dataset.color; saveState(); applyThemeSettings();
}));
document.getElementById('customColorPicker').addEventListener('input', e => {
  state.settings.accent = e.target.value; saveState(); applyThemeSettings();
});
document.querySelectorAll('#bgStyleGroup .opt-pill').forEach(b => b.addEventListener('click', () => {
  state.settings.bgStyle = b.dataset.bg; saveState(); applyThemeSettings();
}));
document.querySelectorAll('#artStyleGroup .opt-pill').forEach(b => b.addEventListener('click', () => {
  state.settings.artStyle = b.dataset.art; saveState(); applyThemeSettings();
}));
document.querySelectorAll('#qualityGroup .opt-pill').forEach(b => b.addEventListener('click', () => {
  state.settings.quality = b.dataset.q; saveState(); applyThemeSettings();
  showToast(`Audio quality: ${state.settings.quality} kbps`);
}));
document.querySelectorAll('#eqGroup .opt-pill').forEach(b => b.addEventListener('click', () => {
  state.settings.eq = b.dataset.eq; saveState(); applyThemeSettings();
  showToast(`Equalizer: ${b.textContent}`);
}));
document.querySelectorAll('#speedGroup .opt-pill').forEach(b => b.addEventListener('click', () => {
  state.settings.speed = Number(b.dataset.spd); saveState(); applyThemeSettings();
}));
document.querySelectorAll('#timerGroup .opt-pill').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#timerGroup .opt-pill').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  clearTimeout(state.sleepTimerId);
  const mins = Number(b.dataset.min);
  if (mins > 0) {
    state.sleepTimerId = setTimeout(() => {
      audio.pause();
      showToast('Sleep timer paused playback');
    }, mins * 60 * 1000);
    showToast(`Sleep timer set: ${mins} min`);
  } else {
    showToast('Sleep timer off');
  }
}));

function isLiked(song) {
  return state.liked.some(s => s.id === song.id);
}
function toggleLike(song) {
  if (!song) return;
  if (isLiked(song)) {
    state.liked = state.liked.filter(s => s.id !== song.id);
    showToast('Removed from Liked');
  } else {
    state.liked.unshift(song);
    showToast('Added to Liked ❤️');
  }
  saveState();
  updatePlayerLikeUi();
}

function downloadSong(song) {
  if (!song) return;
  const dlUrl = getStreamUrl(song, true);
  const a = document.createElement('a');
  a.href = dlUrl;
  a.download = `${song.title}.m4a`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (!state.downloads.some(d => d.id === song.id)) {
    state.downloads.unshift(song);
    saveState();
  }
  showToast(`Downloading ${song.title} (${state.settings.quality}kbps)...`);
}

function currentSong() {
  return state.queue[state.currentIndex] || null;
}

function updatePlayerLikeUi() {
  const s = currentSong();
  const icon = s && isLiked(s) ? '❤️' : '🤍';
  document.getElementById('miniLikeBtn').textContent = icon;
  document.getElementById('fpLikeBtn').textContent = icon;
}

async function playSongAt(index, queueList = null) {
  if (queueList) state.queue = queueList;
  if (index < 0 || index >= state.queue.length) return;
  state.currentIndex = index;
  const song = state.queue[index];

  ensureEq();
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});

  const imgUrl = proxiedImg(song.image);
  document.getElementById('miniPlayer').classList.remove('hidden');
  document.getElementById('miniArt').src = imgUrl;
  document.getElementById('miniTitle').textContent = song.title;
  document.getElementById('miniArtist').textContent = song.artist;
  document.getElementById('fpArt').src = imgUrl;
  document.getElementById('fpTitle').textContent = song.title;
  document.getElementById('fpArtist').textContent = song.artist;

  audio.src = getStreamUrl(song, false);
  audio.playbackRate = Number(state.settings.speed) || 1;
  try { await audio.play(); } catch {}

  state.recent = [song, ...state.recent.filter(x => x.id !== song.id)].slice(0, 50);
  saveState();
  updatePlayerLikeUi();
  renderQueue();
  loadLyrics(song);
  updateMediaSession(song, imgUrl);
}

function updateMediaSession(song, imgUrl) {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title,
      artist: song.artist,
      album: song.album || 'Pd Music',
      artwork: [{ src: imgUrl, sizes: '500x500', type: 'image/jpeg' }]
    });
    navigator.mediaSession.setActionHandler('play', () => audio.play());
    navigator.mediaSession.setActionHandler('pause', () => audio.pause());
    navigator.mediaSession.setActionHandler('previoustrack', prevTrack);
    navigator.mediaSession.setActionHandler('nexttrack', nextTrack);
  } catch {}
}

function togglePlay() {
  if (!currentSong()) return;
  ensureEq();
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  if (audio.paused) audio.play().catch(() => {});
  else audio.pause();
}

function nextTrack() {
  if (!state.queue.length) return;
  if (state.shuffle) {
    playSongAt(Math.floor(Math.random() * state.queue.length));
  } else {
    playSongAt((state.currentIndex + 1) % state.queue.length);
  }
}

function prevTrack() {
  if (!state.queue.length) return;
  if (audio.currentTime > 4) { audio.currentTime = 0; return; }
  playSongAt((state.currentIndex - 1 + state.queue.length) % state.queue.length);
}

audio.addEventListener('play', () => {
  document.getElementById('miniPlayBtn').textContent = '⏸';
  document.getElementById('fpPlayBtn').textContent = '⏸';
  document.getElementById('fpArt').classList.remove('paused');
});
audio.addEventListener('pause', () => {
  document.getElementById('miniPlayBtn').textContent = '▶';
  document.getElementById('fpPlayBtn').textContent = '▶';
  document.getElementById('fpArt').classList.add('paused');
});
audio.addEventListener('ended', () => {
  if (state.repeat) { audio.currentTime = 0; audio.play(); }
  else nextTrack();
});
audio.addEventListener('timeupdate', () => {
  const dur = audio.duration || 0;
  const cur = audio.currentTime || 0;
  const pct = dur > 0 ? (cur / dur) * 100 : 0;
  document.getElementById('miniProgressFill').style.width = `${pct}%`;
  document.getElementById('fpSeek').value = pct;
  document.getElementById('fpCurTime').textContent = fmtTime(cur);
  document.getElementById('fpDurTime').textContent = fmtTime(dur);
  syncLyricsHighlight(cur);
});

document.getElementById('fpSeek').addEventListener('input', e => {
  if (audio.duration) audio.currentTime = (e.target.value / 100) * audio.duration;
});

document.getElementById('miniPlayBtn').addEventListener('click', togglePlay);
document.getElementById('fpPlayBtn').addEventListener('click', togglePlay);
document.getElementById('miniNextBtn').addEventListener('click', nextTrack);
document.getElementById('fpNextBtn').addEventListener('click', nextTrack);
document.getElementById('fpPrevBtn').addEventListener('click', prevTrack);
document.getElementById('miniLikeBtn').addEventListener('click', () => toggleLike(currentSong()));
document.getElementById('fpLikeBtn').addEventListener('click', () => toggleLike(currentSong()));
document.getElementById('miniDlBtn').addEventListener('click', () => downloadSong(currentSong()));
document.getElementById('fpDlBtn').addEventListener('click', () => downloadSong(currentSong()));
document.getElementById('fpShuffleBtn').addEventListener('click', e => {
  state.shuffle = !state.shuffle; e.currentTarget.classList.toggle('active', state.shuffle);
});
document.getElementById('fpRepeatBtn').addEventListener('click', e => {
  state.repeat = !state.repeat; e.currentTarget.classList.toggle('active', state.repeat);
});

document.getElementById('openFullPlayerBtn').addEventListener('click', () => {
  document.getElementById('fullPlayer').classList.remove('hidden');
});
document.getElementById('closeFullPlayerBtn').addEventListener('click', () => {
  document.getElementById('fullPlayer').classList.add('hidden');
});

document.querySelectorAll('.fp-subtab').forEach(btn => btn.addEventListener('click', () => {
  document.querySelectorAll('.fp-subtab').forEach(x => x.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('fpLyricsBox').classList.toggle('active', btn.dataset.panel === 'lyrics');
  document.getElementById('fpQueueBox').classList.toggle('active', btn.dataset.panel === 'queue');
}));

async function loadLyrics(song) {
  const box = document.getElementById('fpLyricsBox');
  box.innerHTML = '<div class="loading-box">Fetching synced lyrics...</div>';
  state.lyricsLines = [];
  try {
    const r = await fetch(`/api/lyrics?title=${encodeURIComponent(song.title)}&artist=${encodeURIComponent(song.artist)}&duration=${song.duration || ''}`);
    const d = await r.json();
    if (d.syncedLyrics) {
      state.lyricsLines = d.syncedLyrics.split('\n').map(line => {
        const m = line.match(/\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)/);
        return m ? { time: Number(m[1]) * 60 + Number(m[2]), text: m[3] || '♪' } : null;
      }).filter(Boolean);
      box.innerHTML = state.lyricsLines.map((l, idx) => `<div class="lyric-line" data-idx="${idx}">${l.text}</div>`).join('');
    } else if (d.plainLyrics) {
      box.innerHTML = d.plainLyrics.split('\n').map(t => `<div class="lyric-line">${t}</div>`).join('');
    } else {
      box.innerHTML = '<div class="empty-note">Lyrics unavailable for this track.</div>';
    }
  } catch {
    box.innerHTML = '<div class="empty-note">Lyrics unavailable.</div>';
  }
}

function syncLyricsHighlight(curSec) {
  if (!state.lyricsLines.length) return;
  let active = -1;
  for (let i = 0; i < state.lyricsLines.length; i++) {
    if (curSec >= state.lyricsLines[i].time) active = i; else break;
  }
  document.querySelectorAll('#fpLyricsBox .lyric-line').forEach(el => {
    const isAct = Number(el.dataset.idx) === active;
    el.classList.toggle('active', isAct);
    if (isAct) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}

function renderQueue() {
  const box = document.getElementById('fpQueueBox');
  box.innerHTML = '';
  state.queue.forEach((s, i) => {
    const row = makeTrackRow(s, i === state.currentIndex, () => playSongAt(i));
    box.appendChild(row);
  });
}

function makeSongCard(song, list) {
  const card = document.createElement('div');
  card.className = 'song-card';
  card.innerHTML = `
    <img src="${proxiedImg(song.image)}" loading="lazy" alt="" />
    <button class="card-dl-btn" title="Download">⬇️</button>
    <div class="song-card-title">${song.title}</div>
    <div class="song-card-sub">${song.artist}</div>
  `;
  card.querySelector('.card-dl-btn').addEventListener('click', e => {
    e.stopPropagation();
    downloadSong(song);
  });
  card.addEventListener('click', () => playSongAt(list.indexOf(song), list));
  return card;
}

function makeTrackRow(song, isPlaying, onPlay) {
  const row = document.createElement('div');
  row.className = `track-row ${isPlaying ? 'playing' : ''}`;
  row.innerHTML = `
    <img src="${proxiedImg(song.image)}" loading="lazy" alt="" />
    <div class="track-row-meta">
      <div class="track-row-title">${song.title}</div>
      <div class="track-row-sub">${song.artist} ${song.duration ? '• ' + fmtTime(song.duration) : ''}</div>
    </div>
    <div class="track-row-actions">
      <button class="icon-btn dl-act" title="Download">⬇️</button>
      <button class="icon-btn like-act" title="Like">${isLiked(song) ? '❤️' : '🤍'}</button>
    </div>
  `;
  row.querySelector('.dl-act').addEventListener('click', e => { e.stopPropagation(); downloadSong(song); });
  row.querySelector('.like-act').addEventListener('click', e => {
    e.stopPropagation();
    toggleLike(song);
    e.currentTarget.textContent = isLiked(song) ? '❤️' : '🤍';
  });
  row.addEventListener('click', onPlay);
  return row;
}

let homeTrending = [];

async function loadHome() {
  const container = document.getElementById('homeSections');
  container.innerHTML = '<div class="loading-box">Loading trending music...</div>';
  try {
    const r = await fetch('/api/music?action=home');
    const d = await r.json();
    if (!d.ok) throw new Error(d.error || 'Failed');
    container.innerHTML = '';

    if (d.sections?.[0]?.songs?.length) {
      homeTrending = d.sections[0].songs;
      document.getElementById('heroArt').src = proxiedImg(homeTrending[0].image);
      document.getElementById('heroTitle').textContent = homeTrending[0].title;
      document.getElementById('heroSub').textContent = `${homeTrending[0].artist} • 320 kbps Streaming & Downloads`;
    }

    (d.sections || []).forEach(sec => {
      if (!sec.songs?.length) return;
      const blk = document.createElement('div');
      blk.className = 'section-block';
      blk.innerHTML = `<h2 class="section-heading">${sec.title}</h2><div class="h-scroll"></div>`;
      const row = blk.querySelector('.h-scroll');
      sec.songs.forEach(s => row.appendChild(makeSongCard(s, sec.songs)));
      container.appendChild(blk);
    });

    if (d.playlists?.length) {
      const blk = document.createElement('div');
      blk.className = 'section-block';
      blk.innerHTML = `<h2 class="section-heading">💿 Top Playlists</h2><div class="h-scroll"></div>`;
      const row = blk.querySelector('.h-scroll');
      d.playlists.forEach(p => {
        const card = document.createElement('div');
        card.className = 'song-card';
        card.innerHTML = `<img src="${proxiedImg(p.image)}" loading="lazy" alt="" /><div class="song-card-title">${p.title}</div><div class="song-card-sub">${p.subtitle}</div>`;
        card.addEventListener('click', () => openCollection('playlist', p.id, p.title));
        row.appendChild(card);
      });
      container.appendChild(blk);
    }
  } catch (err) {
    container.innerHTML = `<div class="empty-note">Could not load charts: ${err.message}</div>`;
  }
}

async function openCollection(type, id, title) {
  document.getElementById('colTitle').textContent = title;
  const list = document.getElementById('colTracks');
  list.innerHTML = '<div class="loading-box">Loading tracks...</div>';
  document.getElementById('collectionModal').classList.remove('hidden');
  try {
    const r = await fetch(`/api/music?action=${type}&id=${encodeURIComponent(id)}`);
    const d = await r.json();
    list.innerHTML = '';
    (d.songs || []).forEach((s, i) => list.appendChild(makeTrackRow(s, false, () => playSongAt(i, d.songs))));
  } catch {
    list.innerHTML = '<div class="empty-note">Failed to load tracks.</div>';
  }
}
document.getElementById('closeColBtn').addEventListener('click', () => {
  document.getElementById('collectionModal').classList.add('hidden');
});

document.getElementById('heroPlayBtn').addEventListener('click', () => {
  if (homeTrending.length) playSongAt(0, homeTrending);
});
document.getElementById('heroShuffleBtn').addEventListener('click', () => {
  if (!homeTrending.length) return;
  state.shuffle = true;
  playSongAt(Math.floor(Math.random() * homeTrending.length), homeTrending);
});

document.querySelectorAll('#moodChips .mood-chip').forEach(btn => btn.addEventListener('click', async () => {
  document.querySelectorAll('#moodChips .mood-chip').forEach(x => x.classList.remove('active'));
  btn.classList.add('active');
  const q = btn.dataset.q;
  if (!q) return loadHome();
  const container = document.getElementById('homeSections');
  container.innerHTML = '<div class="loading-box">Loading mood hits...</div>';
  try {
    const r = await fetch(`/api/music?action=search&q=${encodeURIComponent(q)}&n=24`);
    const d = await r.json();
    container.innerHTML = `<h2 class="section-heading">${btn.textContent}</h2><div class="track-list"></div>`;
    const list = container.querySelector('.track-list');
    (d.songs || []).forEach((s, i) => list.appendChild(makeTrackRow(s, false, () => playSongAt(i, d.songs))));
  } catch {}
}));

async function runSearch() {
  const q = document.getElementById('searchInput').value.trim();
  if (!q) return;
  const out = document.getElementById('searchResults');
  out.innerHTML = '<div class="loading-box">Searching...</div>';
  try {
    const r = await fetch(`/api/music?action=search&q=${encodeURIComponent(q)}&n=24`);
    const d = await r.json();
    out.innerHTML = '';
    if (d.songs?.length) {
      const blk = document.createElement('div');
      blk.className = 'section-block';
      blk.innerHTML = `<h2 class="section-heading">Songs</h2><div class="track-list"></div>`;
      const tl = blk.querySelector('.track-list');
      d.songs.forEach((s, i) => tl.appendChild(makeTrackRow(s, false, () => playSongAt(i, d.songs))));
      out.appendChild(blk);
    }
    if (d.albums?.length) {
      const blk = document.createElement('div');
      blk.className = 'section-block';
      blk.innerHTML = `<h2 class="section-heading">Albums</h2><div class="h-scroll"></div>`;
      const row = blk.querySelector('.h-scroll');
      d.albums.forEach(a => {
        const c = document.createElement('div');
        c.className = 'song-card';
        c.innerHTML = `<img src="${proxiedImg(a.image)}" loading="lazy" alt="" /><div class="song-card-title">${a.title}</div><div class="song-card-sub">${a.subtitle}</div>`;
        c.addEventListener('click', () => openCollection('album', a.id, a.title));
        row.appendChild(c);
      });
      out.appendChild(blk);
    }
  } catch (err) {
    out.innerHTML = `<div class="empty-note">Search failed: ${err.message}</div>`;
  }
}

document.getElementById('searchBtn').addEventListener('click', runSearch);
document.getElementById('searchInput').addEventListener('keydown', e => { if (e.key === 'Enter') runSearch(); });

function updateLibCounts() {
  document.getElementById('likedCount').textContent = state.liked.length;
  document.getElementById('dlCount').textContent = state.downloads.length;
  document.getElementById('recentCount').textContent = state.recent.length;
}

document.querySelectorAll('.lib-tab').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.lib-tab').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  state.activeLibTab = b.dataset.lib;
  renderLibrary();
}));

function renderLibrary() {
  const box = document.getElementById('libraryList');
  const list = state[state.activeLibTab] || [];
  box.innerHTML = list.length ? '' : '<div class="empty-note">Nothing saved here yet.</div>';
  list.forEach((s, i) => box.appendChild(makeTrackRow(s, false, () => playSongAt(i, list))));
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

applyThemeSettings();
updateLibCounts();
loadHome();
