import fs from 'node:fs/promises';
import path from 'node:path';

const DATA_PATH = path.resolve('data/playlist.json');
const CONCURRENCY = 4;

const BAD_WORDS = [
  'slowed', 'reverb', 'lofi', 'lufi', '8d audio', '8d', 'nightcore', 'sped up',
  'reaction', 'react', 'making of', 'interview', 'podcast', 'status', 'whatsapp',
  'ringtone', 'karaoke', 'instrumental', 'cover', 'remix', 'mashup', 'live at',
  'concert', 'tour', 'short', 'clip', 'teaser', 'trailer', 'bass boosted', 'dj mix',
  'nonstop', 'jukebox', '1 hour', 'hour loop', 'sped-up', 'speed up', 'explanation',
  'breakdown', 'review', 'edit', 'montage', 'amv', 'tribute'
];

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function parseDur(str) {
  if (!str) return 0;
  const parts = str.split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/\[.*?\]/g, ' ')
    .replace(/[^a-z0-9$\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function searchYouTube(query) {
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' }
    });
    if (!res.ok) return [];
    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
    if (!match) return [];
    let data;
    try {
      data = JSON.parse(match[1]);
    } catch {
      return [];
    }
    const sections =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
    const items = [];
    for (const section of sections) {
      for (const c of section?.itemSectionRenderer?.contents || []) {
        const v = c?.videoRenderer;
        if (!v?.videoId) continue;
        const title = v.title?.runs?.map((r) => r.text).join('') || '';
        const channel = v.ownerText?.runs?.map((r) => r.text).join('') || '';
        const durText = v.lengthText?.simpleText || '';
        const durSec = parseDur(durText);
        const isLive = Boolean(v.badges?.some((b) => /live/i.test(b?.metadataBadgeRenderer?.label || '')));
        if (!durSec || isLive) continue;
        items.push({ id: v.videoId, title, channel, durSec, durText });
      }
    }
    return items.slice(0, 10);
  } catch {
    return [];
  }
}

function scoreCandidate(cand, track) {
  const targetSec = Math.round((track.durationMs || 0) / 1000);
  const titleNorm = norm(track.title);
  const titleLower = track.title.toLowerCase();
  const candTitleLower = cand.title.toLowerCase();
  const candNorm = norm(cand.title);
  const chanLower = cand.channel.toLowerCase();
  const firstArtist = norm((track.artists || '').split(',')[0] || '');

  let score = 0;

  // Title overlap
  if (titleNorm && candNorm.includes(titleNorm)) score += 35;
  else {
    const words = titleNorm.split(' ').filter((w) => w.length > 2);
    const hits = words.filter((w) => candNorm.includes(w)).length;
    score += words.length ? (hits / words.length) * 28 : 0;
  }

  // First artist overlap
  if (firstArtist && (candNorm.includes(firstArtist) || norm(cand.channel).includes(firstArtist))) {
    score += 20;
  }

  // Duration closeness
  if (targetSec > 0) {
    const diff = Math.abs(cand.durSec - targetSec);
    if (diff <= 5) score += 30;
    else if (diff <= 15) score += 22;
    else if (diff <= 30) score += 12;
    else if (diff <= 60) score += 0;
    else score -= 35;
  }

  // Reject Shorts & excessively long videos
  if (cand.durSec < 65) score -= 50;
  if (cand.durSec > 660) score -= 60;

  // Penalize unwanted variants unless the original track title has the same word
  for (const word of BAD_WORDS) {
    if (candTitleLower.includes(word) && !titleLower.includes(word)) {
      score -= word === 'remix' && titleLower.includes('remix') ? 0 : 40;
    }
  }

  // Prefer official audio / Topic / clean music channels
  if (chanLower.includes('topic')) score += 18;
  if (candTitleLower.includes('official audio') || candTitleLower.includes('(audio)')) score += 14;
  if (candTitleLower.includes('official music video') || candTitleLower.includes('official video')) score += 10;
  if (candTitleLower.includes('lyric') || candTitleLower.includes('lyrics')) score += 6;
  if (/t-series|yrf|sony music|speed records|zee music|desimusic|desi records|saregama|white hill|jatt|dm -|brown town|t-series apna/.test(chanLower)) {
    score += 12;
  }

  return score;
}

