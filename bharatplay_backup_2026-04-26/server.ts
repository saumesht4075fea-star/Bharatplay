import express from 'express';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import Mux from '@mux/mux-node';
import archiver from 'archiver';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Initialize Supabase Admin Client
const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabaseAdmin = (supabaseUrl && supabaseServiceKey) 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : null;

// Initialize Mux Client (Lazy)
let muxClient: Mux | null = null;
const getMux = () => {
  if (!muxClient) {
    const tokenId = process.env.MUX_TOKEN_ID;
    const tokenSecret = process.env.MUX_TOKEN_SECRET;
    if (!tokenId || !tokenSecret) {
      throw new Error('MUX_TOKEN_ID and MUX_TOKEN_SECRET are required');
    }
    muxClient = new Mux({
      tokenId,
      tokenSecret
    });
  }
  return muxClient;
};

app.use(cors());
app.use(express.json());

// API Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', supabaseConnected: !!supabaseAdmin });
});

app.get('/api/project/backup', (req, res) => {
  const archive = archiver('zip', {
    zlib: { level: 9 }
  });

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename=project-backup.zip');

  archive.on('warning', (err) => {
    if (err.code === 'ENOENT') {
      console.warn(err);
    } else {
      throw err;
    }
  });

  archive.on('error', (err) => {
    res.status(500).send({ error: err.message });
  });

  archive.pipe(res);

  // Add source files, package.json, configs, etc.
  // Exclude large or sensitive directories
  archive.glob('**/*', {
    ignore: [
      'node_modules/**', 
      'dist/**', 
      '.git/**', 
      '.next/**', 
      '.cache/**',
      '*.zip'
    ]
  });

  archive.finalize();
});

// Create Mux Direct Upload
app.post('/api/mux/create-upload', async (req, res) => {
  try {
    const mux = getMux();
    const upload = await mux.video.uploads.create({
      new_asset_settings: {
        playback_policy: ['public'],
      },
      cors_origin: '*', // In production, restrict this to your domain
    });
    res.json(upload);
  } catch (error: any) {
    console.error('Mux Upload Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Check Mux Upload/Asset Status
app.get('/api/mux/upload/:id', async (req, res) => {
  try {
    const mux = getMux();
    const upload = await mux.video.uploads.retrieve(req.params.id);
    
    let playbackId = null;
    if (upload.asset_id) {
      const asset = await mux.video.assets.retrieve(upload.asset_id);
      playbackId = asset.playback_ids?.[0]?.id;
    }
    
    res.json({
      status: upload.status,
      asset_id: upload.asset_id,
      playback_id: playbackId
    });
  } catch (error: any) {
    console.error('Mux Retrieve Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Vite Middleware for development
async function setupVite() {
  try {
    if (process.env.NODE_ENV !== 'production') {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.join(process.cwd(), 'dist');
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 BharatPlay Server running on http://0.0.0.0:${PORT}`);
    });
  } catch (error) {
    console.error('CRITICAL SERVER STARTUP ERROR:', error);
    process.exit(1);
  }
}

setupVite();
