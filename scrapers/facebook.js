const axios = require('axios')
const { JSDOM } = require('jsdom')

// Proxy URL for CORS bypass
const PROXY_URL = 'https://cors.siputzx.my.id/'

function fixUrl(link) {
  if (!link) return null
  return link.replace(/\\\//g, '/').replace(/\\u00253D/g, '=')
}

function formatNumber(val) {
  if (!val) return null
  const str = String(val).trim()
  if (str.match(/[KM]$/i)) return str.toUpperCase()
  const num = parseInt(str.replace(/[^0-9]/g, ''))
  if (isNaN(num)) return null
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + 'M'
  if (num >= 1_000) return (num / 1_000).toFixed(1) + 'K'
  return num.toString()
}

function extractFromScript(content) {
  const result = {}
  const videoMatch = content.match(/"video":({[\s\S]*?})(?:,|;|\s|$)/)
  if (!videoMatch) return result
  try {
    const data = JSON.parse(videoMatch[1].replace(/\\(.)/g, '$1'))
    result.videoQualities = {}
    const qualityKeys = {
      '1080p': ['browser_native_hd_url', 'hd_src', 'playable_url_quality_hd', 'hd_url'],
      '720p': ['playable_url', 'video_url', 'sd_src', 'browser_native_sd_url', 'quality_sd'],
      '480p': ['playable_url_quality_480', 'quality_480'],
      '360p': ['playable_url_quality_360', 'quality_360', 'low_url'],
      '240p': ['playable_url_quality_240', 'quality_240']
    }
    for (const [quality, keys] of Object.entries(qualityKeys)) {
      for (const key of keys) {
        const url = data[key]
        if (url && typeof url === 'string' && url.startsWith('http')) {
          result.videoQualities[quality] = fixUrl(url)
          break
        }
      }
    }
    result.thumbnail = data.thumbnail_src || (data.thumbnail && data.thumbnail.uri)
    result.title = data.savable_title || data.title
    result.description = data.savable_description || data.description
    result.uploader = (data.owner && data.owner.name) || (data.video_owner && data.video_owner.name)
    result.views = data.video_view_count || data.view_count
    result.reactions = data.reaction_count || data.like_count
    result.duration = data.video_duration || data.duration
    result.videoId = data.video_id || data.id
    result.uploaderId = data.owner?.id
    result.uploaderProfilePic = data.owner?.thumbnail
  } catch (e) {
    const hdMatch = content.match(/"browser_native_hd_url":"([^"]+)"/)
    const sdMatch = content.match(/"browser_native_sd_url":"([^"]+)"/)
    if (hdMatch) result.hd = fixUrl(hdMatch[1])
    if (sdMatch) result.sd = fixUrl(sdMatch[1])
  }
  return result
}

function extractFromMeta(doc) {
  const result = {}
  const metas = doc.querySelectorAll('meta')
  for (const meta of metas) {
    const prop = meta.getAttribute('property') || meta.getAttribute('name')
    const content = meta.getAttribute('content')
    if (!prop || !content) continue
    if (prop === 'og:title') result.title = content
    if (prop === 'og:description') result.description = content
    if (prop === 'og:image') result.thumbnail = content
    if (prop === 'og:video:duration') result.duration = parseInt(content)
    if (prop === 'og:video:url') result.videoUrl = content
  }
  return result
}

function extractStatsFromTitle(title) {
  const result = {}
  if (!title) return result
  const statMatch = title.match(/(\d+(?:\.\d+)?[KM]?)\s*(?:views|reactions)?\s*[·•]\s*(\d+(?:\.\d+)?[KM]?)\s*(?:shares|reactions)?/i)
  if (statMatch) {
    result.views = formatNumber(statMatch[1])
    result.reactions = formatNumber(statMatch[2])
  } else {
    const singleReaction = title.match(/(\d+(?:\.\d+)?[KM]?)\s*reactions?/i)
    if (singleReaction) result.reactions = formatNumber(singleReaction[1])
  }
  const parts = title.split('|')
  if (parts.length > 1) result.uploader = parts[parts.length - 1].trim()
  return result
}

// Wrap URL with proxy
function proxify(url) {
  if (!url || url.includes(PROXY_URL)) return url
  return `${PROXY_URL}${url}`
}