async function isEmbeddable(videoId) {
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: { 'User-Agent': UA }
    });
    if (!res.ok) return false;
    const html = await res.text();
    if (/"playableInEmbed"\s*:\s*false/.test(html)) return false;
    return /"playableInEmbed"\s*:\s*true/.test(html);
  } catch {
    return false;
  }
}

async function mapTrack(track) {
  const firstArtist = (track.artists || '').split(',')[0].trim();
  const cleanTitle = track.title.replace(/\(From.*?\)/i, '').replace(/- From.*$/i, '').trim();
  const query = `${cleanTitle} ${firstArtist} official audio`;

  let candidates = await searchYouTube(query);
  if (!candidates.length) {
    candidates = await searchYouTube(`${cleanTitle} ${firstArtist}`);
  }
  if (!candidates.length) return { youtubeId: null, youtubeAltId: null, youtubeChannel: null, embeddable: false };

  const ranked = candidates
    .map((c) => ({ ...c, score: scoreCandidate(c, track) }))
    .sort((a, b) => b.score - a.score);

  let primary = null;
  let alt = null;

  for (const cand of ranked.slice(0, 4)) {
    const ok = await isEmbeddable(cand.id);
    if (!ok) continue;
    if (!primary) primary = cand;
    else if (!alt && cand.id !== primary.id) {
      alt = cand;
      break;
    }
  }

  if (!primary) {
    // Fallback query with "lyrics" (lyric uploads are almost always embeddable!)
    const retry = await searchYouTube(`${cleanTitle} ${firstArtist} lyrics`);
    const retryRanked = retry
      .map((c) => ({ ...c, score: scoreCandidate(c, track) }))
      .sort((a, b) => b.score - a.score);
    for (const cand of retryRanked.slice(0, 4)) {
      const ok = await isEmbeddable(cand.id);
      if (ok) {
        if (!primary) primary = cand;
        else if (!alt && cand.id !== primary.id) {
          alt = cand;
          break;
        }
      }
    }
  }

  return {
    youtubeId: primary?.id || null,
    youtubeAltId: alt?.id || null,
    youtubeChannel: primary?.channel || null,
    youtubeDurSec: primary?.durSec || 0,
    embeddable: Boolean(primary)
  };
}

const raw = await fs.readFile(DATA_PATH, 'utf8');
const playlist = JSON.parse(raw);
const tracks = playlist.tracks || [];

let done = 0;
let mapped = 0;

for (let i = 0; i < tracks.length; i += CONCURRENCY) {
  const chunk = tracks.slice(i, i + CONCURRENCY);
  await Promise.all(
    chunk.map(async (track) => {
      const res = await mapTrack(track);
      track.youtubeId = res.youtubeId;
      track.youtubeAltId = res.youtubeAltId;
      track.youtubeChannel = res.youtubeChannel;
      if (res.youtubeDurSec) track.youtubeDurSec = res.youtubeDurSec;
      done++;
      if (res.embeddable) mapped++;
    })
  );
  if (done % 16 === 0 || done === tracks.length) {
    console.log(`Progress: ${done}/${tracks.length} (${mapped} embeddable)`);
    await fs.writeFile(DATA_PATH, JSON.stringify(playlist, null, 2), 'utf8');
  }
  await new Promise((r) => setTimeout(r, 80));
}

playlist.youtubeMappedCount = mapped;
playlist.updatedAt = new Date().toISOString();

await fs.writeFile(DATA_PATH, JSON.stringify(playlist, null, 2), 'utf8');
console.log(`DONE: Mapped ${mapped}/${tracks.length} tracks to verified embeddable YouTube IDs!`);
const missing = tracks.filter((t) => !t.youtubeId);
if (missing.length) {
  console.log('Missing:', missing.map((t) => `${t.title} — ${t.artists}`));
}
