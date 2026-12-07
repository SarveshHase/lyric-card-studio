import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer, PreviewServer } from 'vite';

export interface ResolvedTrackMetadata {
  songTitle: string;
  artistName: string;
  coverUrl: string | null;
  coverDataUrl: string | null;
  platform: string;
  sourceUrl: string;
}

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB safety cap

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  // Block private IPv4 ranges
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

function validatePublicHttpUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are supported');
  }
  if (isBlockedHost(parsed.hostname)) {
    throw new Error('Private or local network URLs are not allowed');
  }
  return parsed;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function extractMetaContent(html: string, attrName: string, attrValue: string): string | null {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern1 = new RegExp(
    `<meta[^>]*${attrName}=["']${escaped}["'][^>]*content=["']([^"']*)["'][^>]*>`,
    'i'
  );
  const pattern2 = new RegExp(
    `<meta[^>]*content=["']([^"']*)["'][^>]*${attrName}=["']${escaped}["'][^>]*>`,
    'i'
  );
  const match = pattern1.exec(html) || pattern2.exec(html);
  return match ? decodeHtmlEntities(match[1].trim()) : null;
}

function cleanTrackTitle(raw: string): string {
  return raw
    .replace(/\s*\((official\s*(music\s*)?(video|audio|lyric\s*video|visualizer|mv)|lyrics?|audio|hd|4k|hq)\)/gi, '')
    .replace(/\s*\[(official\s*(music\s*)?(video|audio|lyric\s*video|visualizer|mv)|lyrics?|audio|hd|4k|hq)\]/gi, '')
    .replace(/\s*\|\s*official\s*(music\s*)?(video|audio).*$/i, '')
    .trim();
}

function splitArtistAndTitle(rawTitle: string, fallbackArtist: string): { songTitle: string; artistName: string } {
  const cleaned = cleanTrackTitle(rawTitle);
  const cleanFallback = fallbackArtist
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/VEVO$/i, '')
    .trim();

  // Common YouTube pattern: "Artist - Song Title"
  const dashMatch = /^(.+?)\s+[-–—]\s+(.+)$/.exec(cleaned);
  if (dashMatch) {
    const left = dashMatch[1].trim();
    const right = dashMatch[2].trim();
    if (left.length > 0 && right.length > 0 && left.length <= 70) {
      return { artistName: left, songTitle: right };
    }
  }

  return { songTitle: cleaned, artistName: cleanFallback };
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return (await res.json()) as T;
}

async function fetchImageAsDataUrl(imageUrl: string): Promise<string | null> {
  try {
    validatePublicHttpUrl(imageUrl);
    const res = await fetch(imageUrl, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'image/*' },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return null;

    const contentType = res.headers.get('content-type')?.split(';')[0]?.trim() || 'image/jpeg';
    if (!contentType.startsWith('image/')) return null;

    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
      return null;
    }

    const base64 = Buffer.from(arrayBuffer).toString('base64');
    return `data:${contentType};base64,${base64}`;
  } catch {
    return null;
  }
}

async function tryItunesArtworkUpgrade(songTitle: string, artistName: string): Promise<string | null> {
  try {
    const query = encodeURIComponent(`${artistName} ${songTitle}`.trim());
    if (!query) return null;
    const data = await fetchJson<{
      results?: Array<{
        trackName?: string;
        artistName?: string;
        artworkUrl100?: string;
      }>;
    }>(`https://itunes.apple.com/search?term=${query}&entity=song&limit=3`);

    const first = data.results?.[0];
    if (!first?.artworkUrl100) return null;
    return first.artworkUrl100.replace('100x100bb', '800x800bb');
  } catch {
    return null;
  }
}

