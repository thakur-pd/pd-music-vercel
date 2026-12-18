export default async function handler(req, res) {
  const { url = '' } = req.query;
  if (!url || !/^https:\/\/[a-z0-9.-]*saavncdn\.com\//i.test(url)) {
    return res.status(400).send('Invalid image URL');
  }
  try {
    const upstream = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (!upstream.ok) return res.status(upstream.status).send('Image fetch failed');
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
    const buf = Buffer.from(await upstream.arrayBuffer());
    return res.status(200).send(buf);
  } catch (err) {
    return res.status(502).send(err.message);
  }
}
