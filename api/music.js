// Pure-JS DES-ECB decryptor (zero OpenSSL legacy dependency) for JioSaavn encrypted_media_url
const IP = [58,50,42,34,26,18,10,2,60,52,44,36,28,20,12,4,62,54,46,38,30,22,14,6,64,56,48,40,32,24,16,8,57,49,41,33,25,17,9,1,59,51,43,35,27,19,11,3,61,53,45,37,29,21,13,5,63,55,47,39,31,23,15,7];
const FP = [40,8,48,16,56,24,64,32,39,7,47,15,55,23,63,31,38,6,46,14,54,22,62,30,37,5,45,13,53,21,61,29,36,4,44,12,52,20,60,28,35,3,43,11,51,19,59,27,34,2,42,10,50,18,58,26,33,1,41,9,49,17,57,25];
const E = [32,1,2,3,4,5,4,5,6,7,8,9,8,9,10,11,12,13,12,13,14,15,16,17,16,17,18,19,20,21,20,21,22,23,24,25,24,25,26,27,28,29,28,29,30,31,32,1];
const P = [16,7,20,21,29,12,28,17,1,15,23,26,5,18,31,10,2,8,24,14,32,27,3,9,19,13,30,6,22,11,4,25];
const PC1 = [57,49,41,33,25,17,9,1,58,50,42,34,26,18,10,2,59,51,43,35,27,19,11,3,60,52,44,36,63,55,47,39,31,23,15,7,62,54,46,38,30,22,14,6,61,53,45,37,29,21,13,5,28,20,12,4];
const PC2 = [14,17,11,24,1,5,3,28,15,6,21,10,23,19,12,4,26,8,16,7,27,20,13,2,41,52,31,37,47,55,30,40,51,45,33,48,44,49,39,56,34,53,46,42,50,36,29,32];
const SHIFTS = [1,1,2,2,2,2,2,2,1,2,2,2,2,2,2,1];
const SBOX = [
  [14,4,13,1,2,15,11,8,3,10,6,12,5,9,0,7,0,15,7,4,14,2,13,1,10,6,12,11,9,5,3,8,4,1,14,8,13,6,2,11,15,12,9,7,3,10,5,0,15,12,8,2,4,9,1,7,5,11,3,14,10,0,6,13],
  [15,1,8,14,6,11,3,4,9,7,2,13,12,0,5,10,3,13,4,7,15,2,8,14,12,0,1,10,6,9,11,5,0,14,7,11,10,4,13,1,5,8,12,6,9,3,2,15,13,8,10,1,3,15,4,2,11,6,7,12,0,5,14,9],
  [10,0,9,14,6,3,15,5,1,13,12,7,11,4,2,8,13,7,0,9,3,4,6,10,2,8,5,14,12,11,15,1,13,6,4,9,8,15,3,0,11,1,2,12,5,10,14,7,1,10,13,0,6,9,8,7,4,15,14,3,11,5,2,12],
  [7,13,14,3,0,6,9,10,1,2,8,5,11,12,4,15,13,8,11,5,6,15,0,3,4,7,2,12,1,10,14,9,10,6,9,0,12,11,7,13,15,1,3,14,5,2,8,4,3,15,0,6,10,1,13,8,9,4,5,11,12,7,2,14],
  [2,12,4,1,7,10,11,6,8,5,3,15,13,0,14,9,14,11,2,12,4,7,13,1,5,0,15,10,3,9,8,6,4,2,1,11,10,13,7,8,15,9,12,5,6,3,0,14,11,8,12,7,1,14,2,13,6,15,0,9,10,4,5,3],
  [12,1,10,15,9,2,6,8,0,13,3,4,14,7,5,11,10,15,4,2,7,12,9,5,6,1,13,14,0,11,3,8,9,14,15,5,2,8,12,3,7,0,4,10,1,13,11,6,4,3,2,12,9,5,15,10,11,14,1,7,6,0,8,13],
  [4,11,2,14,15,0,8,13,3,12,9,7,5,10,6,1,13,0,11,7,4,9,1,10,14,3,5,12,2,15,8,6,1,4,11,13,12,3,7,14,10,15,6,8,0,5,9,2,6,11,13,8,1,4,10,7,9,5,0,15,14,2,3,12],
  [13,2,8,4,6,15,11,1,10,9,3,14,5,0,12,7,1,15,13,8,10,3,7,4,12,5,6,11,0,14,9,2,7,11,4,1,9,12,14,2,0,6,10,13,15,3,5,8,2,1,14,7,4,10,8,13,15,12,9,0,3,5,6,11]
];

