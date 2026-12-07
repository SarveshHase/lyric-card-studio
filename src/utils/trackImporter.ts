export interface ImportedTrack {
  songTitle: string;
  artistName: string;
  coverUrl: string | null;
  coverDataUrl: string | null;
  platform: string;
  sourceUrl: string;
}

export async function fetchTrackMetadata(rawUrl: string): Promise<ImportedTrack> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Please paste a streaming link first.');
  }

  let normalized = trimmed;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  try {
    new URL(normalized);
  } catch {
    throw new Error('Please enter a valid URL (e.g. from Spotify, YouTube Music, Apple Music, or SoundCloud).');
  }

  const res = await fetch(`/api/resolve-track?url=${encodeURIComponent(normalized)}`);
  const contentType = res.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    const data = (await res.json()) as Partial<ImportedTrack> & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Could not extract song info from this link.');
    }
    return {
      songTitle: data.songTitle || '',
      artistName: data.artistName || '',
      coverUrl: data.coverUrl || null,
      coverDataUrl: data.coverDataUrl || null,
      platform: data.platform || 'Streaming Link',
      sourceUrl: data.sourceUrl || normalized,
    };
  }

  throw new Error('Track link resolver service is unavailable.');
}
