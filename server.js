const express = require('express');
const path = require('path');
const axios = require('axios');
const { instagramDL } = require('./scrapers/instagram');
const { yt1s } = require('./scrapers/youtube');
const { tiktokdlRifky } = require('./scrapers/tiktok');
const { fdown } = require('./scrapers/facebook');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Identify platform from URL
function identifyPlatform(url) {
    const lowerUrl = url.toLowerCase();
    if (lowerUrl.includes('instagram.com') || lowerUrl.includes('instagr.am')) {
        return 'instagram';
    } else if (lowerUrl.includes('youtube.com') || lowerUrl.includes('youtu.be')) {
        return 'youtube';
    } else if (lowerUrl.includes('tiktok.com')) {
        return 'tiktok';
    } else if (lowerUrl.includes('facebook.com') || lowerUrl.includes('fb.watch')) {
        return 'facebook';
    }
    return 'unknown';
}

// POST /api/download - Main download endpoint
app.post('/api/download', async (req, res) => {
    try {
        const { url } = req.body;
        
        if (!url) {
            return res.status(400).json({ error: 'URL is required' });
        }
        
        const platform = identifyPlatform(url);
        
        if (platform === 'unknown') {
            return res.status(400).json({ 
                error: 'Unsupported platform. Currently supports: Instagram, YouTube, TikTok, Facebook' 
            });
        }
        
        let result;
        
        switch (platform) {
            case 'instagram':
                const igResult = await instagramDL(url);
                if (!igResult.status) throw new Error(igResult.message);
                // Convert RifkyShre format to standard format
                // Extract video URLs from media array
                const videoUrls = igResult.result.media
                    ?.filter(m => m.type === 'video')
                    ?.map(m => m.url) || [];
                const imageUrls = igResult.result.media
                    ?.filter(m => m.type === 'image')
                    ?.map(m => m.url) || [];
                
                console.log(`[RifkyShre] Instagram: ${igResult.result.media?.length} media items found`);
                console.log(`[RifkyShre] Images: ${imageUrls.length}, Videos: ${videoUrls.length}`);
                imageUrls.forEach((u, i) => {
                    const uniquePart = u.includes('instagram.f') ? u.split('instagram.f')[1]?.substring(0, 40) : u.substring(0, 60);
                    console.log(`[RifkyShre] Image ${i}: instagram.f${uniquePart}...`);
                });
                
                // Determine correct type for carousel (if only images, type should be photo)
                let igType = igResult.result.type || 'video';
                if (igType === 'carousel' && imageUrls.length > 0 && videoUrls.length === 0) {
                    igType = 'photo'; // Carousel with only images
                }
                
                result = {
                    type: igType,
                    username: igResult.result.metadata?.username,
                    thumb: igResult.thumbnail, // Thumbnail dari top level response
                    title: igResult.result.metadata?.caption || 'Instagram Video',
                    videos: videoUrls,
                    images: imageUrls,
                    mp3: [],
                    videoId: igResult.result.videoId
                };
                break;
            case 'youtube':
                result = await yt1s(url);
                break;
            case 'tiktok':
                const tiktokResult = await tiktokdlRifky(url);
                if (!tiktokResult.status) throw new Error(tiktokResult.message);
                // Convert RifkyShre format to standard format
                result = {
                    type: 'video',
                    username: tiktokResult.author?.uniqueId || 'TikTok User',
                    thumb: tiktokResult.thumbnail,
                    title: tiktokResult.title || 'TikTok Video',
                    videos: tiktokResult.videoUrl ? [tiktokResult.videoUrl] : [],
                    images: [],
                    mp3: [],
                    videoId: tiktokResult.videoId // Include videoId for frontend download naming
                };
                break;
            case 'facebook':
                result = await fdown(url);
                break;
            default:
                return res.status(400).json({ error: 'Unsupported platform' });
        }
        
        if (!result || (result.videos.length === 0 && result.images.length === 0 && result.mp3.length === 0)) {
            return res.status(404).json({ error: 'No downloadable content found' });
        }
        
        // Add platform info and a generated title
        result.platform = platform;
        result.title = result.title || `${platform.charAt(0).toUpperCase() + platform.slice(1)} Content`;
        
        res.json(result);
        
    } catch (error) {
        console.error('Download error:', error.message);
        res.status(500).json({ 
            error: error.message || 'Failed to fetch content. Please try again.' 
        });
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Proxy endpoint for downloading videos (bypass CORS)
app.get('/api/download-proxy', async (req, res) => {
    const { url, filename } = req.query;
    
    if (!url) {
        console.error('[Proxy] URL parameter missing');
        return res.status(400).json({ error: 'URL parameter required' });
    }
    
    try {
        const decodedUrl = decodeURIComponent(url);
        console.log('[Proxy] Downloading:', decodedUrl.substring(0, 80) + '...');

        // Determine proper referer based on URL
        const isEpsiloncloud = decodedUrl.includes('epsiloncloud');
        const referer = isEpsiloncloud ? 'https://ytmp3.gs/' : 'https://www.instagram.com/';
        const origin = isEpsiloncloud ? 'https://ytmp3.gs' : 'https://www.instagram.com';

        // Fetch directly with proper headers (server-side has no CORS)
        const response = await axios.get(decodedUrl, {
            responseType: 'stream',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
                'Accept': '*/*',
                'Accept-Language': 'en-US,en;q=0.9',
                'Referer': referer,
                'Origin': origin
            },
            timeout: 60000,
            maxRedirects: 5
        });
        
        const contentType = response.headers['content-type'] || 'video/mp4';
        const contentLength = response.headers['content-length'];
        
        console.log('[Proxy] Content-Type:', contentType);
        
        // Set headers for download
        res.setHeader('Content-Type', contentType);
        if (contentLength) {
            res.setHeader('Content-Length', contentLength);
        }
        res.setHeader('Content-Disposition', `attachment; filename="${filename || 'RifkyShre_Video.mp4'}"`);
        
        // Handle stream errors
        response.data.on('error', (err) => {
            console.error('[Proxy] Stream error:', err.message);
            if (!res.headersSent) {
                res.status(500).json({ error: 'Stream error' });
            }
        });
        
        // Stream video to client
        response.data.pipe(res);
        
        console.log('[Proxy] Streaming started');
    } catch (error) {
        console.error('[Proxy] Error:', error.message);
        if (error.response) {
            console.error('[Proxy] Status:', error.response.status);
        }
        res.status(500).json({ error: 'Failed to proxy download: ' + error.message });
    }
});

// Serve index.html for all other routes (SPA support)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 RifkyShre DL Server running on http://localhost:${PORT}`);
    console.log(`📁 Public folder: ${path.join(__dirname, 'public')}`);
});

module.exports = app;
