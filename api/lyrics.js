export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const { title = '', artist = '', duration = '' } = req.query;
  if (!title) return res.status(400).json({ ok: false, error: 'Missing title' });

  const cleanTitle = String(title).replace(/\s*\(.*?\)|\[.*?\]/g, '').trim();
  const cleanArtist = String(artist).split(',')[0].trim();

  try {
    const params = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: cleanArtist
    });
    if (duration && Number(duration) > 0) params.set('duration', String(Math.round(Number(duration))));

    let resp = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      headers: { 'User-Agent': 'PdMusicWeb/1.0' }
    });

    let data = resp.ok ? await resp.json() : null;

    if (!data || (!data.syncedLyrics && !data.plainLyrics)) {
      const searchResp = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanTitle} ${cleanArtist}`)}`, {
        headers: { 'User-Agent': 'PdMusicWeb/1.0' }
      });
      if (searchResp.ok) {
        const list = await searchResp.json();
        data = Array.isArray(list) ? (list.find(x => x.syncedLyrics || x.plainLyrics) || list[0]) : null;
      }
    }

    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json({
      ok: true,
      syncedLyrics: data?.syncedLyrics || '',
      plainLyrics: data?.plainLyrics || ''
    });
  } catch (err) {
    return res.status(200).json({ ok: false, syncedLyrics: '', plainLyrics: '', error: err.message });
  }
}