function bytesToBits(bytes) {
  const bits = new Uint8Array(bytes.length * 8);
  for (let i = 0; i < bytes.length; i++) {
    for (let b = 0; b < 8; b++) bits[i * 8 + b] = (bytes[i] >> (7 - b)) & 1;
  }
  return bits;
}
function bitsToBytes(bits) {
  const out = Buffer.alloc(bits.length >> 3);
  for (let i = 0; i < out.length; i++) {
    let v = 0;
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b];
    out[i] = v;
  }
  return out;
}
function permute(bits, table) {
  const out = new Uint8Array(table.length);
  for (let i = 0; i < table.length; i++) out[i] = bits[table[i] - 1];
  return out;
}
function genSubkeys(keyStr) {
  const keyBits = bytesToBits(Buffer.from(keyStr, 'ascii'));
  const pk = permute(keyBits, PC1);
  let C = pk.slice(0, 28), D = pk.slice(28, 56);
  const keys = [];
  for (let r = 0; r < 16; r++) {
    const s = SHIFTS[r];
    C = Uint8Array.from([...C.slice(s), ...C.slice(0, s)]);
    D = Uint8Array.from([...D.slice(s), ...D.slice(0, s)]);
    keys.push(permute(Uint8Array.from([...C, ...D]), PC2));
  }
  return keys;
}
const SUBKEYS = genSubkeys('38346591');

function desDecryptBlock(blockBytes) {
  const bits = permute(bytesToBits(blockBytes), IP);
  let L = bits.slice(0, 32), R = bits.slice(32, 64);
  for (let r = 15; r >= 0; r--) {
    const er = permute(R, E);
    const k = SUBKEYS[r];
    const x = new Uint8Array(48);
    for (let i = 0; i < 48; i++) x[i] = er[i] ^ k[i];
    const sOut = new Uint8Array(32);
    for (let box = 0; box < 8; box++) {
      const o = box * 6;
      const row = (x[o] << 1) | x[o + 5];
      const col = (x[o + 1] << 3) | (x[o + 2] << 2) | (x[o + 3] << 1) | x[o + 4];
      const val = SBOX[box][row * 16 + col];
      for (let b = 0; b < 4; b++) sOut[box * 4 + b] = (val >> (3 - b)) & 1;
    }
    const f = permute(sOut, P);
    const nextR = new Uint8Array(32);
    for (let i = 0; i < 32; i++) nextR[i] = L[i] ^ f[i];
    L = R;
    R = nextR;
  }
  return bitsToBytes(permute(Uint8Array.from([...R, ...L]), FP));
}

function decryptMediaUrl(enc) {
  if (!enc) return null;
  try {
    const buf = Buffer.from(enc, 'base64');
    if (buf.length < 8 || buf.length % 8 !== 0) return null;
    const chunks = [];
    for (let i = 0; i < buf.length; i += 8) {
      chunks.push(desDecryptBlock(buf.subarray(i, i + 8)));
    }
    let out = Buffer.concat(chunks);
    const pad = out[out.length - 1];
    if (pad >= 1 && pad <= 8) out = out.subarray(0, out.length - pad);
    const url = out.toString('utf8').replace(/^http:/, 'https:');
    return url.startsWith('https://') ? url : null;
  } catch {
    return null;
  }
}

