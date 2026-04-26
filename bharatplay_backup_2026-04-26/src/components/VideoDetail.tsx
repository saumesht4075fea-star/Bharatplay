import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  ThumbsUp, 
  ThumbsDown, 
  Share2, 
  Download, 
  MoreHorizontal, 
  X,
  Trash2,
  Clock,
  MessageSquare,
  WifiOff,
  ZapOff,
  Activity,
  Send
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { CustomPlayer } from './CustomPlayer';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import type { Video, Profile, Comment } from '@/types';

function PlayerWrapper({ videoUrl, title, poster }: { videoUrl: string, title: string, poster?: string }) {
  // If no video URL is provided, show nothing or a specific error
  if (!videoUrl) return null;
  
  // If it's a full URL, use it. If it's just an ID (Mux), format it as a Mux stream URL.
  let finalUrl = '';
  if (videoUrl.includes('://')) {
    finalUrl = videoUrl;
  } else {
    // It's a Mux Playback ID
    finalUrl = `https://stream.mux.com/${videoUrl}.m3u8`;
  }

  return (
    <div className="w-full h-full relative bg-black">
      <CustomPlayer src={finalUrl} title={title} poster={poster} />
    </div>
  );
}

interface VideoDetailProps {
  video: Video;
  onClose: () => void;
  isOwner?: boolean;
  onDelete: () => void;
  currentUserId?: string;
  onChannelClick: (userId: string) => void;
}

