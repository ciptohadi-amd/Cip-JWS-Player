import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Play, 
  Pause, 
  SkipForward, 
  SkipBack, 
  Clock, 
  Music, 
  Settings, 
  MapPin, 
  Plus, 
  Trash2,
  Volume2,
  Bell,
  CheckCircle2
} from 'lucide-react';
import { Coordinates, CalculationMethod, PrayerTimes, SunnahTimes } from 'adhan';
import { format, addSeconds, isAfter, isBefore, differenceInSeconds } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { Song, Playlist, PrayerKey, AppState } from './types';

const DEFAULT_SONGS: Record<PrayerKey, Song[]> = {
  Fajr: [
    { id: 'f1', title: 'Morning Adhkar', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', duration: 372 },
  ],
  Dhuhr: [
    { id: 'd1', title: 'Midday Reflection', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3', duration: 420 },
  ],
  Asr: [
    { id: 'a1', title: 'Afternoon Peace', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3', duration: 300 },
  ],
  Maghrib: [
    { id: 'm1', title: 'Evening Supplication', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3', duration: 240 },
  ],
  Isha: [
    { id: 'i1', title: 'Nightly Quran', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3', duration: 600 },
  ],
};

export default function App() {
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes | null>(null);
  const [playlists, setPlaylists] = useState<Record<PrayerKey, Playlist>>({
    Fajr: { id: 'p-fajr', prayerName: 'Fajr', songs: DEFAULT_SONGS.Fajr },
    Dhuhr: { id: 'p-dhuhr', prayerName: 'Dhuhr', songs: DEFAULT_SONGS.Dhuhr },
    Asr: { id: 'p-asr', prayerName: 'Asr', songs: DEFAULT_SONGS.Asr },
    Maghrib: { id: 'p-maghrib', prayerName: 'Maghrib', songs: DEFAULT_SONGS.Maghrib },
    Isha: { id: 'p-isha', prayerName: 'Isha', songs: DEFAULT_SONGS.Isha },
  });

  const [activePlaylistKey, setActivePlaylistKey] = useState<PrayerKey | null>(null);
  const [currentSongIndex, setCurrentSongIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isServiceStarted, setIsServiceStarted] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoords(new Coordinates(pos.coords.latitude, pos.coords.longitude));
        },
        () => {
          // Default to Mecca if blocked
          setCoords(new Coordinates(21.4225, 39.8262));
        }
      );
    } else {
      setCoords(new Coordinates(21.4225, 39.8262));
    }
  }, []);

  // Update prayer times
  useEffect(() => {
    if (coords) {
      const date = new Date();
      // SISTEM SIHAT Depag RI (Kemenag) uses Fajr 20.0 and Isha 18.0
      // The Singapore method in adhan library matches these parameters exactly.
      const params = CalculationMethod.Singapore();
      const times = new PrayerTimes(coords, date, params);
      setPrayerTimes(times);
    }
  }, [coords, currentTime.getDate()]);

  // Clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Scheduler Logic
  useEffect(() => {
    if (!isServiceStarted || !prayerTimes || isPlaying) return;

    const checkSchedule = () => {
      const now = new Date();
      const keys: PrayerKey[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

      for (const key of keys) {
        const prayerTime = prayerTimes[key.toLowerCase() as keyof PrayerTimes] as Date;
        if (!prayerTime) continue;

        const playlist = playlists[key];
        const totalDuration = playlist.songs.reduce((acc, s) => acc + s.duration, 0);
        const startTime = addSeconds(prayerTime, -totalDuration);

        // If we are within 2 seconds of the start time and haven't played it yet today
        const diff = differenceInSeconds(startTime, now);
        
        if (diff <= 0 && diff > -5) {
          startPlaylist(key);
          break;
        }
      }
    };

    const scheduler = setInterval(checkSchedule, 1000);
    return () => clearInterval(scheduler);
  }, [isServiceStarted, prayerTimes, playlists, isPlaying]);

  const startPlaylist = (key: PrayerKey) => {
    setActivePlaylistKey(key);
    setCurrentSongIndex(0);
    setIsPlaying(true);
  };

  const currentSong = useMemo(() => {
    if (!activePlaylistKey) return null;
    return playlists[activePlaylistKey].songs[currentSongIndex];
  }, [activePlaylistKey, currentSongIndex, playlists]);

  useEffect(() => {
    if (isPlaying && currentSong && audioRef.current) {
      audioRef.current.src = currentSong.url;
      audioRef.current.play().catch(e => console.error("Autoplay failed", e));
    }
  }, [currentSong, isPlaying]);

  const handleSongEnd = () => {
    if (!activePlaylistKey) return;
    const nextIndex = currentSongIndex + 1;
    if (nextIndex < playlists[activePlaylistKey].songs.length) {
      setCurrentSongIndex(nextIndex);
    } else {
      setIsPlaying(false);
      setActivePlaylistKey(null);
      setCurrentSongIndex(0);
    }
  };

  const togglePlay = () => {
    if (!isServiceStarted) {
      setIsServiceStarted(true);
      // If we're already in a playlist, resume it
      if (activePlaylistKey) setIsPlaying(!isPlaying);
      return;
    }
    
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const addSong = (key: PrayerKey) => {
    const title = prompt("Enter song title:");
    const url = prompt("Enter song URL (MP3):");
    const durationStr = prompt("Enter duration in seconds:");
    
    if (title && url && durationStr) {
      const duration = parseInt(durationStr, 10);
      if (isNaN(duration)) return alert("Invalid duration");
      
      const newSong: Song = {
        id: Math.random().toString(36).substr(2, 9),
        title,
        url,
        duration
      };
      
      setPlaylists(prev => ({
        ...prev,
        [key]: {
          ...prev[key],
          songs: [...prev[key].songs, newSong]
        }
      }));
    }
  };

  const deleteSong = (key: PrayerKey, songId: string) => {
    setPlaylists(prev => ({
      ...prev,
      [key]: {
        ...prev[key],
        songs: prev[key].songs.filter(s => s.id !== songId)
      }
    }));
  };

  return (
    <div className="min-h-screen flex flex-col items-center p-4 md:p-8 max-w-5xl mx-auto">
      <header className="w-full flex justify-between items-center mb-12">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-brand-olive rounded-full flex items-center justify-center text-white">
            <Bell size={24} />
          </div>
          <div>
            <h1 className="text-3xl font-medium tracking-tight">Nur Player</h1>
            <p className="text-sm opacity-60 font-sans uppercase tracking-widest">Harmonized Prayer Prep</p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-4xl font-light tracking-tighter">{format(currentTime, 'HH:mm:ss')}</div>
          <div className="text-xs opacity-50 font-sans uppercase tracking-widest">{format(currentTime, 'EEEE, MMMM do')}</div>
        </div>
      </header>

      <main className="w-full grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Prayer Times */}
        <section className="lg:col-span-1 space-y-4">
          <h2 className="text-xl font-medium mb-4 flex items-center gap-2">
            <Clock size={20} className="text-brand-olive" />
            Prayer Schedule
          </h2>
          <div className="space-y-3">
            {(['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as PrayerKey[]).map((key) => {
              const time = prayerTimes ? prayerTimes[key.toLowerCase() as keyof PrayerTimes] as Date : null;
              const playlist = playlists[key];
              const duration = playlist.songs.reduce((acc, s) => acc + s.duration, 0);
              const startTime = time ? addSeconds(time, -duration) : null;
              const isActive = activePlaylistKey === key;

              return (
                <div 
                  key={key} 
                  className={cn(
                    "card p-5 transition-all duration-500",
                    isActive ? "ring-2 ring-brand-olive bg-brand-olive/5" : "hover:bg-white/80"
                  )}
                >
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-sm font-sans font-semibold uppercase tracking-wider opacity-60">{key}</span>
                    <span className="text-lg font-medium">{time ? format(time, 'HH:mm') : '--:--'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs opacity-50 font-sans">
                    <Music size={12} />
                    <span>{playlist.songs.length} tracks • {Math.floor(duration / 60)}m {duration % 60}s</span>
                  </div>
                  {startTime && (
                    <div className="mt-3 pt-3 border-t border-black/5 flex justify-between items-center">
                      <span className="text-[10px] uppercase tracking-widest opacity-40">Starts at</span>
                      <span className={cn("text-xs font-medium", isActive ? "text-brand-olive" : "opacity-60")}>
                        {format(startTime, 'HH:mm:ss')}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Center/Right Column: Player & Playlist Editor */}
        <section className="lg:col-span-2 space-y-8">
          {/* Main Player Card */}
          <div className="card p-8 bg-brand-olive text-white relative overflow-hidden">
            {/* Background Decoration */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32 blur-3xl" />
            
            <div className="relative z-10 flex flex-col items-center text-center">
              {!isServiceStarted ? (
                <div className="py-12">
                  <h3 className="text-2xl mb-6">Ready to begin?</h3>
                  <button 
                    onClick={() => setIsServiceStarted(true)}
                    className="bg-white text-brand-olive px-8 py-3 rounded-full font-sans font-semibold text-sm uppercase tracking-widest hover:scale-105 transition-transform"
                  >
                    Activate Service
                  </button>
                  <p className="mt-4 text-xs opacity-60 max-w-xs mx-auto">
                    Nur Player will automatically play your selected playlists before each prayer time.
                  </p>
                </div>
              ) : (
                <>
                  <div className="mb-8">
                    <div className="text-xs font-sans uppercase tracking-[0.2em] opacity-60 mb-2">
                      {activePlaylistKey ? `Playing for ${activePlaylistKey}` : 'Service Active • Waiting for next prayer'}
                    </div>
                    <h3 className="text-3xl font-medium min-h-[1.5em]">
                      {currentSong?.title || 'No Active Track'}
                    </h3>
                  </div>

                  <div className="w-full max-w-md mb-8">
                    <div className="h-1 bg-white/20 rounded-full overflow-hidden">
                      <motion.div 
                        className="h-full bg-white"
                        initial={{ width: 0 }}
                        animate={{ width: isPlaying ? '100%' : '0%' }}
                        transition={{ duration: currentSong?.duration || 0, ease: "linear" }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-8">
                    <button className="opacity-60 hover:opacity-100 transition-opacity"><SkipBack size={24} /></button>
                    <button 
                      onClick={togglePlay}
                      className="w-16 h-16 bg-white text-brand-olive rounded-full flex items-center justify-center hover:scale-105 transition-transform"
                    >
                      {isPlaying ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" className="ml-1" />}
                    </button>
                    <button className="opacity-60 hover:opacity-100 transition-opacity"><SkipForward size={24} /></button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Playlist Editor */}
          <div className="space-y-4">
            <div className="flex justify-between items-end">
              <h2 className="text-xl font-medium flex items-center gap-2">
                <Music size={20} className="text-brand-olive" />
                Manage Playlists
              </h2>
              <div className="text-right">
                <div className="text-[10px] opacity-40 font-sans uppercase tracking-widest mb-1">Method: SISTEM SIHAT Depag RI</div>
                <div className="text-xs opacity-50 font-sans flex items-center justify-end gap-1">
                  <MapPin size={12} />
                  {coords ? `${coords.latitude.toFixed(2)}, ${coords.longitude.toFixed(2)}` : 'Locating...'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as PrayerKey[]).map((key) => (
                <div key={key} className="card p-4">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="font-medium">{key}</h4>
                    <button 
                      onClick={() => addSong(key)}
                      className="p-1.5 hover:bg-black/5 rounded-full transition-colors"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                  <div className="space-y-2">
                    {playlists[key].songs.map((song, idx) => (
                      <div key={song.id} className="flex items-center justify-between text-sm p-2 bg-black/5 rounded-xl group">
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] opacity-30 font-sans">{idx + 1}</span>
                          <span className="truncate max-w-[120px]">{song.title}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] opacity-40 font-sans">{Math.floor(song.duration / 60)}:{(song.duration % 60).toString().padStart(2, '0')}</span>
                          <button 
                            onClick={() => deleteSong(key, song.id)}
                            className="opacity-0 group-hover:opacity-100 text-red-500 transition-opacity"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <audio 
        ref={audioRef} 
        onEnded={handleSongEnd}
        className="hidden"
      />

      <footer className="mt-16 py-8 border-t border-black/5 w-full text-center">
        <p className="text-xs font-sans opacity-40 uppercase tracking-widest">
          Nur Player • Spiritual Alignment through Sound
        </p>
      </footer>
    </div>
  );
}
