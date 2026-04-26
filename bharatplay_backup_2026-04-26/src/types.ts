export interface Profile {
  id: string;
  username: string;
  avatar_url?: string;
  full_name?: string;
  created_at: string;
}

export interface Video {
  id: string;
  creator_id: string;
  title: string;
  description?: string;
  thumbnail_url?: string;
  mux_playback_id?: string;
  status: 'processing' | 'ready' | 'error';
  view_count: number;
  created_at: string;
  profiles?: Profile;
}

export interface WatchLater {
  id: string;
  user_id: string;
  video_id: string;
  created_at: string;
  videos?: Video;
}

export interface Like {
  id: string;
  user_id: string;
  video_id: string;
  created_at: string;
}

export interface Comment {
  id: string;
  user_id: string;
  video_id: string;
  content: string;
  created_at: string;
  profiles?: Profile;
}
