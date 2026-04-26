import React, { useState, useRef, useEffect } from 'react';
import Hls from 'hls.js';
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Maximize, 
  Settings, 
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Check,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Button, buttonVariants } from '@/components/ui/button';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuGroup
} from '@/components/ui/dropdown-menu';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';

interface Quality {
  label: string;
  value: string;
}

interface CustomPlayerProps {
  src: string;
  poster?: string;
  title?: string;
  onEnded?: () => void;
}

const QUALITIES: Quality[] = [
  { label: 'Auto', value: 'auto' },
  { label: '1080p', value: '1080' },
  { label: '720p', value: '720' },
  { label: '480p', value: '480' },
  { label: '360p', value: '360' },
];

export function CustomPlayer({ src, poster, title, onEnded }: CustomPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [quality, setQuality] = useState('auto');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [buffering, setBuffering] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);

  const controlsTimeoutRef = useRef<any>(null);

  // Initialize HLS
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Reset state when src changes
    setIsPlaying(false);
    setCurrentTime(0);

    if (Hls.isSupported() && src.includes('.m3u8')) {
      if (hlsRef.current) {
        hlsRef.current.destroy();
      }
      
      const hls = new Hls({
        enableWorker: true,
      });
      
      hls.loadSource(src);
      hls.attachMedia(video);
      hlsRef.current = hls;

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        // Ready to play
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              hls.destroy();
              break;
          }
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      // Native HLS support (Safari)
      video.src = src;
    } else {
      // Fallback for regular mp4/others
      video.src = src;
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
      }
    };
  }, [src]);

  const togglePlay = () => {
    if (videoRef.current) {
      if (videoRef.current.paused) {
        const playPromise = videoRef.current.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => setIsPlaying(true))
            .catch(err => {
              if (err.name !== 'AbortError') {
                console.error("Playback error:", err);
              }
            });
        }
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current && !isSeeking) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const handleSeek = (value: number | readonly number[]) => {
    const val = Array.isArray(value) ? value[0] : value;
    if (Number.isFinite(val)) {
      setCurrentTime(val);
      // Only update video currentTime if we're not dragging or use it with a small delay
      // For smoother scrubbing, we update it immediately but we could also throttle
      if (videoRef.current) {
        // Use rapid updates for better visual feedback during scrub
        videoRef.current.currentTime = val;
      }
    }
  };

  const handleVolumeChange = (value: number | readonly number[]) => {
    const newVolume = Array.isArray(value) ? value[0] : value;
    if (Number.isFinite(newVolume)) {
      setVolume(newVolume);
      if (videoRef.current) {
        videoRef.current.volume = newVolume;
        setIsMuted(newVolume === 0);
      }
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      const newMuted = !isMuted;
      setIsMuted(newMuted);
      videoRef.current.muted = newMuted;
      if (!newMuted && volume === 0) {
        const defaultVolume = 0.5;
        setVolume(defaultVolume);
        if (Number.isFinite(defaultVolume)) {
          videoRef.current.volume = defaultVolume;
        }
      } else {
        const currentVolume = videoRef.current.muted ? 0 : volume;
        if (Number.isFinite(currentVolume)) {
          videoRef.current.volume = currentVolume;
        }
      }
    }
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;

    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable full-screen mode: ${err.message}`);
      });
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) setShowControls(false);
    }, 3000);
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const skip = (seconds: number) => {
    if (videoRef.current) {
      const newTime = videoRef.current.currentTime + seconds;
      if (Number.isFinite(newTime)) {
        videoRef.current.currentTime = newTime;
      }
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlay();
          break;
        case 'f':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'm':
          e.preventDefault();
          toggleMute();
          break;
        case 'arrowleft':
          e.preventDefault();
          skip(-5);
          break;
        case 'arrowright':
          e.preventDefault();
          skip(5);
          break;
        case 'j':
          e.preventDefault();
          skip(-10);
          break;
        case 'l':
          e.preventDefault();
          skip(10);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, isMuted, volume]); 

  return (
    <div 
      ref={containerRef}
      className={cn(
        "relative w-full h-full bg-black overflow-hidden group cursor-none select-none",
        showControls && "cursor-default"
      )}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => isPlaying && setShowControls(false)}
    >
      <video
        ref={videoRef}
        poster={poster}
        playsInline
        crossOrigin="anonymous"
        preload="metadata"
        className="w-full h-full block object-contain"
        onClick={togglePlay}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={() => {
          setIsPlaying(false);
          setShowControls(true);
          onEnded?.();
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
      />

      {/* Overlay gradient */}
      <AnimatePresence>
        {showControls && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none"
          />
        )}
      </AnimatePresence>

      {/* Play/Pause overlay for clicks */}
      <div 
        className="absolute inset-0 flex items-center justify-center pointer-events-none"
      >
        <AnimatePresence>
          {buffering ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <Loader2 className="w-12 h-12 text-orange-600 animate-spin" />
            </motion.div>
          ) : !isPlaying && !showControls && (
             <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className="bg-orange-600/20 backdrop-blur-md p-6 rounded-full border border-orange-600/30"
            >
              <Play className="w-12 h-12 text-white fill-white" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Custom Controls */}
      <AnimatePresence>
        {showControls && (
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            className="absolute bottom-0 left-0 right-0 p-4 space-y-4"
          >
            {/* Progress Slider */}
            <div className="px-2 group/progress relative">
              <Slider
                value={[currentTime]}
                min={0}
                max={duration || 100}
                step={0.1}
                onValueChange={(val) => {
                  setIsSeeking(true);
                  handleSeek(val);
                }}
                onValueCommitted={() => {
                  setIsSeeking(false);
                }}
                className="h-8 relative z-10"
              />
              {/* Buffer/Ghost track can be added here if needed */}
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 ">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={togglePlay}
                  className="text-white hover:bg-white/10"
                >
                  {isPlaying ? <Pause className="w-5 h-5 fill-white" /> : <Play className="w-5 h-5 fill-white" />}
                </Button>

                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" onClick={() => skip(-10)} className="text-white hover:bg-white/10">
                    <RotateCcw className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => skip(10)} className="text-white hover:bg-white/10">
                    <RotateCw className="w-4 h-4" />
                  </Button>
                </div>

                <div className="flex items-center gap-1 group/volume">
                  <Button variant="ghost" size="icon" onClick={toggleMute} className="text-white hover:bg-white/10">
                    {isMuted || volume === 0 ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </Button>
                  <div className="w-0 overflow-hidden group-hover/volume:w-24 transition-all duration-300 px-0 group-hover/volume:px-2">
                    <Slider
                      value={[isMuted ? 0 : volume]}
                      min={0}
                      max={1}
                      step={0.01}
                      onValueChange={handleVolumeChange}
                    />
                  </div>
                </div>

                <div className="text-xs font-bold text-white px-2">
                  {formatTime(currentTime)} <span className="opacity-50">/</span> {formatTime(duration)}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Quality Settings */}
                <DropdownMenu>
                  <DropdownMenuTrigger className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }), 
                    "text-white hover:bg-white/10 gap-1 font-bold text-[10px] uppercase tracking-widest"
                  )}>
                    <Settings className="w-4 h-4" />
                    {quality === 'auto' ? 'Auto' : `${quality}p`}
                  </DropdownMenuTrigger>
                  <DropdownMenuContent container={containerRef.current} align="end" className="bg-black/90 text-white border-white/10 backdrop-blur-xl">
                    <DropdownMenuGroup>
                      <DropdownMenuLabel className="text-[10px] uppercase tracking-widest opacity-50">Quality</DropdownMenuLabel>
                      <DropdownMenuSeparator className="bg-white/10" />
                      {QUALITIES.map((q) => (
                        <DropdownMenuItem 
                          key={q.value}
                          onClick={() => setQuality(q.value)}
                          className="flex items-center justify-between gap-4 focus:bg-white/10 cursor-pointer"
                        >
                          <span className="text-xs font-bold">{q.label}</span>
                          {quality === q.value && <Check className="w-4 h-4 text-orange-500" />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator className="bg-white/10" />
                    <DropdownMenuGroup>
                      <DropdownMenuLabel className="text-[10px] uppercase tracking-widest opacity-50">Speed</DropdownMenuLabel>
                      {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                        <DropdownMenuItem
                          key={rate}
                          onClick={() => {
                            setPlaybackRate(rate);
                            if (videoRef.current) videoRef.current.playbackRate = rate;
                          }}
                          className="flex items-center justify-between gap-4 focus:bg-white/10 cursor-pointer"
                        >
                          <span className="text-xs font-bold">{rate}x</span>
                          {playbackRate === rate && <Check className="w-4 h-4 text-orange-500" />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={toggleFullscreen}
                  className="text-white hover:bg-white/10"
                >
                  <Maximize className="w-5 h-5" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Progress bar at the bottom when controls hidden */}
      <AnimatePresence>
        {!showControls && isPlaying && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute bottom-0 left-0 right-0 h-1 bg-white/10"
          >
            <div 
              className="h-full bg-orange-600 transition-all duration-200"
              style={{ width: `${(currentTime / duration) * 100}%` }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
