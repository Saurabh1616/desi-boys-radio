// Live Spotify playlist sync endpoint (Vercel Serverless Function)
// Uses Spotify's public embed endpoint — no API keys required.
const PLAYLIST_ID = '17MfYXPoAPYwPn076NlOZR';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  try {
    const response = await fetch(`https://open.spotify.com/embed/playlist/${PLAYLIST_ID}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    if (!response.ok) {
      throw new Error(`Spotify embed returned ${response.status}`);
    }

    const html = await response.text();
    const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/);
    if (!match) {
      throw new Error('Could not parse Spotify embed data');
    }

    const data = JSON.parse(match[1]);
    const entity = data?.props?.pageProps?.state?.data?.entity;
    const rawTracks = entity?.trackList || [];

    const tracks = [];
    for (let i = 0; i < rawTracks.length; i++) {
      const t = rawTracks[i];
      const title = (t.title || '').trim();
      if (!title) continue;
      const uri = t.uri || '';
      tracks.push({
        index: i + 1,
        id: uri.split(':').pop() || '',
        uri,
        title,
        artists: (t.subtitle || '').replace(/\u00a0/g, ' ').trim(),
        durationMs: Number(t.duration) || 0,
        explicit: Boolean(t.isExplicit),
        previewUrl: t.audioPreview?.url || null,
        playable: Boolean(t.isPlayable)
      });
    }

    const coverImage =
      entity?.visualIdentity?.image?.find((i) => i.maxWidth === 640)?.url ||
      entity?.coverArt?.sources?.[0]?.url ||
      '';

    return res.status(200).json({
      id: PLAYLIST_ID,
      name: entity?.name || 'Desi Boys',
      owner: entity?.subtitle || 'Siuuuuyash',
      coverImage,
      updatedAt: new Date().toISOString(),
      source: 'live-spotify-embed',
      tracks
    });
  } catch (error) {
    return res.status(502).json({
      error: 'Unable to reach Spotify embed right now',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