function decodeHtml(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function normalizeSong(raw) {
  if (!raw) return null;
  const info = raw.more_info || {};
  const enc = info.encrypted_media_url || raw.encrypted_media_url;
  const baseAudio = decryptMediaUrl(enc);
  const img = String(raw.image || '').replace('150x150', '500x500').replace('50x50', '500x500').replace(/^http:/, 'https:');
  const artists = info.artistMap?.primary_artists?.map(a => a.name).join(', ')
    || info.music
    || info.singers
    || raw.primary_artists
    || raw.subtitle
    || 'Unknown Artist';
  const duration = Number(info.duration || raw.duration || 0);
  const qualities = baseAudio ? {
    '320': baseAudio.replace(/_96\.(mp4|mp3)/, '_320.$1').replace(/_160\.(mp4|mp3)/, '_320.$1'),
    '160': baseAudio.replace(/_96\.(mp4|mp3)/, '_160.$1').replace(/_320\.(mp4|mp3)/, '_160.$1'),
    '96': baseAudio.replace(/_320\.(mp4|mp3)/, '_96.$1').replace(/_160\.(mp4|mp3)/, '_96.$1'),
  } : null;

  return {
    id: String(raw.id || ''),
    title: decodeHtml(raw.title || raw.song || ''),
    artist: decodeHtml(artists),
    album: decodeHtml(info.album || raw.album || ''),
    year: String(raw.year || ''),
    duration,
    image: img,
    hasLyrics: info.has_lyrics === 'true' || raw.has_lyrics === 'true',
    qualities,
    url: qualities?.['320'] || baseAudio || ''
  };
}

async function saavnFetch(params) {
  const url = `https://www.jiosaavn.com/api.php?${new URLSearchParams({
    _format: 'json',
    _marker: '0',
    api_version: '4',
    ctx: 'web6dot0',
    ...params
  }).toString()}`;
  const resp = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'application/json'
    }
  });
  if (!resp.ok) throw new Error(`Upstream HTTP ${resp.status}`);
  return resp.json();
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const { action = 'home', q = '', id = '', page = '1', n = '20' } = req.query;

  try {
    if (action === 'home') {
      const queries = [
        { key: 'trending', title: '🔥 Trending Now', q: 'Trending Hindi 2025 2026', n: '14' },
        { key: 'arijit', title: '❤️ Arijit Singh & Romantic', q: 'Arijit Singh Hits', n: '12' },
        { key: 'punjabi', title: '⚡ Punjabi Beats', q: 'Punjabi Top Hits Karan Aujla Diljit', n: '12' },
        { key: 'english', title: '🌍 Global & Phonk', q: 'Top English Hits Weeknd Billie', n: '12' },
        { key: 'party', title: '🎧 Party & Remix', q: 'Bollywood Party Dance Hits', n: '12' },
        { key: 'lofi', title: '🌙 Late Night Lo-Fi', q: 'Hindi Lofi Slowed Reverb', n: '12' }
      ];

      const [homeData, ...sections] = await Promise.all([
        saavnFetch({ __call: 'content.getHomepageData' }).catch(() => ({})),
        ...queries.map(async item => {
          const data = await saavnFetch({ __call: 'search.getResults', q: item.q, p: '1', n: item.n });
          return {
            key: item.key,
            title: item.title,
            songs: (data.results || []).map(normalizeSong).filter(s => s && s.url)
          };
        })
      ]);

      const playlists = (homeData.top_playlists || []).slice(0, 12).map(p => ({
        id: String(p.id || ''),
        title: decodeHtml(p.title || ''),
        subtitle: decodeHtml(p.subtitle || `${p.more_info?.song_count || ''} Songs`),
        image: String(p.image || '').replace('150x150', '500x500').replace(/^http:/, 'https:'),
        type: 'playlist'
      }));

      res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
      return res.status(200).json({ ok: true, sections, playlists });
    }

    if (action === 'search') {
      if (!q.trim()) return res.status(400).json({ ok: false, error: 'Missing query' });
      const [songsRes, playlistsRes, albumsRes] = await Promise.all([
        saavnFetch({ __call: 'search.getResults', q, p: page, n }),
        saavnFetch({ __call: 'search.getPlaylistResults', q, p: '1', n: '8' }).catch(() => ({ results: [] })),
        saavnFetch({ __call: 'search.getAlbumResults', q, p: '1', n: '8' }).catch(() => ({ results: [] }))
      ]);

      const songs = (songsRes.results || []).map(normalizeSong).filter(s => s && s.url);
      const playlists = (playlistsRes.results || []).map(p => ({
        id: String(p.id || ''),
        title: decodeHtml(p.title || ''),
        subtitle: decodeHtml(p.subtitle || 'Playlist'),
        image: String(p.image || '').replace('150x150', '500x500').replace(/^http:/, 'https:'),
        type: 'playlist'
      }));
      const albums = (albumsRes.results || []).map(a => ({
        id: String(a.id || ''),
        title: decodeHtml(a.title || ''),
        subtitle: decodeHtml(a.subtitle || a.more_info?.music || 'Album'),
        image: String(a.image || '').replace('150x150', '500x500').replace(/^http:/, 'https:'),
        type: 'album'
      }));

      res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
      return res.status(200).json({ ok: true, songs, playlists, albums });
    }

    if (action === 'playlist') {
      const data = await saavnFetch({ __call: 'playlist.getDetails', listid: id });
      const songs = (data.list || []).map(normalizeSong).filter(s => s && s.url);
      return res.status(200).json({
        ok: true,
        id: String(data.id || id),
        title: decodeHtml(data.title || 'Playlist'),
        image: String(data.image || '').replace('150x150', '500x500').replace(/^http:/, 'https:'),
        songs
      });
    }

    if (action === 'album') {
      const data = await saavnFetch({ __call: 'content.getAlbumDetails', albumid: id });
      const songs = (data.list || []).map(normalizeSong).filter(s => s && s.url);
      return res.status(200).json({
        ok: true,
        id: String(data.id || id),
        title: decodeHtml(data.title || 'Album'),
        image: String(data.image || '').replace('150x150', '500x500').replace(/^http:/, 'https:'),
        songs
      });
    }

    return res.status(400).json({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
