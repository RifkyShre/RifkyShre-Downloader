# RifkyShre Downloader

A premium video downloader supporting multiple platforms including YouTube, Instagram, Facebook, and TikTok.

## Features

- **Multi-Platform Support**: Download videos from YouTube, Instagram, Facebook, and TikTok
- **High Quality**: Get videos in various qualities (1080p, 720p, 480p, 360p)
- **Fast & Reliable**: Optimized scraping engine for quick downloads
- **Modern UI**: Beautiful dark-themed interface with smooth animations

## Supported Platforms

| Platform | Supported Content |
|----------|-------------------|
| YouTube | Videos, Shorts, Music |
| Instagram | Reels, Posts, Carousel |
| Facebook | Videos, Reels |
| TikTok | Videos |

## Installation

```bash
npm install
node server.js
```

Then open `http://localhost:3000` in your browser.

## API Usage

### Download Endpoint

```
GET /api/download?url={video_url}
```

**Example Response:**
```json
{
  "status": true,
  "creator": "RifkyShre",
  "type": "video",
  "title": "Video Title",
  "thumbnail": "thumbnail_url",
  "videos": [
    {
      "url": "download_url",
      "quality": "720p",
      "label": "720p MP4"
    }
  ]
}
```

## Tech Stack

- Node.js
- Express.js
- Axios
- Cheerio/JSDOM
- Tailwind CSS

## License

© 2026 RifkyShre - Managed by RifkyShre
