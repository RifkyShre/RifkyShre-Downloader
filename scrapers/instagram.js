const axios = require('axios');

/**
 * RIFKYSHRE INSTAGRAM ENGINE v3.5
 * Support: Image, Video, Reels, & Carousel
 * Integrated with CORS Proxy for stable downloads
 */
class InstagramScraper {
  constructor() {
    this.apiV1 = "https://i.instagram.com/api/v1";
    this.userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    this.igAppId = "936619743392459";
    // Proxy dari temanmu untuk menghindari "Site wasn't available"
    this.corsProxy = "https://cors.siputzx.my.id/";
  }

  shortcodeToPk(shortcode) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let n = BigInt(0);
    for (const ch of shortcode) {
      const i = alphabet.indexOf(ch);
      if (i < 0) throw new Error(`Invalid character in URL: "${ch}"`);
      n = n * 64n + BigInt(i);
    }
    return n.toString();
  }

  async fetchData(url) {
    const match = url.match(/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
    if (!match) throw new Error("Invalid Instagram URL format");
    
    const shortcode = match[1];
    const pk = this.shortcodeToPk(shortcode);

    try {
      const res = await axios.get(`${this.apiV1}/media/${pk}/info/`, {
        headers: {
          'User-Agent': this.userAgent,
          'x-ig-app-id': this.igAppId,
          'x-asbd-id': '198387',
          'Accept': '*/*',
          'Cookie': 'sessionid=33986839908%3A8oLfj4TZetVE80%3A13%3AAYgDBuWpx6G5OHoPanWxIC4KQ_B-LdKsjGAVIeH9aQ;'
        }
      });

      const item = res.data.items?.[0];
      if (!item) throw new Error("Media not found or account is private");

      const isCarousel = item.media_type === 8;
      let results = [];

      // FUNGSI UNTUK WRAP URL DENGAN PROXY
      const wrapProxy = (rawUrl) => `${this.corsProxy}${rawUrl}`;

      // Better carousel detection: check for carousel_media array
      const hasCarouselMedia = item.carousel_media && item.carousel_media.length > 0;
      
      if (isCarousel || hasCarouselMedia) {
        // Handle banyak foto/video dalam satu post (carousel)
        results = item.carousel_media.map((m, index) => {
          const isVideo = m.media_type === 2;
          const rawUrl = isVideo ? m.video_versions[0].url : m.image_versions2.candidates[0].url;
          const wrappedUrl = wrapProxy(rawUrl);
          console.log(`[RifkyShre] Carousel item ${index}: ${isVideo ? 'video' : 'image'} - ${rawUrl.substring(0, 60)}...`);
          return {
            url: wrappedUrl,
            type: isVideo ? 'video' : 'image',
            quality: isVideo ? `${m.video_versions[0].width}p` : `HD (${index + 1})`
          };
        });
      } else {
        // Handle single image atau single video/reel
        const isVideo = item.media_type === 2;
        results = [{
          url: wrapProxy(isVideo ? item.video_versions[0].url : item.image_versions2.candidates[0].url),
          type: isVideo ? 'video' : 'image',
          quality: isVideo ? `${item.video_versions[0].width}p` : 'HD'
        }];
      }

      return {
        status: true,
        creator: "RifkyShre",
        thumbnail: wrapProxy(item.image_versions2.candidates[0].url),
        result: {
          shortcode: shortcode,
          type: isCarousel ? 'carousel' : (item.media_type === 2 ? 'video' : 'image'),
          media: results,
          metadata: {
            caption: item.caption?.text || "",
            username: item.user?.username || "unknown",
            full_name: item.user?.full_name || "",
            likes: item.like_count || 0,
            comments: item.comment_count || 0
          }
        }
      };
    } catch (err) {
      console.error("Error Scraper:", err.response?.data || err.message);
      throw new Error("Failed to retrieve data. Please ensure the session is active");
    }
  }
}

async function instagramDL(url) {
  const scraper = new InstagramScraper();
  return await scraper.fetchData(url);
}

module.exports = { instagramDL, InstagramScraper };