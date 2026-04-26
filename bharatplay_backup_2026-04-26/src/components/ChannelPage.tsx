import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { 
  Users, 
  Play, 
  Clock, 
  Activity,
  ArrowLeft,
  Settings,
  Share2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/supabase';
import type { Video, Profile } from '@/types';
import { toast } from 'sonner';

interface ChannelPageProps {
  channelId: string;
  onBack: () => void;
  onVideoClick: (video: Video) => void;
  currentUserId?: string;
}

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
  </svg>
);

export function ChannelPage({ channelId, onBack, onVideoClick, currentUserId }: ChannelPageProps) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchChannelData();
  }, [channelId]);

  const fetchChannelData = async () => {
    setLoading(true);
    try {
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', channelId)
        .single();
      
      if (profileError) throw profileError;
      setProfile(profileData);

      const { data: videoData, error: videoError } = await supabase
        .from('videos')
        .select('*, profiles(*)')
        .eq('creator_id', channelId)
        .order('created_at', { ascending: false });
      
      if (videoError) throw videoError;
      setVideos(videoData || []);
    } catch (err: any) {
      toast.error('Failed to load channel');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <AshokaChakra className="w-12 h-12 text-orange-600 animate-spin" />
      </div>
    );
  }

  if (!profile) return null;

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-7xl mx-auto space-y-8"
    >
      {/* Banner */}
      <div className="relative h-48 md:h-80 rounded-[32px] overflow-hidden bg-slate-900 shadow-2xl">
        <img 
          src={`https://images.unsplash.com/photo-1524492459414-8f430f24059a?auto=format&fit=crop&w=1200&q=80`} 
          className="w-full h-full object-cover opacity-50"
          alt="Banner"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
        <Button 
          variant="ghost" 
          onClick={onBack}
          className="absolute top-6 left-6 bg-white/10 backdrop-blur-md hover:bg-white/20 text-white rounded-xl border border-white/20 font-bold gap-2"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
      </div>

      {/* Profile Header */}
      <div className="flex flex-col md:flex-row items-end gap-6 -mt-20 px-4 md:px-10 relative z-10">
        <div className="w-32 h-32 md:w-40 md:h-40 rounded-[32px] border-4 border-white shadow-2xl overflow-hidden bg-slate-100 flex items-center justify-center font-black text-slate-400 shrink-0">
          {profile.avatar_url ? (
            <img src={profile.avatar_url} className="w-full h-full object-cover" alt="Avatar" />
          ) : (
            <span className="text-4xl text-slate-300">{profile.username[0].toUpperCase()}</span>
          )}
        </div>
        
        <div className="flex-1 space-y-2 pb-2">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight">{profile.username}</h1>
            <Badge className="bg-slate-900 text-white border-none py-1 px-3 rounded-full text-[10px] uppercase font-heavy tracking-widest">Verified</Badge>
          </div>
          <div className="flex items-center gap-5 text-slate-500 font-bold text-xs md:text-sm uppercase tracking-wider">
            <span>{videos.length} videos</span>
            <span className="opacity-20">•</span>
            <span>12.4M views</span>
          </div>
        </div>

        <div className="flex items-center gap-3 pb-2 w-full md:w-auto">
          {currentUserId === channelId ? (
            <Button className="flex-1 md:w-auto bg-slate-900 hover:bg-slate-800 text-white rounded-2xl px-8 font-black h-12 shadow-xl shadow-slate-200">
              <Settings className="w-4 h-4 mr-2" /> Edit Channel
            </Button>
          ) : (
            <>
              <Button className="flex-1 md:w-auto bg-orange-600 hover:bg-orange-700 text-white rounded-2xl px-10 font-black h-12 shadow-xl shadow-orange-200">
                Subscribe
              </Button>
              <Button variant="outline" size="icon" className="w-12 h-12 rounded-2xl border-slate-200 bg-white">
                <Share2 className="w-5 h-5 text-slate-500" />
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-100 px-4 md:px-10 flex gap-10">
        {['Videos', 'Shorts', 'Playlists', 'About'].map((tab, idx) => (
          <button 
            key={tab} 
            className={`pb-4 text-sm font-black uppercase tracking-widest transition-all ${idx === 0 ? 'text-orange-600 border-b-2 border-orange-600' : 'text-slate-400 hover:text-slate-600'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Videos Grid */}
      <div className="px-4 md:px-10 pb-20">
        {videos.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
            {videos.map((video) => (
              <motion.div 
                key={video.id}
                whileHover={{ y: -4 }}
                className="group cursor-pointer space-y-4"
                onClick={() => onVideoClick(video)}
              >
                <div className="relative aspect-video bg-slate-100 rounded-3xl overflow-hidden shadow-sm group-hover:shadow-xl transition-all duration-500">
                  <img 
                    src={video.thumbnail_url || `https://images.unsplash.com/photo-1622737133809-d95047b9e673?auto=format&fit=crop&w=400&q=80`} 
                    alt={video.title} 
                    className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-700"
                  />
                  <div className="absolute bottom-4 right-4 bg-black/80 backdrop-blur px-2 py-0.5 rounded text-[10px] text-white font-black">12:45</div>
                </div>
                <div className="px-1">
                  <h3 className="font-bold text-sm text-slate-900 group-hover:text-orange-600 transition-colors line-clamp-2 leading-snug">
                    {video.title}
                  </h3>
                  <div className="flex items-center gap-2 mt-2 text-[10px] font-bold text-slate-400 uppercase tracking-tight">
            <span>{video.view_count.toLocaleString()} views</span>
                    <span>&bull;</span>
                    <span>{new Date(video.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-white rounded-[32px] border-2 border-dashed border-slate-100">
            <AshokaChakra className="w-12 h-12 text-slate-200 mx-auto mb-4" />
            <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">No signals detected from this station</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
