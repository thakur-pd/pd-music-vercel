export default async function handler(req, res) {
  const { url = '', download = '0', name = 'Pd-Music-Track' } = req.query;
  if (!url || !/^https:\/\/[a-z0-9.-]*saavncdn\.com\//i.test(url)) {
    return res.status(400).send('Invalid or unsupported audio URL');
  }

  try {
    const upstreamHeaders = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    };
    if (req.headers.range) upstreamHeaders['Range'] = req.headers.range;

    const upstream = await fetch(url, { headers: upstreamHeaders });
    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).send('Upstream error');
    }

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/mp4');
    const len = upstream.headers.get('content-length');
    if (len) res.setHeader('Content-Length', len);
    const range = upstream.headers.get('content-range');
    if (range) res.setHeader('Content-Range', range);

    if (download === '1') {
      const safeName = String(name).replace(/[^\w\s.-]/g, '').trim() || 'Pd-Music-Track';
      const ext = url.includes('.mp3') ? 'mp3' : 'm4a';
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.${ext}"`);
    }

    res.status(upstream.status);
    const buf = Buffer.from(await upstream.arrayBuffer());
    return res.send(buf);
  } catch (err) {
    return res.status(502).send(err.message);
  }
}
