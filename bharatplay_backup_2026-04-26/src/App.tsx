import React, { useState, useEffect, useRef } from 'react';
import { 
  Home, 
  Search, 
  Clock, 
  ThumbsUp, 
  History, 
  Menu, 
  User, 
  LogOut,
  Bell,
  MoreVertical,
  Flag,
  Trash2,
  X,
  Upload,
  Cloud,
  Download,
  Github
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { toast, Toaster } from 'sonner';
import { supabase } from '@/lib/supabase';
import type { Video as VideoType, Profile } from './types';
import { Auth } from './components/Auth';
import { VideoDetail } from './components/VideoDetail';
import { UploadModal } from './components/UploadModal';
import { ChannelPage } from './components/ChannelPage';
import { createFolderIfMissing, uploadToFolder } from './services/driveService';

const AshokaChakra = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" stroke="currentColor">
    <circle cx="50" cy="50" r="45" strokeWidth="2" />
    <circle cx="50" cy="50" r="8" strokeWidth="2" />
    {[...Array(24)].map((_, i) => (
      <line
        key={i}
        x1="50"
        y1="50"
        x2={50 + 45 * Math.cos((i * 15 * Math.PI) / 180)}
        y2={50 + 45 * Math.sin((i * 15 * Math.PI) / 180)}
        strokeWidth="1.5"
      />
    ))}
    {[...Array(24)].map((_, i) => (
      <circle
        key={`dot-${i}`}
        cx={50 + 42 * Math.cos(((i * 15 + 7.5) * Math.PI) / 180)}
        cy={50 + 42 * Math.sin(((i * 15 + 7.5) * Math.PI) / 180)}
        r="1"
        fill="currentColor"
      />
    ))}
  </svg>
);

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [videos, setVideos] = useState<VideoType[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVideo, setSelectedVideo] = useState<VideoType | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [view, setView] = useState<'home' | 'watchLater' | 'channel'>('home');
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState(true);

  const [isSearchVisible, setIsSearchVisible] = useState(false);

  const trendingVideo = videos[0]; // For hero section display

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) fetchProfile(session.user.id);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        fetchProfile(session.user.id);
        setIsAuthModalOpen(false);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    fetchVideos();
  }, [view]);

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (data) setProfile(data);
  };

  const fetchVideos = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('videos')
        .select('*, profiles(*)');
      
      if (view === 'watchLater' && session) {
        const { data: watchLaterData } = await supabase
          .from('watch_later')
          .select('video_id')
          .eq('user_id', session.user.id);
        
        const videoIds = watchLaterData?.map(item => item.video_id) || [];
        query = query.in('id', videoIds);
      } else {
        query = query.order('created_at', { ascending: false });
      }

      const { data, error } = await query;

      if (error) {
        toast.error('Failed to fetch videos');
      } else {
        setVideos(data || []);
      }
    } catch (err: any) {
      console.error('Fetch videos error:', err);
      if (err.message?.includes('Supabase URL and Anon Key are required')) {
        setVideos([]);
      } else {
        toast.error('An unexpected error occurred');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    try {
      const { error } = await supabase
        .from('videos')
        .delete()
        .eq('id', videoId);
      
      if (error) throw error;

      toast.success('Video deleted successfully');
      fetchVideos();
      setSelectedVideo(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete video');
    }
  };

  const handleWatchLater = async (videoId: string) => {
    if (!session) {
      setIsAuthModalOpen(true);
      return;
    }

    const { error } = await supabase
      .from('watch_later')
      .insert({ user_id: session.user.id, video_id: videoId });
    
    if (error) {
      if (error.code === '23505') {
        toast.info('Already in Watch Later');
      } else {
        toast.error('Failed to add to Watch Later');
      }
    } else {
      toast.success('Added to Watch Later');
    }
  };

  const navigateToChannel = (userId: string) => {
    setSelectedChannelId(userId);
    setView('channel');
    setSelectedVideo(null);
  };

  const handleBackupToDrive = async () => {
    if (!session) return;
    
    if (!import.meta.env.VITE_GOOGLE_CLIENT_ID) {
      toast.error('Google Client ID not configured. Please set VITE_GOOGLE_CLIENT_ID in the settings.');
      return;
    }
    
    try {
      toast.loading('Starting backup to Google Drive...', { id: 'backup' });
      
      const folderId = await createFolderIfMissing('BharatPlay Backup');
      
      // Prepare data
      const backupData = {
        profile: profile,
        videos: videos,
        backupDate: new Date().toISOString(),
      };
      
      const filename = `backup_${new Date().toISOString().split('T')[0]}.json`;
      await uploadToFolder(folderId, filename, JSON.stringify(backupData, null, 2));
      
      // Also backup the codebase
      toast.loading('Preparing project codebase backup...', { id: 'backup' });
      const repoResponse = await fetch('/api/project/backup');
      if (repoResponse.ok) {
        const repoBlob = await repoResponse.blob();
        const repoFilename = `codebase_${new Date().toISOString().split('T')[0]}.zip`;
        await uploadToFolder(folderId, repoFilename, repoBlob, 'application/zip');
      }
      
      toast.success('Total backup complete! (Database + Code) Check your Google Drive.', { id: 'backup' });
    } catch (err: any) {
      console.error('Backup error:', err);
      toast.error('Backup failed: ' + err.message, { id: 'backup' });
    }
  };

  const handleLocalBackup = async () => {
    try {
      toast.loading('Checking server connection...', { id: 'local-backup' });
      
      const response = await fetch('/api/project/backup');
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Backup server not available on this host (Static Hosting). Use GitHub Export instead.');
        }
        throw new Error('Failed to generate backup');
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `bharatplay_backup_${new Date().toISOString().split('T')[0]}.zip`;
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
      
      toast.success('Backup downloaded!', { id: 'local-backup' });
    } catch (err: any) {
      toast.error(err.message, { id: 'local-backup' });
    }
  };

  if (!session && loading === false && videos.length === 0) {
    // Initial load state
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans overflow-hidden">
      <AnimatePresence mode="wait">
        {showSplash ? (
          <SplashScreen key="splash" />
        ) : (
          <motion.div 
            key="main"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="flex flex-col h-screen overflow-hidden"
          >
            <Toaster position="top-center" theme="light" />
            
            {/* Navbar */}
            <nav className="h-16 border-b border-slate-200 bg-white sticky top-0 z-50 px-4 md:px-6 flex items-center justify-between">
              <div className="flex items-center gap-2 md:gap-4">
                <Button variant="ghost" size="icon" onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="text-slate-500 hover:bg-slate-100 hidden md:flex">
                  <Menu className="w-5 h-5" />
                </Button>
                <div className="flex items-center gap-2 cursor-pointer" onClick={() => { setView('home'); setSelectedVideo(null); }}>
                  <div className="bg-orange-500 w-8 h-8 rounded-lg flex items-center justify-center shrink-0">
                    <AshokaChakra className="w-6 h-6 text-white stroke-[4]" />
                  </div>
                  <span className="text-lg md:text-xl font-bold tracking-tight text-slate-900 truncate">BharatPlay</span>
                </div>
              </div>

              {/* Mobile Search Bar toggle */}
              <div className={`flex-1 max-w-xl px-4 md:px-12 ${isSearchVisible ? 'flex absolute inset-0 bg-white z-50 px-4 items-center gap-2' : 'hidden md:flex'}`}>
                {isSearchVisible && (
                  <Button variant="ghost" size="icon" onClick={() => setIsSearchVisible(false)} className="md:hidden">
                    <X className="w-5 h-5" />
                  </Button>
                )}
                <div className="relative w-full group">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input 
                    placeholder="Search creators..." 
                    className="bg-slate-50 border-none focus:bg-white focus:ring-2 focus:ring-orange-100 h-10 pl-11 pr-4 rounded-full transition-all text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1 md:gap-3">
                <Button variant="ghost" size="icon" onClick={() => setIsSearchVisible(true)} className="md:hidden text-slate-500">
                  <Search className="w-5 h-5" />
                </Button>
                {session ? (
                  <>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={() => setIsUploadModalOpen(true)}
                      className="text-slate-500 hover:bg-slate-100 h-9 w-9 md:h-10 md:w-10"
                    >
                      <Upload className="w-5 h-5" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => window.open('https://github.com', '_blank')} className="text-slate-500 hover:bg-slate-100 h-9 w-9 md:h-10 md:w-10">
                      <Github className="w-5 h-5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="text-slate-500 hover:bg-slate-100 relative h-9 w-9 md:h-10 md:w-10">
                      <Bell className="w-5 h-5" />
                      <span className="absolute top-2 right-2 w-2 h-2 bg-orange-600 rounded-full border-2 border-white" />
                    </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger className={cn(buttonVariants({ variant: "ghost" }), "p-0.5 rounded-full border-2 border-transparent hover:border-orange-100 outline-none focus-visible:ring-2 focus-visible:ring-orange-100")}>
                      <div className="w-8 h-8 rounded-full bg-slate-200 border-2 border-white shadow-sm overflow-hidden flex items-center justify-center bg-slate-100">
                        {profile?.avatar_url ? (
                          <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <span className="font-bold text-slate-500 text-xs">{(profile?.username || session.user.email)?.[0].toUpperCase()}</span>
                        )}
                      </div>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="bg-white border-slate-100 text-slate-900 shadow-xl min-w-[220px] p-2 mt-2 rounded-2xl">
                      <div className="px-3 py-3 mb-2 bg-slate-50 rounded-xl">
                        <p className="text-sm font-bold text-slate-900">{profile?.username || 'User'}</p>
                        <p className="text-[11px] text-slate-500 truncate font-medium">{session.user.email}</p>
                      </div>
                      <DropdownMenuItem 
                        className="focus:bg-orange-50 focus:text-orange-700 rounded-lg cursor-pointer h-10 px-3 font-medium transition-colors text-sm"
                        onClick={() => navigateToChannel(session.user.id)}
                      >
                        <User className="w-4 h-4 mr-2" /> Profile
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        className="focus:bg-blue-50 focus:text-blue-700 rounded-lg cursor-pointer h-10 px-3 font-medium transition-colors text-sm"
                        onClick={handleBackupToDrive}
                      >
                        <Cloud className="w-4 h-4 mr-2" /> Cloud Backup
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        className="focus:bg-green-50 focus:text-green-700 rounded-lg cursor-pointer h-10 px-3 font-medium transition-colors text-sm"
                        onClick={handleLocalBackup}
                      >
                        <Download className="w-4 h-4 mr-2" /> Download Backup
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        className="focus:bg-slate-50 focus:text-slate-900 rounded-lg cursor-pointer h-10 px-3 font-medium transition-colors text-sm"
                        onClick={() => window.open('https://github.com', '_blank')}
                      >
                        <Github className="w-4 h-4 mr-2" /> GitHub Repo
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        className="focus:bg-red-50 text-red-600 focus:text-red-700 rounded-lg cursor-pointer h-10 px-3 font-medium transition-colors text-sm"
                        onClick={() => supabase.auth.signOut()}
                      >
                        <LogOut className="w-4 h-4 mr-2" /> Sign Out
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  </>
                ) : (
                  <>
                    <Button 
                      onClick={() => setIsAuthModalOpen(true)}
                      className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl px-4 md:px-6 h-9 md:h-10 font-bold shadow-sm shadow-orange-100 text-sm"
                    >
                      Sign In
                    </Button>
                  </>
                )}
              </div>
            </nav>

            <div className="flex flex-1 overflow-hidden relative">
              {/* Desktop Sidebar */}
              <AnimatePresence>
                {isSidebarOpen && (
                  <motion.aside
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: 240, opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    className="border-r border-slate-200 bg-white hidden md:flex flex-col pt-4 p-4 shadow-[1px_0_0_0_rgba(0,0,0,0.02)]"
                  >
              <ScrollArea className="flex-1">
                <div className="space-y-1">
                  <SidebarItem 
                    icon={Home} 
                    label="Home" 
                    active={view === 'home' && !selectedVideo} 
                    onClick={() => { setView('home'); setSelectedVideo(null); }} 
                  />
                  <SidebarItem 
                    icon={Clock} 
                    label="Watch Later" 
                    active={view === 'watchLater'} 
                    onClick={() => { setView('watchLater'); setSelectedVideo(null); }} 
                  />
                  <SidebarItem icon={ThumbsUp} label="Subscriptions" />
                </div>
                <div className="my-8 border-t border-slate-100 mx-2 pt-8">
                  <h3 className="px-2 text-[10px] font-bold uppercase text-slate-400 tracking-[0.2em] mb-4">Discovery</h3>
                  <div className="space-y-1">
                    <SidebarItem icon={History} label="History" />
                    <SidebarItem icon={Flag} label="Explore" />
                  </div>
                </div>
              </ScrollArea>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto bg-slate-50 p-2 md:p-6 pb-24 md:pb-6">
          {selectedVideo ? (
            <VideoDetail 
              video={selectedVideo} 
              onClose={() => setSelectedVideo(null)} 
              isOwner={session?.user.id === selectedVideo.creator_id}
              onDelete={() => handleDeleteVideo(selectedVideo.id)}
              currentUserId={session?.user.id}
              onChannelClick={navigateToChannel}
            />
          ) : view === 'channel' && selectedChannelId ? (
            <ChannelPage 
              channelId={selectedChannelId} 
              onBack={() => setView('home')} 
              onVideoClick={setSelectedVideo}
              currentUserId={session?.user.id}
            />
          ) : (
            <div className="max-w-6xl mx-auto space-y-4 md:space-y-8">
              {/* Hero Section */}
              {view === 'home' && !loading && trendingVideo && (
                <section className="relative overflow-hidden group w-full aspect-video sm:aspect-[21/9] md:min-h-[360px] rounded-[24px] bg-slate-900 flex items-end p-6 md:p-10 border border-slate-800 shadow-2xl">
                  <div className="absolute inset-0 z-0">
                    <img 
                      src={trendingVideo.thumbnail_url || `https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=1200&q=80`} 
                      className="w-full h-full object-cover opacity-60 group-hover:scale-105 transition-transform duration-1000"
                      alt={trendingVideo.title}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
                  </div>
                  
                  <div className="relative z-10 w-full flex flex-col md:flex-row justify-between items-end gap-4 md:gap-8">
                    <div className="max-w-2xl">
                      <div className="flex items-center gap-3 mb-2 md:mb-5">
                        <Badge className="bg-orange-500 text-white border-none py-1 px-2 md:py-1.5 md:px-3 rounded-md text-[8px] md:text-[10px] uppercase font-heavy tracking-widest shadow-lg shadow-orange-500/20">
                          Trending Now
                        </Badge>
                      </div>
                      <h2 className="text-xl md:text-5xl font-black text-white mb-2 md:mb-4 leading-[1.1] tracking-tight line-clamp-2 md:line-clamp-none">
                        {trendingVideo.title}
                      </h2>
                      <p className="text-slate-100/80 text-xs md:text-lg mb-4 md:mb-8 line-clamp-2 max-w-xl leading-relaxed hidden sm:block">
                        {trendingVideo.description || 'Discover amazing content from creators around the world on our advanced streaming platform.'}
                      </p>
                      <div className="flex flex-wrap gap-2 md:gap-4">
                        <Button 
                          onClick={() => {
                            if (!session) setIsAuthModalOpen(true);
                            else setSelectedVideo(trendingVideo);
                          }}
                          className="bg-white text-slate-900 hover:bg-slate-100 px-6 md:px-10 py-5 md:py-7 rounded-xl md:rounded-2xl font-black flex items-center gap-2 md:gap-3 text-sm md:text-lg transition-all active:scale-95 shadow-xl shadow-white/10"
                        >
                          Watch Now
                        </Button>
                        <Button 
                          onClick={() => {
                            if (!session) setIsAuthModalOpen(true);
                            else handleWatchLater(trendingVideo.id);
                          }}
                          className="bg-white/10 hover:bg-white/20 backdrop-blur-xl text-white border border-white/30 px-6 md:px-10 py-5 md:py-7 rounded-xl md:rounded-2xl font-black text-sm md:text-lg transition-all"
                        >
                          Add to Library
                        </Button>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              <div className="space-y-4 md:space-y-6">
                <div className="flex items-center justify-between px-2">
                  <h3 className="font-black text-lg md:text-2xl text-slate-900 tracking-tight">
                    {view === 'watchLater' ? 'Watch Later' : 'Recommended for You'}
                  </h3>
                  <a href="#" className="hidden sm:block text-orange-600 text-sm font-bold hover:underline">See All Videos</a>
                </div>

                {loading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                    {[...Array(6)].map((_, i) => (
                      <div key={i} className="space-y-5 bg-white p-4 rounded-3xl border border-slate-100 shadow-sm">
                        <div className="aspect-video bg-slate-50 rounded-2xl animate-pulse" />
                        <div className="flex gap-4">
                          <div className="w-12 h-12 rounded-full bg-slate-50 animate-pulse" />
                          <div className="flex-1 space-y-3">
                            <div className="h-4 bg-slate-50 rounded animate-pulse w-3/4" />
                            <div className="h-3 bg-slate-50 rounded animate-pulse w-1/2" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : videos.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                    {videos.map((video) => (
                      <VideoCard 
                        key={video.id} 
                        video={video} 
                        onClick={() => {
                          if (!session) setIsAuthModalOpen(true);
                          else setSelectedVideo(video);
                        }}
                        onWatchLater={() => {
                          if (!session) setIsAuthModalOpen(true);
                          else handleWatchLater(video.id);
                        }}
                        onChannelClick={navigateToChannel}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-32 text-center bg-white rounded-[32px] border border-slate-200 shadow-sm border-dashed">
                    <div className="w-24 h-24 bg-orange-50 flex items-center justify-center rounded-[24px] mb-8 ring-4 ring-orange-50/50">
                      <AshokaChakra className="w-12 h-12 text-orange-600" />
                    </div>
                    <h3 className="text-2xl font-black text-slate-900 mb-3 tracking-tight">No content discovered</h3>
                    <p className="text-slate-500 max-w-sm mb-10 leading-relaxed font-medium">
                      {view === 'watchLater' 
                        ? "Your library is ready and waiting for its first masterpiece. Start exploring our ocean of content." 
                        : "The stage of BharatPlay is set, but the spotlight is missing. Share your story with the world."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-white border-t border-slate-200 px-8 flex items-center justify-between z-40 shadow-[0_-1px_3px_0_rgba(0,0,0,0.05)]">
        <button 
          onClick={() => { setView('home'); setSelectedVideo(null); }}
          className={`flex flex-col items-center gap-1 transition-colors ${view === 'home' && !selectedVideo ? 'text-orange-600' : 'text-slate-400'}`}
        >
          <Home className="w-6 h-6" />
          <span className="text-[10px] font-bold">Home</span>
        </button>
        <button className="flex flex-col items-center gap-1 text-slate-400">
          <History className="w-6 h-6" />
          <span className="text-[10px] font-bold">History</span>
        </button>
        <button 
          onClick={() => {
            if (!session) setIsAuthModalOpen(true);
            else setIsUploadModalOpen(true);
          }}
          className="flex items-center justify-center -mt-6"
        >
          <div className="w-12 h-12 rounded-2xl bg-slate-900 border-4 border-white shadow-xl flex items-center justify-center text-white active:scale-95 transition-transform">
            <Upload className="w-6 h-6" />
          </div>
        </button>
        <button 
          onClick={() => { setView('watchLater'); setSelectedVideo(null); }}
          className={`flex flex-col items-center gap-1 transition-colors ${view === 'watchLater' ? 'text-orange-600' : 'text-slate-400'}`}
        >
          <Clock className="w-6 h-6" />
          <span className="text-[10px] font-bold">Library</span>
        </button>
        <button 
          onClick={() => { if(!session) setIsAuthModalOpen(true); }}
          className="flex flex-col items-center gap-1 text-slate-400"
        >
          <User className="w-6 h-6" />
          <span className="text-[10px] font-bold">Account</span>
        </button>
      </div>

      <AnimatePresence>
        {isAuthModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsAuthModalOpen(false);
            }}
          >
            <Auth onSuccess={() => {
              setIsAuthModalOpen(false);
              setLoading(false);
            }} />
          </motion.div>
        )}
      </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isUploadModalOpen && session && (
          <UploadModal 
            isOpen={isUploadModalOpen} 
            onClose={() => setIsUploadModalOpen(false)} 
            userId={session.user.id}
            onUploadSuccess={fetchVideos}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function SplashScreen() {
  return (
    <motion.div 
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.8, ease: "easeInOut" }}
      className="fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center overflow-hidden"
    >
      {/* Background Decorative Elements */}
      <div className="absolute inset-0 pointer-events-none opacity-5">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(#f97316_1px,transparent_1px)] [background-size:40px_40px]" />
      </div>

      <div className="relative w-full max-w-lg flex flex-col items-center">
        {/* Ashoka Chakra Flying Animation */}
        <motion.div
           initial={{ x: "100vw", rotate: 360, opacity: 0 }}
           animate={{ x: 0, rotate: 0, opacity: 1 }}
           transition={{ 
             type: "spring",
             damping: 20,
             stiffness: 100,
             duration: 1.5,
             delay: 0.2
           }}
           className="relative z-10 mb-8"
        >
          <AshokaChakra className="w-16 h-16 md:w-24 md:h-24 text-orange-600 stroke-[2] drop-shadow-sm" />
          
          {/* Subtle Pulse Effect */}
          <motion.div 
            animate={{ scale: [1, 1.05, 1], opacity: [0.1, 0.2, 0.1] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-0 bg-orange-200 blur-2xl -z-10 rounded-full scale-150" 
          />
        </motion.div>

        <div className="text-center">
          <motion.h1 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 1, duration: 0.8, type: "spring" }}
            className="text-5xl md:text-7xl font-black text-slate-900 tracking-tighter mb-4"
          >
            Bharat<span className="text-orange-500 italic">Play</span>
          </motion.h1>
          
          <motion.div
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: "100%" }}
            transition={{ delay: 1.4, duration: 1 }}
            className="h-[2px] bg-gradient-to-r from-transparent via-orange-500 to-transparent mx-auto mb-6"
          />

          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.8, duration: 1 }}
            className="text-slate-400 font-black uppercase tracking-[0.6em] text-[10px] md:text-xs"
          >
            Digital Video Platform
          </motion.p>
        </div>
      </div>

      {/* Progress Bar at Bottom */}
      <div className="absolute bottom-20 w-64 h-1 bg-slate-100 overflow-hidden rounded-full backdrop-blur-sm shadow-inner group">
        <motion.div 
          initial={{ x: "-100%" }}
          animate={{ x: "0%" }}
          transition={{ duration: 2.2, ease: [0.6, 0.01, -0.05, 0.95] }}
          className="h-full bg-gradient-to-r from-orange-400 to-orange-600 w-full shadow-[0_0_10px_rgba(249,115,22,0.5)]"
        />
      </div>
      
      <motion.span 
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.4 }}
        transition={{ delay: 2.2 }}
        className="absolute bottom-12 text-[8px] font-bold text-slate-400 uppercase tracking-widest"
      >
        Loading System
      </motion.span>
    </motion.div>
  );
}

function SidebarItem({ icon: Icon, label, active, onClick }: { icon: any, label: string, active?: boolean, onClick?: () => void }) {
  return (
    <Button 
      variant="ghost" 
      onClick={onClick}
      className={`w-full justify-start gap-3 h-11 px-3 rounded-xl transition-all duration-200 ${
        active 
          ? 'bg-orange-50 text-orange-600 font-bold border-none' 
          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 border-none'
      }`}
    >
      <Icon className={`w-5 h-5 ${active ? 'text-orange-600' : 'text-slate-400'}`} />
      <span className="text-sm">{label}</span>
    </Button>
  );
}

function VideoCard({ video, onClick, onWatchLater, onChannelClick }: { video: VideoType, onClick: () => void, onWatchLater: () => void, onChannelClick: (userId: string) => void, key?: string }) {
  return (
    <motion.div 
      whileHover={{ y: -4 }}
      className="group cursor-pointer flex flex-col gap-3 md:gap-4 bg-white p-2 md:p-3 rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300"
      onClick={onClick}
    >
      <div className="relative aspect-video bg-slate-100 rounded-xl overflow-hidden">
        <img 
          src={video.thumbnail_url || `https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=400&q=80`} 
          alt={video.title} 
          className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-700"
        />
        {video.status === 'processing' && (
          <div className="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center">
            <Badge variant="outline" className="text-orange-600 border-orange-600 font-bold animate-pulse">Processing...</Badge>
          </div>
        )}
        <div className="absolute bottom-3 right-3 bg-slate-950/80 backdrop-blur px-2 py-0.5 rounded-md text-[10px] text-white font-bold tracking-widest">12:45</div>
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-all translate-y-1 group-hover:translate-y-0">
          <Button 
            size="icon" 
            variant="secondary" 
            className="w-9 h-9 rounded-xl bg-white/90 backdrop-blur hover:bg-white text-slate-900 shadow-lg"
            onClick={(e) => { e.stopPropagation(); onWatchLater(); }}
          >
            <Clock className="w-4 h-4" />
          </Button>
        </div>
      </div>
      
      <div className="flex gap-4 px-1">
        <div 
          className="flex-shrink-0 w-10 h-10 rounded-full border-2 border-white shadow-sm overflow-hidden flex items-center justify-center bg-slate-100 hover:border-orange-200 transition-all cursor-pointer"
          onClick={(e) => { e.stopPropagation(); onChannelClick(video.creator_id); }}
        >
          {video.profiles?.avatar_url ? (
            <img src={video.profiles.avatar_url} alt="Creator" className="w-full h-full object-cover" />
          ) : (
            <span className="text-xs font-bold text-slate-500">{(video.profiles?.username || 'C')[0].toUpperCase()}</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-sm line-clamp-2 leading-snug text-slate-900 group-hover:text-orange-600 transition-colors">
            {video.title}
          </h3>
          <div className="flex items-center gap-1 mt-1">
            <p 
              className="text-slate-500 text-xs font-medium hover:text-orange-600 transition-colors cursor-pointer"
              onClick={(e) => { e.stopPropagation(); onChannelClick(video.creator_id); }}
            >
              {video.profiles?.username || 'Creator'}
            </p>
            <div className="w-1 h-1 rounded-full bg-slate-300" />
            <p className="text-slate-400 text-[10px] uppercase font-bold tracking-tighter">Pro Creator</p>
          </div>
          <div className="flex items-center text-slate-400 text-[11px] font-medium mt-1">
            <span>{video.view_count.toLocaleString()} views</span>
            <span className="mx-2 opacity-50">•</span>
            <span>{new Date(video.created_at).toLocaleDateString()}</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
