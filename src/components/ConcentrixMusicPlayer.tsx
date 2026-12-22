import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Music,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';

export const CONCENTRIX_VIDEO_ID = 'DTEX3wo0yyo';
export const CONCENTRIX_TRACK_TITLE = 'Part of Something Great';
export const CONCENTRIX_TRACK_SUBTITLE = 'Concentrix · Official Music Video';
export const CONCENTRIX_YOUTUBE_URL = `https://www.youtube.com/watch?v=${CONCENTRIX_VIDEO_ID}`;

function buildEmbedUrl(origin: string): string {
  const params = new URLSearchParams({
    enablejsapi: '1',
    autoplay: '1',
    mute: '0',
    loop: '1',
    playlist: CONCENTRIX_VIDEO_ID,
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    controls: '1',
  });
  if (origin && /^https?:\/\//.test(origin)) {
    params.set('origin', origin);
  }
  return `https://www.youtube.com/embed/${CONCENTRIX_VIDEO_ID}?${params.toString()}`;
}

interface YouTubePostMessage {
  event?: string;
  info?:
    | number
    | {
        playerState?: number;
        muted?: boolean;
        volume?: number;
      };
}

export function ConcentrixMusicPlayer() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const userPausedRef = useRef(false);
  const audibleConfirmedRef = useRef(false);
  const volumeRef = useRef(60);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(60);
  const [isExpanded, setIsExpanded] = useState(false);
  const [needsInteraction, setNeedsInteraction] = useState(false);
  const [embedSrc] = useState(() =>
    buildEmbedUrl(typeof window !== 'undefined' ? window.location.origin : '')
  );

  volumeRef.current = volume;

  const postPlayerCommand = useCallback((func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({
          event: 'command',
          func,
          args,
        }),
        'https://www.youtube.com'
      );
    } catch {
      // Ignore cross-origin messaging errors when blocked offline
    }
  }, []);

  const attemptAudibleStart = useCallback(() => {
    if (userPausedRef.current) return;
    const targetVolume = volumeRef.current > 0 ? volumeRef.current : 60;
    postPlayerCommand('unMute');
    postPlayerCommand('setVolume', [targetVolume]);
    postPlayerCommand('playVideo');
  }, [postPlayerCommand]);

  const handleIframeLoad = useCallback(() => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'listening' }),
        'https://www.youtube.com'
      );
    } catch {
      // Ignore errors
    }
    // Attempt immediate audible playback on every app launch
    attemptAudibleStart();
  }, [attemptAudibleStart]);

  // Listen to YouTube IFrame API events to know whether audible autoplay succeeded
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (
        event.origin !== 'https://www.youtube.com' &&
        event.origin !== 'https://www.youtube-nocookie.com'
      ) {
        return;
      }

      let payload: YouTubePostMessage | null = null;
      if (typeof event.data === 'string') {
        try {
          payload = JSON.parse(event.data) as YouTubePostMessage;
        } catch {
          return;
        }
      } else if (event.data && typeof event.data === 'object') {
        payload = event.data as YouTubePostMessage;
      }

      if (!payload) return;

      if (payload.event === 'onReady') {
        attemptAudibleStart();
        return;
      }

      if (payload.event === 'onStateChange' && typeof payload.info === 'number') {
        // 1 = PLAYING, 2 = PAUSED, 0 = ENDED
        if (payload.info === 1) {
          setIsPlaying(true);
          if (!isMuted) {
            audibleConfirmedRef.current = true;
            setNeedsInteraction(false);
          }
        } else if (payload.info === 2) {
          setIsPlaying(false);
        }
        return;
      }

      if (payload.event === 'infoDelivery' && payload.info && typeof payload.info === 'object') {
        if (typeof payload.info.muted === 'boolean') {
          setIsMuted(payload.info.muted);
        }
        if (typeof payload.info.playerState === 'number') {
          const playingNow = payload.info.playerState === 1;
          setIsPlaying(playingNow);
          if (playingNow && payload.info.muted === false) {
            audibleConfirmedRef.current = true;
            setNeedsInteraction(false);
          }
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [attemptAudibleStart, isMuted]);

  // If the browser blocked audible autoplay on launch, retry on first user gesture
  // and surface a clear one-click prompt inside the compact player.
  useEffect(() => {
    const checkTimer = window.setTimeout(() => {
      if (!audibleConfirmedRef.current && !userPausedRef.current) {
        setNeedsInteraction(true);
      }
    }, 1500);

    const handleFirstGesture = (event: Event) => {
      if (userPausedRef.current || audibleConfirmedRef.current) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-music-player-control="true"]')) {
        return;
      }
      audibleConfirmedRef.current = true;
      setNeedsInteraction(false);
      setIsMuted(false);
      setIsPlaying(true);
      attemptAudibleStart();
    };

    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { passive: true });
    window.addEventListener('click', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture);

    return () => {
      window.clearTimeout(checkTimer);
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('click', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [attemptAudibleStart]);

  const handleActivateNow = () => {
    userPausedRef.current = false;
    audibleConfirmedRef.current = true;
    setNeedsInteraction(false);
    setIsMuted(false);
    setIsPlaying(true);
    const targetVolume = volume > 0 ? volume : 60;
    if (volume === 0) setVolume(60);
    postPlayerCommand('unMute');
    postPlayerCommand('setVolume', [targetVolume]);
    postPlayerCommand('playVideo');
  };

  const handleTogglePlay = () => {
    if (needsInteraction || !isPlaying) {
      handleActivateNow();
      return;
    }
    userPausedRef.current = true;
    postPlayerCommand('pauseVideo');
    setIsPlaying(false);
  };

  const handleToggleMute = () => {
    if (isMuted || needsInteraction) {
      handleActivateNow();
    } else {
      postPlayerCommand('mute');
      setIsMuted(true);
    }
  };

  const handleVolumeChange = (nextVolume: number) => {
    setVolume(nextVolume);
    postPlayerCommand('setVolume', [nextVolume]);
    if (nextVolume === 0) {
      postPlayerCommand('mute');
      setIsMuted(true);
    } else if (isMuted || needsInteraction || !isPlaying) {
      userPausedRef.current = false;
      audibleConfirmedRef.current = true;
      setNeedsInteraction(false);
      setIsMuted(false);
      postPlayerCommand('unMute');
      postPlayerCommand('playVideo');
      setIsPlaying(true);
    }
  };

  return (
    <aside
      data-testid="concentrix-music-player"
      aria-label="Lecteur musical Concentrix — Part of Something Great"
      className="fixed bottom-4 left-4 z-40 w-[min(calc(100vw-2rem),336px)] rounded-xl bg-[#081a38]/95 border border-blue-700/70 text-white shadow-2xl shadow-slate-950/45 overflow-hidden backdrop-blur-sm"
    >
      {/* Keep the official YouTube iframe mounted continuously so playback never resets */}
      <div
        className={
          isExpanded
            ? 'w-full aspect-video bg-black border-b border-blue-800/80'
            : 'absolute -left-[9999px] -top-[9999px] w-px h-px opacity-0 pointer-events-none'
        }
      >
        <iframe
          ref={iframeRef}
          src={embedSrc}
          title={`${CONCENTRIX_TRACK_TITLE} – ${CONCENTRIX_TRACK_SUBTITLE}`}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          onLoad={handleIframeLoad}
          className="w-full h-full border-0"
        />
      </div>

      {/* Compact Audio Control Bar */}
      <div className="px-3 py-2.5 flex items-center gap-2.5" data-music-player-control="true">
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={
            isPlaying && !needsInteraction
              ? `Mettre en pause ${CONCENTRIX_TRACK_TITLE}`
              : `Lire ${CONCENTRIX_TRACK_TITLE}`
          }
          className={`w-9 h-9 rounded-lg text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
            needsInteraction
              ? 'bg-[#ff7a18] hover:bg-[#ea6a0d] animate-pulse'
              : 'bg-[#1d4ed8] hover:bg-[#1e40af]'
          }`}
        >
          {isPlaying && !needsInteraction ? (
            <Pause className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 flex-1 overflow-hidden">
          <div className="flex items-center gap-1.5">
            <Music className="w-3 h-3 text-[#ff7a18] shrink-0" aria-hidden="true" />
            <p className="text-xs font-semibold text-white truncate">{CONCENTRIX_TRACK_TITLE}</p>
          </div>
          {needsInteraction ? (
            <button
              type="button"
              onClick={handleActivateNow}
              className="max-w-full text-left text-[11px] font-medium text-[#ff9f56] hover:text-white transition-colors truncate block cursor-pointer"
            >
              Lancer la musique
            </button>
          ) : (
            <p className="text-[11px] text-blue-200/85 truncate">{CONCENTRIX_TRACK_SUBTITLE}</p>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={isMuted || needsInteraction ? 'Activer le son' : 'Couper le son'}
          className="w-8 h-8 rounded-md text-blue-100 hover:text-white hover:bg-white/10 inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          {isMuted || needsInteraction || volume === 0 ? (
            <VolumeX className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Volume2 className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-label={
            isExpanded
              ? 'Réduire le clip vidéo Concentrix'
              : 'Afficher le clip vidéo officiel Concentrix'
          }
          aria-expanded={isExpanded}
          className="w-8 h-8 rounded-md text-blue-100 hover:text-white hover:bg-white/10 inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          {isExpanded ? (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Volume row when expanded */}
      {isExpanded && (
        <div
          data-music-player-control="true"
          className="px-3 pb-2.5 pt-1 border-t border-blue-800/70 flex items-center justify-between gap-3 text-[11px]"
        >
          <label className="flex items-center gap-2 flex-1 text-blue-200">
            <span className="shrink-0">Volume</span>
            <input
              type="range"
              min={0}
              max={100}
              value={isMuted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              aria-label="Volume de la musique Concentrix"
              className="w-full accent-[#ff7a18] cursor-pointer"
            />
          </label>
          <a
            href={CONCENTRIX_YOUTUBE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#ff9f56] hover:text-white font-medium whitespace-nowrap shrink-0"
          >
            YouTube
          </a>
        </div>
      )}
    </aside>
  );
}
