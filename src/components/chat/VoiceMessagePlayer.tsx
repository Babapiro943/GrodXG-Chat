import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Volume2, VolumeX, AlertCircle, RefreshCw } from 'lucide-react';

interface VoiceMessagePlayerProps {
  audioUrl: string;
  audioDuration?: number;
  isOutgoing?: boolean;
}

export const VoiceMessagePlayer: React.FC<VoiceMessagePlayerProps> = ({
  audioUrl,
  audioDuration = 0,
  isOutgoing = false,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(audioDuration || 0);
  const [isMuted, setIsMuted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playerIdRef = useRef<string>(`audio_player_${Math.random().toString(36).substring(2, 9)}`);

  // Reset error when audioUrl changes
  useEffect(() => {
    setHasError(false);
    setIsPlaying(false);
    setCurrentTime(0);
    if (audioDuration) {
      setDuration(audioDuration);
    }
  }, [audioUrl, audioDuration]);

  // Global listener to ensure only one audio plays at a time
  useEffect(() => {
    const handleOtherAudioPlay = (e: CustomEvent) => {
      if (e.detail && e.detail.playerId !== playerIdRef.current) {
        if (audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause();
          setIsPlaying(false);
        }
      }
    };

    window.addEventListener('grodchat_audio_play' as any, handleOtherAudioPlay);
    return () => {
      window.removeEventListener('grodchat_audio_play' as any, handleOtherAudioPlay);
    };
  }, []);

  const formatTime = (secs: number): string => {
    if (isNaN(secs) || secs < 0) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const togglePlay = () => {
    if (!audioRef.current || !audioUrl) return;

    if (hasError) {
      setHasError(false);
      audioRef.current.load();
    }

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      // Broadcast event so other players pause
      window.dispatchEvent(
        new CustomEvent('grodchat_audio_play', {
          detail: { playerId: playerIdRef.current },
        })
      );
      
      setIsLoading(true);
      const playPromise = audioRef.current.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setIsPlaying(true);
            setIsLoading(false);
            setHasError(false);
          })
          .catch((err) => {
            console.warn('Voice message playback handle:', err?.message || err);
            setIsPlaying(false);
            setIsLoading(false);
            setHasError(true);
          });
      } else {
        setIsPlaying(true);
        setIsLoading(false);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  const toggleMute = () => {
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      if (audioRef.current.duration && !isNaN(audioRef.current.duration) && audioRef.current.duration !== Infinity) {
        setDuration(audioRef.current.duration);
      }
      setHasError(false);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
      if (audioRef.current.duration && !isNaN(audioRef.current.duration) && audioRef.current.duration !== Infinity) {
        setDuration(audioRef.current.duration);
      }
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    setCurrentTime(0);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
    }
  };

  const handleAudioError = () => {
    console.warn('Audio source failed or not supported:', audioUrl);
    setHasError(true);
    setIsLoading(false);
    setIsPlaying(false);
  };

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      className={`flex flex-col gap-1.5 p-2.5 rounded-2xl min-w-[220px] sm:min-w-[260px] select-none ${
        isOutgoing
          ? 'bg-blue-600/90 text-white shadow-xs'
          : 'bg-slate-800 text-slate-100 border border-slate-700/60 shadow-xs'
      }`}
    >
      <audio
        ref={audioRef}
        src={audioUrl || undefined}
        preload="metadata"
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onError={handleAudioError}
        onPause={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
      />

      <div className="flex items-center gap-3">
        {/* Play/Pause/Retry Button */}
        <button
          type="button"
          onClick={togglePlay}
          disabled={isLoading}
          className={`flex items-center justify-center w-10 h-10 rounded-full transition-all shrink-0 active:scale-95 cursor-pointer ${
            hasError
              ? 'bg-amber-500 text-white hover:bg-amber-600'
              : isOutgoing
              ? 'bg-white text-blue-600 hover:bg-blue-50'
              : 'bg-blue-600 text-white hover:bg-blue-500'
          }`}
          title={hasError ? 'Yeniden Dene' : isPlaying ? 'Duraklat' : 'Oynat'}
        >
          {isLoading ? (
            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          ) : hasError ? (
            <RefreshCw className="w-4 h-4" />
          ) : isPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>

        {/* Progress Timeline Scrubber or Error Message */}
        {hasError ? (
          <div className="flex-1 flex items-center gap-1.5 text-xs text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="text-[11px] font-medium leading-tight">Ses oynatılamadı. Tekrar deneyin.</span>
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-center gap-1">
            <div className="relative w-full h-2 bg-black/20 rounded-full overflow-hidden flex items-center cursor-pointer">
              {/* Visual Fill */}
              <div
                className={`absolute top-0 left-0 h-full rounded-full transition-all duration-75 ${
                  isOutgoing ? 'bg-white' : 'bg-blue-500'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
              {/* Range Input */}
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.1}
                value={currentTime}
                onChange={handleSeek}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono tracking-wider opacity-80">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>
        )}

        {/* Mute Button */}
        {!hasError && (
          <button
            type="button"
            onClick={toggleMute}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isOutgoing ? 'hover:bg-white/10 text-white' : 'hover:bg-slate-700 text-slate-300'
            }`}
            title={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        )}
      </div>
    </div>
  );
};