async function resolveSpotify(url: URL): Promise<Omit<ResolvedTrackMetadata, 'coverDataUrl'>> {
  let songTitle = '';
  let artistName = '';
  let coverUrl: string | null = null;

  // 1. Fetch Spotify page with a lightweight preview User-Agent so Spotify returns SSR OpenGraph tags
  try {
    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'LyricCardStudio/1.0 (compatible; oEmbed/OpenGraph)',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(9000),
    });
    if (res.ok) {
      const html = await res.text();
      songTitle = extractMetaContent(html, 'property', 'og:title') || '';
      artistName = extractMetaContent(html, 'name', 'music:musician_description') || '';
      coverUrl = extractMetaContent(html, 'property', 'og:image');

      if (!artistName) {
        const ogDesc = extractMetaContent(html, 'property', 'og:description') || '';
        const bulletParts = ogDesc.split('·').map((s) => s.trim());
        if (bulletParts.length >= 2) {
          artistName = bulletParts[0]
            .replace(/^Listen to .*? on Spotify\.\s*/i, '')
            .trim();
        }
      }
    }
  } catch {
    // Fall through to oEmbed / embed page
  }

  // 2. Fallback to Spotify oEmbed + Embed JSON for missing title, artist(s), or cover art
  if (!songTitle || !artistName || !coverUrl) {
    try {
      const oembed = await fetchJson<{
        title?: string;
        thumbnail_url?: string;
        iframe_url?: string;
      }>(`https://open.spotify.com/oembed?url=${encodeURIComponent(url.toString())}`);
      if (!songTitle && oembed.title) songTitle = oembed.title;
      if (!coverUrl && oembed.thumbnail_url) coverUrl = oembed.thumbnail_url;

      if (!artistName && oembed.iframe_url) {
        const embedRes = await fetch(oembed.iframe_url, {
          headers: { 'User-Agent': 'LyricCardStudio/1.0' },
          signal: AbortSignal.timeout(7000),
        });
        if (embedRes.ok) {
          const embedHtml = await embedRes.text();
          const artistsMatch = /"artists":\[([^\]]+)\]/.exec(embedHtml);
          if (artistsMatch) {
            const names = Array.from(
              artistsMatch[1].matchAll(/"name":"([^"]+)"/g),
              (m) => decodeHtmlEntities(m[1])
            );
            if (names.length > 0) {
              artistName = names.join(', ');
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }

  if (!songTitle) {
    throw new Error('Could not read track details from that Spotify link');
  }

  return {
    songTitle,
    artistName,
    coverUrl,
    platform: 'Spotify',
    sourceUrl: url.toString(),
  };
}

async function resolveYouTube(url: URL): Promise<Omit<ResolvedTrackMetadata, 'coverDataUrl'>> {
  const isYtMusic = url.hostname.includes('music.youtube.com');
  const oembed = await fetchJson<{
    title?: string;
    author_name?: string;
    thumbnail_url?: string;
  }>(`https://www.youtube.com/oembed?url=${encodeURIComponent(url.toString())}&format=json`);

  const rawTitle = oembed.title || '';
  const rawAuthor = oembed.author_name || '';
  const isTopicChannel = /\s*-\s*Topic$/i.test(rawAuthor);

  let songTitle = cleanTrackTitle(rawTitle);
  let artistName = rawAuthor.replace(/\s*-\s*Topic$/i, '').trim();

  if (!isTopicChannel) {
    const split = splitArtistAndTitle(rawTitle, rawAuthor);
    songTitle = split.songTitle;
    artistName = split.artistName;
  }

  // Try crisp square artwork via iTunes Search first (avoids 16:9 YouTube black bars), fallback to YT thumbnail
  let coverUrl = await tryItunesArtworkUpgrade(songTitle, artistName);
  if (!coverUrl && oembed.thumbnail_url) {
    coverUrl = oembed.thumbnail_url.replace('/hqdefault.jpg', '/maxresdefault.jpg');
    // Verify maxresdefault exists, else keep hqdefault
    try {
      const check = await fetch(coverUrl, { method: 'HEAD', signal: AbortSignal.timeout(4000) });
      if (!check.ok) coverUrl = oembed.thumbnail_url;
    } catch {
      coverUrl = oembed.thumbnail_url;
    }
  }

  return {
    songTitle,
    artistName,
    coverUrl,
    platform: isYtMusic ? 'YouTube Music' : 'YouTube',
    sourceUrl: url.toString(),
  };
}

async function resolveAppleMusic(url: URL): Promise<Omit<ResolvedTrackMetadata, 'coverDataUrl'>> {
  const trackId =
    url.searchParams.get('i') ||
    /\/(?:song|album)\/[^/]+\/(\d+)/.exec(url.pathname)?.[1];

  if (trackId) {
    try {
      const data = await fetchJson<{
        results?: Array<{
          trackName?: string;
          collectionName?: string;
          artistName?: string;
          artworkUrl100?: string;
        }>;
      }>(`https://itunes.apple.com/lookup?id=${encodeURIComponent(trackId)}`);
      const item = data.results?.[0];
      if (item && (item.trackName || item.collectionName)) {
        return {
          songTitle: item.trackName || item.collectionName || '',
          artistName: item.artistName || '',
          coverUrl: item.artworkUrl100
            ? item.artworkUrl100.replace('100x100bb', '800x800bb')
            : null,
          platform: 'Apple Music',
          sourceUrl: url.toString(),
        };
      }
    } catch {
      // Fallback to OpenGraph
    }
  }

  return resolveGenericOpenGraph(url, 'Apple Music');
}

async function resolveDeezer(url: URL): Promise<Omit<ResolvedTrackMetadata, 'coverDataUrl'>> {
  // Follow shortlinks if needed
  let finalUrl = url.toString();
  if (url.hostname.includes('page.link') || url.hostname.includes('dzr.page.link')) {
    const res = await fetch(finalUrl, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(7000),
    });
    finalUrl = res.url;
  }

  const trackId = /\/track\/(\d+)/.exec(finalUrl)?.[1];
  if (trackId) {
    const data = await fetchJson<{
      title?: string;
      artist?: { name?: string };
      album?: { cover_xl?: string; cover_big?: string };
    }>(`https://api.deezer.com/track/${trackId}`);

    if (data.title) {
      return {
        songTitle: data.title,
        artistName: data.artist?.name || '',
        coverUrl: data.album?.cover_xl || data.album?.cover_big || null,
        platform: 'Deezer',
        sourceUrl: finalUrl,
      };
    }
  }

  return resolveGenericOpenGraph(new URL(finalUrl), 'Deezer');
}

async function resolveSoundCloud(url: URL): Promise<Omit<ResolvedTrackMetadata, 'coverDataUrl'>> {
  const oembed = await fetchJson<{
    title?: string;
    author_name?: string;
    thumbnail_url?: string;
  }>(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(url.toString())}`);

  let songTitle = oembed.title || '';
  let artistName = oembed.author_name || '';

  // SoundCloud oEmbed titles often look like "Song Title by Artist Name"
  const byMatch = /^(.+?)\s+by\s+(.+)$/i.exec(songTitle);
  if (byMatch) {
    songTitle = byMatch[1].trim();
    if (!artistName) artistName = byMatch[2].trim();
  }

  return {
    songTitle,
    artistName,
    coverUrl: oembed.thumbnail_url || null,
    platform: 'SoundCloud',
    sourceUrl: url.toString(),
  };
}

async function resolveGenericOpenGraph(
  url: URL,
  platformOverride?: string
): Promise<Omit<ResolvedTrackMetadata, 'coverDataUrl'>> {
  const res = await fetch(url.toString(), {
    headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en-US,en;q=0.9' },
    redirect: 'follow',
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) {
    throw new Error(`Could not fetch page (HTTP ${res.status})`);
  }

  const html = await res.text();
  const ogTitle =
    extractMetaContent(html, 'property', 'og:title') ||
    extractMetaContent(html, 'name', 'twitter:title') ||
    (/<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1]
      ? decodeHtmlEntities(/<title[^>]*>([^<]+)<\/title>/i.exec(html)![1].trim())
      : '');

  const ogImage =
    extractMetaContent(html, 'property', 'og:image') ||
    extractMetaContent(html, 'name', 'twitter:image');

  const musician =
    extractMetaContent(html, 'name', 'music:musician_description') ||
    extractMetaContent(html, 'property', 'music:musician') ||
    '';

  const ogSite =
    platformOverride ||
    extractMetaContent(html, 'property', 'og:site_name') ||
    url.hostname.replace(/^www\./, '');

  // Check JSON-LD MusicRecording if present
  let ldTitle = '';
  let ldArtist = '';
  let ldImage = '';
  const ldRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch: RegExpExecArray | null;
  while ((ldMatch = ldRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(ldMatch[1]);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (item?.['@type'] === 'MusicRecording' || item?.['@type'] === 'MusicAlbum') {
          if (typeof item.name === 'string') ldTitle = item.name;
          if (typeof item.byArtist?.name === 'string') ldArtist = item.byArtist.name;
          else if (Array.isArray(item.byArtist) && typeof item.byArtist[0]?.name === 'string') {
            ldArtist = item.byArtist[0].name;
          }
          if (typeof item.image === 'string') ldImage = item.image;
          else if (typeof item.image?.url === 'string') ldImage = item.image.url;
        }
      }
    } catch {
      // Ignore invalid JSON-LD blocks
    }
  }

  let songTitle = ldTitle || ogTitle;
  let artistName = ldArtist || musician;
  const coverUrl = ldImage || ogImage || null;

  if (!artistName && songTitle) {
    // Handle patterns like "Song Title - Artist | Platform" or "Song by Artist"
    const strippedSite = songTitle.replace(/\s*[|•·]\s*[^|•·]+$/, '').trim();
    const byMatch = /^(.+?)\s+by\s+(.+)$/i.exec(strippedSite);
    if (byMatch) {
      songTitle = byMatch[1].trim();
      artistName = byMatch[2].trim();
    } else {
      const split = splitArtistAndTitle(strippedSite, '');
      songTitle = split.songTitle;
      artistName = split.artistName;
    }
  }

  if (!songTitle) {
    throw new Error('No song title or metadata found on that link');
  }

  return {
    songTitle,
    artistName,
    coverUrl,
    platform: ogSite,
    sourceUrl: res.url || url.toString(),
  };
}

export async function resolveTrackFromUrl(rawUrl: string): Promise<ResolvedTrackMetadata> {
  const url = validatePublicHttpUrl(rawUrl.trim());
  const host = url.hostname.toLowerCase();

  let meta: Omit<ResolvedTrackMetadata, 'coverDataUrl'>;

  if (host.includes('spotify.com') || host.includes('spotify.link') || host.includes('spoti.fi')) {
    meta = await resolveSpotify(url);
  } else if (host.includes('youtube.com') || host.includes('youtu.be')) {
    meta = await resolveYouTube(url);
  } else if (host.includes('music.apple.com') || host.includes('itunes.apple.com')) {
    meta = await resolveAppleMusic(url);
  } else if (host.includes('deezer.com') || host.includes('dzr.page.link')) {
    meta = await resolveDeezer(url);
  } else if (host.includes('soundcloud.com') || host.includes('on.soundcloud.com')) {
    meta = await resolveSoundCloud(url);
  } else {
    meta = await resolveGenericOpenGraph(url);
  }

  const coverDataUrl = meta.coverUrl ? await fetchImageAsDataUrl(meta.coverUrl) : null;

  return {
    ...meta,
    coverDataUrl,
  };
}

function attachMiddleware(server: ViteDevServer | PreviewServer) {
  server.middlewares.use(
    '/api/resolve-track',
    async (req: IncomingMessage, res: ServerResponse) => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');

      try {
        const parsedReqUrl = new URL(req.url || '', 'http://localhost');
        const targetUrl = parsedReqUrl.searchParams.get('url');

        if (!targetUrl) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'Missing ?url= parameter' }));
          return;
        }

        const result = await resolveTrackFromUrl(targetUrl);
        res.statusCode = 200;
        res.end(JSON.stringify(result));
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to resolve track link';
        res.statusCode = 422;
        res.end(JSON.stringify({ error: message }));
      }
    }
  );
}

export function trackResolverPlugin(): Plugin {
  return {
    name: 'lyric-card-track-resolver',
    configureServer(server) {
      attachMiddleware(server);
    },
    configurePreviewServer(server) {
      attachMiddleware(server);
    },
  };
}
