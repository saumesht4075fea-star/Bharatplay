import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Upload, 
  Video, 
  FileVideo, 
  Sparkles,
  Loader2,
  CheckCircle2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  onUploadSuccess?: () => void;
}

export function UploadModal({ isOpen, onClose, userId, onUploadSuccess }: UploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<Blob | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isSuccess, setIsSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const generateThumbnail = (videoFile: File): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      const url = URL.createObjectURL(videoFile);
      
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;

      const cleanup = () => {
        URL.revokeObjectURL(url);
        video.remove();
      };

      video.onloadeddata = () => {
        // Wait for loadeddata specifically to ensure dimensions are correct
        const targetTime = Math.min(video.duration, 1);
        video.currentTime = Number.isFinite(targetTime) ? targetTime : 0;
      };

      video.onseeked = () => {
        const capture = () => {
          try {
            const canvas = document.createElement('canvas');
            const width = video.videoWidth;
            const height = video.videoHeight;
            
            if (width === 0 || height === 0) {
              // Try to wait a bit longer if dimensions are zero but we got seeked
              if (video.readyState >= 2) {
                setTimeout(capture, 200);
                return;
              }
              cleanup();
              reject(new Error('Video dimensions are zero even after seeked'));
              return;
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            
            if (!ctx) {
              cleanup();
              reject(new Error('Failed to get canvas context'));
              return;
            }

            ctx.drawImage(video, 0, 0, width, height);
            canvas.toBlob((blob) => {
              cleanup();
              if (blob) resolve(blob);
              else reject(new Error('Canvas to Blob failed'));
            }, 'image/jpeg', 0.85);
          } catch (err) {
            cleanup();
            reject(err);
          }
        };

        // Small delay to ensure frame is rendered
        setTimeout(capture, 100);
      };

      video.onerror = (e) => {
        cleanup();
        reject(new Error(`Video loading failed: ${e}`));
      };

      video.src = url;
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.type.startsWith('video/')) {
        setFile(selectedFile);
        if (!title) setTitle(selectedFile.name.split('.')[0]);
        
        try {
          const thumbBlob = await generateThumbnail(selectedFile);
          setThumbnailFile(thumbBlob);
          setThumbnailPreview(URL.createObjectURL(thumbBlob));
        } catch (err) {
          console.error('Thumbnail gen failed:', err);
        }
      } else {
        toast.error('Please select a valid video file');
      }
    }
  };

  const handleUpload = async () => {
    if (!file || !title) {
      toast.error('File and Title are required');
      return;
    }

    setIsUploading(true);
    setUploadProgress(2);

    try {
      // 1. Ensure profile exists
      const { data: profileExists, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .single();
      
      if (!profileExists || profileError) {
        await supabase.from('profiles').insert({ 
          id: userId, 
          username: `user_${userId.slice(0, 5)}`,
          full_name: 'New User'
        });
      }

      setUploadProgress(5);
      
      // 2. Upload Thumbnail to Supabase Storage
      let thumbnailUrl = '';
      if (thumbnailFile) {
        const thumbName = `thumb-${Math.random().toString(36).substring(2)}.jpg`;
        const thumbPath = `${userId}/${thumbName}`;
        const { error: thumbError } = await supabase.storage
          .from('videos')
          .upload(thumbPath, thumbnailFile);
        
        if (!thumbError) {
          const { data: { publicUrl: tUrl } } = supabase.storage
            .from('videos')
            .getPublicUrl(thumbPath);
          thumbnailUrl = tUrl;
        }
      }

      setUploadProgress(10);

      // 3. Create Mux Direct Upload
      const muxUploadRes = await fetch('/api/mux/create-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!muxUploadRes.ok) {
        throw new Error('Failed to create Mux upload session');
      }

      const muxUpload = await muxUploadRes.json();
      const uploadUrl = muxUpload.url;
      const uploadId = muxUpload.id;

      setUploadProgress(15);

      // 4. Upload file directly to Mux
      const xhr = new XMLHttpRequest();
      const uploadPromise = new Promise((resolve, reject) => {
        xhr.open('PUT', uploadUrl);
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            // Mapping 15% to 85% for the actual file upload progress
            const progress = 15 + (e.loaded / e.total) * 70;
            setUploadProgress(progress);
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.response);
          else reject(new Error(`Mux upload failed with status ${xhr.status}`));
        };
        xhr.onerror = () => reject(new Error('Mux upload network error'));
        xhr.send(file);
      });

      await uploadPromise;
      setUploadProgress(85);

      // 5. Wait for Mux Asset & Playback ID (Polling every 2 seconds for a minute)
      let playbackId = '';
      let attempts = 0;
      const maxAttempts = 30; 

      while (attempts < maxAttempts && !playbackId) {
        try {
          const statusRes = await fetch(`/api/mux/upload/${uploadId}`);
          if (statusRes.ok) {
            const status = await statusRes.json();
            if (status.playback_id) {
              playbackId = status.playback_id;
            } else if (status.status === 'errored') {
              throw new Error('Mux processing failed');
            }
          }
        } catch (err) {
          console.warn('Polling error:', err);
        }
        
        if (!playbackId) {
          await new Promise(r => setTimeout(r, 2000));
          attempts++;
          setUploadProgress(85 + (attempts / maxAttempts) * 14);
        }
      }

      if (!playbackId) {
        throw new Error('Streaming optimization is taking longer than expected. Please wait a few moments and refresh.');
      }

      // 6. Save record to Supabase
      const { error: insertError } = await supabase
        .from('videos')
        .insert({
          creator_id: userId,
          title,
          description: description || '',
          mux_playback_id: playbackId, // Store the playback ID!
          thumbnail_url: thumbnailUrl,
          status: 'ready',
          view_count: 0,
          created_at: new Date().toISOString()
        });

      if (insertError) throw insertError;

      setUploadProgress(100);
      setIsSuccess(true);
      toast.success('Video Published!');
      
      if (onUploadSuccess) onUploadSuccess();
      
      setTimeout(() => {
        onClose();
        resetForm();
      }, 2000);

    } catch (error: any) {
      console.error('Upload Error Details:', error);
      toast.error(`Error: ${error.message || 'Video upload failed'}`);
      setIsUploading(false);
    }
  };

  const resetForm = () => {
    setFile(null);
    setThumbnailFile(null);
    setThumbnailPreview(null);
    setTitle('');
    setDescription('');
    setIsUploading(false);
    setUploadProgress(0);
    setIsSuccess(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={onClose}
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative bg-white w-full max-w-2xl rounded-[32px] shadow-2xl overflow-hidden border border-slate-100"
      >
        <div className="p-6 md:p-8">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-orange-50 flex items-center justify-center text-orange-600">
                <Upload className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">Upload Video</h2>
                <p className="text-slate-500 font-bold text-[10px] uppercase tracking-widest text-center">Direct Video Upload</p>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={onClose}
              className="rounded-full hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          {!file ? (
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="group relative border-2 border-dashed border-slate-200 hover:border-orange-200 rounded-[32px] p-12 text-center transition-all cursor-pointer hover:bg-orange-50/30"
            >
              <input 
                type="file" 
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="video/*"
                className="hidden"
              />
              <div className="mx-auto w-20 h-20 rounded-full bg-slate-50 group-hover:bg-orange-100 flex items-center justify-center mb-6 transition-colors">
                <FileVideo className="w-10 h-10 text-slate-400 group-hover:text-orange-600 transition-colors" />
              </div>
              <h3 className="text-xl font-black text-slate-900 mb-2 text-center">Select Video File</h3>
              <p className="text-slate-500 font-medium mb-6 text-center">Drag and drop or click to browse</p>
            </div>
          ) : isSuccess ? (
            <div className="text-center py-12">
              <motion.div 
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="w-24 h-24 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-6 text-green-600"
              >
                <CheckCircle2 className="w-12 h-12" />
              </motion.div>
              <h3 className="text-2xl font-black text-slate-900 mb-2">Upload Successful</h3>
              <p className="text-slate-500 font-medium tracking-tight">Your video is now live on the platform.</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row gap-6">
                <div className="w-full md:w-40 aspect-video bg-slate-100 rounded-xl flex items-center justify-center border border-slate-200 text-slate-400 overflow-hidden relative">
                  {thumbnailPreview ? (
                    <img src={thumbnailPreview} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <Video className="w-8 h-8" />
                  )}
                </div>
                <div className="flex-1 space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-black tracking-widest text-slate-400 ml-1 text-center">Video Title</label>
                    <Input 
                      value={title} 
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Title..."
                      className="rounded-xl border-slate-200 focus:ring-orange-100 h-11 font-bold"
                      disabled={isUploading}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-black tracking-widest text-slate-400 ml-1 text-center">Description</label>
                    <textarea 
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="What is this about?"
                      className="w-full h-24 rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-100 transition-all font-medium resize-none"
                      disabled={isUploading}
                    />
                  </div>
                </div>
              </div>

              {isUploading && (
                <div className="space-y-3">
                  <div className="flex justify-between items-end">
                    <div className="space-y-1">
                      <p className="text-xs font-black text-slate-900 tracking-tight flex items-center gap-2">
                        <Loader2 className="w-3 h-3 animate-spin text-orange-600" /> Transmitting...
                      </p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">{Math.round(uploadProgress)}% Complete</p>
                    </div>
                  </div>
                  <div className="h-2 bg-slate-50 rounded-full overflow-hidden">
                    <motion.div 
                      className="h-full bg-orange-600"
                      initial={{ width: 0 }}
                      animate={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <Button 
                  variant="outline" 
                  onClick={resetForm}
                  disabled={isUploading}
                  className="flex-1 rounded-xl h-12 font-black border-slate-200 text-slate-600"
                >
                  Clear
                </Button>
                <Button 
                  onClick={handleUpload}
                  disabled={isUploading || !title}
                  className="flex-[2] rounded-xl h-12 font-black bg-slate-900 text-white hover:bg-slate-800 transition-all font-bold"
                >
                  {isUploading ? 'Uploading...' : 'Publish Video'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
