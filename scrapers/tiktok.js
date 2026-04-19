const axios = require('axios');
const cheerio = require('cheerio');
const { CookieJar } = require('tough-cookie');
const { wrapper } = require('axios-cookiejar-support');

async function tiktokdlRifky(url) {
    const jar = new CookieJar();
    const api = wrapper(axios.create({
        jar: jar,
        withCredentials: true,
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
            'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
            'Referer': 'https://www.tiktok.com/',
        }
    }));

    try {
        // Ambil HTML Mentah dari TikTok
        const response = await api.get(url);
        const $ = cheerio.load(response.data);
        const scriptData = $('#__UNIVERSAL_DATA_FOR_REHYDRATION__').html();

        if (!scriptData) throw new Error('Failed to retrieve TikTok video data');

        const json = JSON.parse(scriptData);
        const item = json?.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo?.itemStruct;

        if (!item) throw new Error('Video not found or is private');

        const videoId = item.id;
        const thumbnail = item.video?.cover || item.video?.originCover || item.author?.avatarThumb;
        
        // Gunakan TikWM direct link (No Watermark) - browser user yang download langsung
        const videoUrl = `https://www.tikwm.com/video/media/play/${videoId}.mp4`;

        return {
            status: true,
            creator: "RifkyShre",
            videoId: videoId,
            title: item.desc || 'TikTok Video',
            thumbnail: thumbnail,
            videoUrl: videoUrl
        };

    } catch (err) {
        return {
            status: false,
            message: err.message,
            creator: "RifkyShre"
        };
    }
}

module.exports = { tiktokdlRifky };
