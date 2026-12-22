// Dynamic YouTube embed lookup fallback for newly added Spotify tracks
// Uses standard public search results + embeddability check, cached 24h at Vercel edge.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function parseDur(str) {
  if (!str) return 0;
  const parts = str.split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=604800');

  if (req.method === 'OPTIONS') return res.status(204).end();

  const q = String(req.query?.q || '').trim();
  if (!q || q.length > 140) {
    return res.status(400).json({ error: 'Missing or invalid query parameter q' });
  }

  try {
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${q} official audio`)}`;
    const response = await fetch(searchUrl, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' }
    });
    if (!response.ok) throw new Error(`YouTube returned ${response.status}`);

    const html = await response.text();
    const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
    if (!match) throw new Error('No ytInitialData found');

    const data = JSON.parse(match[1]);
    const sections =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];

    const candidates = [];
    for (const section of sections) {
      for (const c of section?.itemSectionRenderer?.contents || []) {
        const v = c?.videoRenderer;
        if (!v?.videoId) continue;
        const title = v.title?.runs?.map((r) => r.text).join('') || '';
        const channel = v.ownerText?.runs?.map((r) => r.text).join('') || '';
        const durSec = parseDur(v.lengthText?.simpleText || '');
        if (!durSec || durSec < 60 || durSec > 660) continue;
        if (/slowed|reverb|lofi|8d|reaction|status|ringtone|karaoke|instrumental/i.test(title)) continue;
        candidates.push({ id: v.videoId, title, channel, durSec });
        if (candidates.length >= 6) break;
      }
      if (candidates.length >= 6) break;
    }

    for (const cand of candidates) {
      const check = await fetch(`https://www.youtube.com/watch?v=${cand.id}`, {
        headers: { 'User-Agent': UA }
      });
      if (!check.ok) continue;
      const watchHtml = await check.text();
      if (/"playableInEmbed"\s*:\s*true/.test(watchHtml) && !/"playableInEmbed"\s*:\s*false/.test(watchHtml)) {
        return res.status(200).json({
          youtubeId: cand.id,
          title: cand.title,
          channel: cand.channel,
          durSec: cand.durSec
        });
      }
    }

    return res.status(404).json({ error: 'No embeddable YouTube match found' });
  } catch (err) {
    return res.status(502).json({
      error: 'YouTube lookup failed',
      message: err instanceof Error ? err.message : 'Unknown error'
    });
  }
}