export function VideoDetail({ video, onClose, isOwner, onDelete, currentUserId, onChannelClick }: VideoDetailProps) {
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  useEffect(() => {
    fetchVideoInteractions();
  }, [video.id]);

  const fetchVideoInteractions = async () => {
    // Fetch Likes
    const { count: likes, error: likesError } = await supabase
      .from('likes')
      .select('*', { count: 'exact', head: true })
      .eq('video_id', video.id);
    
    if (!likesError) setLikesCount(likes || 0);

    // Fetch if current user liked
    if (currentUserId) {
      const { data: userLike } = await supabase
        .from('likes')
        .select('id')
        .eq('video_id', video.id)
        .eq('user_id', currentUserId)
        .maybeSingle();
      
      setIsLiked(!!userLike);
    }

    // Fetch Comments
    const { data: commentsData } = await supabase
      .from('comments')
      .select('*, profiles(*)')
      .eq('video_id', video.id)
      .order('created_at', { ascending: false });
    
    if (commentsData) setComments(commentsData);
  };

  const handleLike = async () => {
    if (!currentUserId) {
      toast.error('Sign in to like this video');
      return;
    }

    try {
      if (isLiked) {
        await supabase
          .from('likes')
          .delete()
          .eq('video_id', video.id)
          .eq('user_id', currentUserId);
        setIsLiked(false);
        setLikesCount(prev => Math.max(0, prev - 1));
      } else {
        await supabase
          .from('likes')
          .insert({ video_id: video.id, user_id: currentUserId });
        setIsLiked(true);
        setLikesCount(prev => prev + 1);
      }
    } catch (err) {
      toast.error('Signal interference. Please try again.');
    }
  };

  const handleComment = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentUserId) {
      toast.error('Sign in to join the discussion');
      return;
    }
    if (!newComment.trim()) return;

    setIsSubmittingComment(true);
    try {
      const { data, error } = await supabase
        .from('comments')
        .insert({
          video_id: video.id,
          user_id: currentUserId,
          content: newComment
        })
        .select('*, profiles(*)')
        .single();
      
      if (error) throw error;

      setComments(prev => [data, ...prev]);
      setNewComment('');
      toast.success('Comment posted');
    } catch (err) {
      toast.error('Failed to encode comment');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-7xl mx-auto pb-10"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-10">
        {/* Main Player Column */}
        <div className="lg:col-span-2 space-y-4 md:space-y-6">
          <div className="aspect-video bg-slate-900 md:rounded-[32px] overflow-hidden shadow-2xl relative group md:ring-1 md:ring-slate-800 -mx-2 md:mx-0 flex items-center justify-center">
            {video.status === 'processing' ? (
              <div className="text-center p-8 space-y-4">
                <div className="relative w-16 h-16 mx-auto">
                  <div className="absolute inset-0 border-4 border-slate-800 rounded-full" />
                  <div className="absolute inset-0 border-4 border-t-orange-600 rounded-full animate-spin" />
                </div>
                <div className="space-y-1">
                  <p className="text-white font-black text-lg tracking-tight uppercase">Processing Video</p>
                  <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.2em]">Our system is processing your video</p>
                </div>
              </div>
            ) : video.mux_playback_id ? (
              <PlayerWrapper 
                videoUrl={video.mux_playback_id} 
                title={video.title}
                poster={video.thumbnail_url}
              />
            ) : (
              <div className="text-center p-8">
                <p className="text-slate-400 font-bold mb-4">Video Unavailable</p>
                <p className="text-slate-500 text-xs">The playback ID for this video is invalid or has expired.</p>
              </div>
            )}
            <Button 
              variant="ghost" 
              size="icon" 
              className="absolute top-4 right-4 md:top-6 md:right-6 opacity-0 group-hover:opacity-100 bg-black/40 backdrop-blur-md hover:bg-black/60 text-white rounded-full transition-all z-10"
              onClick={onClose}
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          <div className="space-y-4 md:space-y-6 px-2 md:px-0">
            <h1 className="text-xl md:text-3xl font-black tracking-tight text-slate-900 leading-tight">
              {video.title}
            </h1>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 md:gap-6 pb-6 border-b border-slate-100">
              <div className="flex items-center justify-between sm:justify-start gap-4 md:gap-6">
                <div 
                  className="flex items-center gap-3 md:gap-4 cursor-pointer group/author"
                  onClick={() => onChannelClick(video.creator_id)}
                >
                  <div className="w-10 h-10 md:w-12 md:h-12 rounded-full border-2 border-white shadow-md overflow-hidden bg-slate-100 flex items-center justify-center font-black text-slate-400 group-hover/author:border-orange-200 transition-all">
                    {video.profiles?.avatar_url ? (
                      <img src={video.profiles.avatar_url} className="w-full h-full object-cover" alt="Avatar" />
                    ) : (
                      <span className="text-sm md:text-base">{(video.profiles?.username || 'C')[0].toUpperCase()}</span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-black text-slate-900 text-sm md:text-base group-hover/author:text-orange-600 transition-colors">{video.profiles?.username || 'Creator'}</h3>
                    <p className="text-[10px] md:text-xs text-slate-400 font-bold uppercase tracking-tighter">Verified Creator</p>
                  </div>
                </div>
                <Button className="bg-slate-900 hover:bg-slate-800 text-white rounded-xl md:rounded-[14px] px-4 md:px-8 font-black h-10 md:h-11 transition-all text-xs md:text-sm">
                  Subscribe
                </Button>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0 no-scrollbar">
                <div className="flex bg-white border border-slate-200 rounded-xl md:rounded-2xl h-10 md:h-11 p-1 shadow-sm shrink-0">
                  <Button 
                    variant="ghost" 
                    onClick={handleLike}
                    className={`rounded-lg md:rounded-xl gap-2 px-3 md:px-6 font-bold text-xs md:text-sm transition-all ${isLiked ? 'text-orange-600 bg-orange-50' : 'text-slate-600 hover:bg-slate-50'}`}
                  >
                    <ThumbsUp className={`w-3.5 h-3.5 md:w-4 md:h-4 ${isLiked ? 'fill-orange-600' : ''}`} /> 
                    {likesCount > 1000 ? `${(likesCount/1000).toFixed(1)}K` : likesCount}
                  </Button>
                  <div className="w-[1px] h-3 md:h-4 bg-slate-100 self-center" />
                  <Button variant="ghost" className="rounded-lg md:rounded-xl px-3 md:px-5 hover:bg-slate-50 text-slate-600">
                    <ThumbsDown className="w-3.5 h-3.5 md:w-4 md:h-4" />
                  </Button>
                </div>
                <Button variant="outline" className="border-slate-200 bg-white hover:bg-slate-50 rounded-xl md:rounded-2xl h-10 md:h-11 gap-2 font-bold px-4 md:px-6 shadow-sm shrink-0 text-xs md:text-sm">
                  <Share2 className="w-3.5 h-3.5 md:w-4 md:h-4" /> Share
                </Button>
                {isOwner && (
                  <Button 
                    variant="destructive" 
                    className="bg-red-50 text-red-600 hover:bg-red-100 border-none rounded-xl md:rounded-2xl h-10 md:h-11 gap-2 font-bold px-4 md:px-6 shrink-0 text-xs md:text-sm"
                    onClick={onDelete}
                  >
                    <Trash2 className="w-3.5 h-3.5 md:w-4 md:h-4" /> Delete
                  </Button>
                )}
              </div>
            </div>

            <div className="bg-white rounded-[20px] md:rounded-[24px] p-4 md:p-6 text-sm border border-slate-100 shadow-sm relative overflow-hidden ring-1 ring-slate-100">
              <div className="flex items-center gap-2 font-black text-slate-900 mb-2 md:mb-3 text-[10px] md:text-xs uppercase tracking-widest">
                <span>{video.view_count.toLocaleString()} views</span>
                <span className="opacity-20">•</span>
                <span>Published {new Date(video.created_at).toLocaleDateString()}</span>
              </div>
              <div className={`text-slate-600 leading-relaxed font-medium text-xs md:text-sm ${isDescriptionExpanded ? '' : 'line-clamp-2'}`}>
                {video.description || 'No description provided.'}
              </div>
              <button 
                className="mt-3 md:mt-4 font-black text-orange-600 hover:text-orange-700 text-[10px] md:text-xs uppercase tracking-widest block transition-colors"
                onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
              >
                {isDescriptionExpanded ? 'Collapse' : 'More'}
              </button>
            </div>

            {/* Comments Section */}
            <div className="bg-white rounded-[24px] md:rounded-[32px] p-6 md:p-10 border border-slate-100 shadow-sm space-y-8">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-lg md:text-2xl text-slate-900 tracking-tight flex items-center gap-3">
                  Discussion <Badge variant="secondary" className="bg-slate-100 text-slate-500 rounded-lg">{comments.length}</Badge>
                </h3>
              </div>

              <form onSubmit={handleComment} className="flex gap-4 items-start">
                <div className="hidden sm:flex w-10 h-10 rounded-full bg-slate-100 shrink-0 border-2 border-white shadow-sm items-center justify-center font-black text-slate-400 overflow-hidden">
                   {currentUserId ? 'U' : '?'}
                </div>
                <div className="flex-1 relative">
                  <Input 
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Contribute to the conversation..." 
                    className="bg-slate-50 border-none h-12 pr-12 rounded-2xl font-medium focus:ring-2 focus:ring-orange-100 transition-all"
                  />
                  <Button 
                    type="submit"
                    disabled={isSubmittingComment || !newComment.trim()}
                    className="absolute right-1 top-1 bottom-1 w-10 h-10 rounded-xl bg-slate-900 hover:bg-orange-600 text-white transition-all disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </form>

              <div className="space-y-6 md:space-y-8 pt-4">
                {comments.map((comment) => (
                  <div key={comment.id} className="flex gap-4 group">
                    <div 
                      className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-slate-50 border-2 border-white shadow-sm shrink-0 flex items-center justify-center font-black text-slate-400 overflow-hidden cursor-pointer"
                      onClick={() => onChannelClick(comment.user_id)}
                    >
                      {comment.profiles?.avatar_url ? (
                        <img src={comment.profiles.avatar_url} className="w-full h-full object-cover" alt="Avatar" />
                      ) : (
                        <span>{(comment.profiles?.username || 'C')[0].toUpperCase()}</span>
                      )}
                    </div>
                    <div className="flex-1 space-y-1 pt-1">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-slate-900 text-xs md:text-sm">{comment.profiles?.username || 'Community Member'}</span>
                        <span className="text-[10px] md:text-xs text-slate-400 font-bold uppercase tracking-tighter opacity-0 group-hover:opacity-100 transition-opacity">
                          {new Date(comment.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-slate-600 text-xs md:text-sm leading-relaxed font-medium">{comment.content}</p>
                      <div className="flex items-center gap-4 pt-1">
                        <button className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-orange-600 transition-colors">Like</button>
                        <button className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-600 transition-colors">Reply</button>
                      </div>
                    </div>
                  </div>
                ))}

                {comments.length === 0 && (
                  <div className="text-center py-10 opacity-40">
                    <MessageSquare className="w-8 h-8 mx-auto mb-4" />
                    <p className="font-black uppercase tracking-widest text-[10px]">No comments yet.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar Column */}
        <div className="space-y-4 md:space-y-6 px-2 md:px-0">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-black text-base md:text-lg text-slate-900 tracking-tight">Bharat Pipeline</h3>
            <Badge variant="outline" className="bg-white text-[9px] md:text-[10px] font-black uppercase tracking-widest text-slate-400 border-slate-200">Recommended</Badge>
          </div>
          <div className="space-y-4 md:space-y-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="flex gap-3 md:gap-4 group cursor-pointer bg-white p-2 md:p-3 rounded-xl md:rounded-2xl border border-transparent hover:border-slate-100 hover:shadow-lg transition-all duration-300">
                <div className="w-28 md:w-32 aspect-video rounded-lg md:rounded-xl bg-slate-100 overflow-hidden flex-shrink-0 relative">
                  <img 
                    src={`https://images.unsplash.com/photo-1611162617474-5b21e879e113?auto=format&fit=crop&w=200&q=80`} 
                    className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-500" 
                    alt="Next video"
                  />
                  <div className="absolute bottom-1 right-1 bg-black/80 text-[8px] font-black text-white px-1 rounded uppercase">10:22</div>
                </div>
                <div className="flex-1 pt-0.5">
                  <h4 className="text-[11px] md:text-xs font-black line-clamp-2 leading-tight text-slate-900 group-hover:text-orange-600 transition-colors">
                    Recommended video for you based on interests
                  </h4>
                  <p className="text-[9px] md:text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-tighter">Verified Channel</p>
                  <div className="flex items-center gap-1.5 mt-1 text-[8px] md:text-[9px] font-bold text-slate-300 uppercase tracking-tight">
                    <span>1.2M views</span>
                    <span className="opacity-40">&bull;</span>
                    <span>1 day ago</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
