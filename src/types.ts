export interface Song {
  id: string;
  title: string;
  url: string;
  duration: number; // in seconds
}

export interface Playlist {
  id: string;
  prayerName: string;
  songs: Song[];
}

export type PrayerKey = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

export interface AppState {
  location: {
    latitude: number;
    longitude: number;
    city: string;
  };
  playlists: Record<PrayerKey, Playlist>;
  isPlaying: boolean;
  currentSongIndex: number;
  activePlaylistKey: PrayerKey | null;
}
