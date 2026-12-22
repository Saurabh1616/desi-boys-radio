# Desi Boys Radio — देसी बॉयज़

An atmospheric web radio player for the **Desi Boys** Spotify playlist (`180` tracks · ~9 hrs of Punjabi, Haryanvi, Desi Hip-Hop, and Bollywood road-trip music), inspired by the minimal highway radio vibe of [truckdrivermusic.in](https://www.truckdrivermusic.in/).

## Live Playlist
- **Spotify:** https://open.spotify.com/playlist/17MfYXPoAPYwPn076NlOZR
- **Curated by:** Siuuuuyash

## Features
- **Full-bleed Indian highway backgrounds** with smooth crossfade switcher:
  - **Dusk** — Matte-black SUV parked on a twilight North Indian hill highway (with dedicated 9:16 mobile artwork)
  - **Dhaba** — Golden-hour roadside dhaba glowing with warm fairy lights
  - **Rain** — Rain-washed late-night city flyover with subtle monsoon atmosphere
- **Full-Song Playback Engine (No Login Required):**
  - **Full song (Default):** Uses the YouTube IFrame API behind the spinning vinyl dock to stream **full-length tracks** for every visitor with zero login required, automatic backup `youtubeAltId` fallback, dynamic `/api/youtube` lookup fallback, working seek bar, real track duration, shuffle, prev/next, mute, auto-advance, and Media Session controls.
  - **Video:** Expands the clean glass-framed music video player above the dock anytime you want to watch.
  - **Spotify:** Keeps the official dark-themed Spotify embed (`theme=0`) one tap away with single-track / full-playlist switching.
- **Auto-Sync APIs (`/api/playlist` & `/api/youtube`):** Serverless endpoints cached at Vercel’s edge that pull newly added Spotify songs automatically and resolve embeddable YouTube IDs on demand.
- **Searchable 177+ Track Catalog:** Filter by vibe/artist (`Shubh`, `Sidhu`, `Honey Singh`, `Karan Aujla`, `Desi Hip-Hop`, `Haryanvi`, `Bollywood`) and click any track to play immediately.
- **Keyboard Shortcuts:** `Space` Play/Pause · `←` / `→` Prev/Next · `S` Shuffle · `B` Cycle Background · `/` Search Tracks · `M` Mute.
- **SEO Ready:** Semantic HTML, Open Graph & Twitter metadata, `MusicPlaylist` + `FAQPage` JSON-LD structured data, `sitemap.xml`, `robots.txt`, and `manifest.webmanifest`.

## Local Preview
```bash
npx serve . -l 4173
```

## Deploy to Vercel
```bash
vercel --prod
```

## Ranking Higher on Google Search
1. Connect a memorable custom domain (e.g. `desiboysradio.in` or `desiboysmusic.in`) in Vercel Dashboard -> **Settings -> Domains**.
2. Submit your live URL and `sitemap.xml` inside [Google Search Console](https://search.google.com/search-console).
3. Share the link in playlists, WhatsApp groups, Reddit (`r/IndianHipHopHeads`, `r/punjabimusic`), and GitHub profile for initial backlinks.