// Main Facebook downloader - Using JSDOM
async function facebookDL(url) {
  try {
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
      'Connection': 'keep-alive',
      'Upgrade-Insecure-Requests': '1',
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Site': 'none',
      'Sec-Fetch-User': '?1',
      'Cache-Control': 'max-age=0',
      'Referer': 'https://www.facebook.com/'
    }

    try {
      const resp = await axios.get(url, {
        headers,
        timeout: 30000,
        maxRedirects: 5,
        validateStatus: () => true
      })
      
      if (resp.status !== 200) throw new Error(`HTTP ${resp.status}`)
      
      const html = resp.data
      const finalUrl = resp.request?.res?.responseUrl || url

      const dom = new JSDOM(html)
      const doc = dom.window.document

      let result = {
        status: true,
        creator: "RifkyShre",
        title: "Facebook Video",
        thumbnail: null,
        author: "Facebook User",
        videoQualities: {},
        videoUrl: null,
        isReel: finalUrl.includes('/reel/') || finalUrl.includes('/share/r/'),
        links: []
      }

      // Extract from scripts
      const scripts = doc.querySelectorAll('script')
      for (const script of scripts) {
        const extracted = extractFromScript(script.textContent || '')
        if (extracted.videoQualities && Object.keys(extracted.videoQualities).length) {
          result.videoQualities = { ...result.videoQualities, ...extracted.videoQualities }
        }
        if (extracted.hd) result.videoQualities['720p'] = extracted.hd
        if (extracted.sd) result.videoQualities['360p'] = extracted.sd
        if (extracted.thumbnail && !result.thumbnail) result.thumbnail = extracted.thumbnail
        if (extracted.title && !result.title) result.title = extracted.title
        if (extracted.uploader && !result.author) result.author = extracted.uploader
      }

      // Extract from meta tags
      const meta = extractFromMeta(doc)
      if (meta.title && !result.title) result.title = meta.title
      if (meta.description) result.description = meta.description
      if (meta.thumbnail && !result.thumbnail) result.thumbnail = meta.thumbnail
      if (meta.videoUrl && !result.videoUrl) result.videoUrl = meta.videoUrl

      // Fallback to title tag
      if (!result.title) {
        const titleTag = doc.querySelector('title')
        if (titleTag) result.title = titleTag.textContent
      }

      // Fix URLs
      for (const q in result.videoQualities) result.videoQualities[q] = fixUrl(result.videoQualities[q])
      if (result.thumbnail) result.thumbnail = fixUrl(result.thumbnail)
      if (result.videoUrl) result.videoUrl = fixUrl(result.videoUrl)

      // Determine best quality and create videos array for frontend
      const qualityOrder = ['1080p', '720p', '480p', '360p', '240p']
      const videos = []
      for (const q of qualityOrder) {
        if (result.videoQualities[q]) {
          if (!result.videoUrl) result.videoUrl = result.videoQualities[q]
          videos.push({
            url: proxify(result.videoQualities[q]),
            quality: q,
            ext: 'mp4',
            size: null,
            label: `${q} Quality`
          })
        }
      }

      // Wrap thumbnail with proxy
      if (result.thumbnail) {
        result.thumbnail = proxify(result.thumbnail)
      }

      if (!result.videoUrl && videos.length === 0) {
        return {
          status: false,
          creator: "RifkyShre",
          error: "No video found",
          message: "Could not find video in this Facebook URL."
        }
      }

      // Return format expected by frontend
      return {
        status: true,
        creator: "RifkyShre",
        type: 'video',
        username: result.author,
        thumb: result.thumbnail,
        title: result.title,
        videos: videos,
        images: [],
        mp3: []
      }
    } catch (err) {
      console.error('Facebook scraper error:', err.message)
      return {
        status: false,
        creator: "RifkyShre",
        error: err.message,
        message: "Failed to fetch Facebook video. Please check the URL."
      }
    }
  } catch (error) {
    console.error('Facebook scraper error:', error.message)
    return {
      status: false,
      creator: "RifkyShre",
      error: error.message,
      message: "Failed to fetch Facebook video. Please check the URL."
    }
  }
}

module.exports = { facebookDL, fdown: facebookDL }
