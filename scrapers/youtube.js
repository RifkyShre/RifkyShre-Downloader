"use strict";

const https = require("https");
const http = require("http");
const {
	URL
} = require("url");

const BASE_URL = "https://ytmp3.gs";
const EPSILON_BASE = "https://epsilon.epsiloncloud.org";
const INIT_PATH = "/api/v1/init";
const MAX_REDIRECT = 8;
const MAX_POLL = 40;
const POLL_MS = 3000;
const TIMEOUT_MS = 20_000;

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";

const HEADERS_HTML = {
	"accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
	"accept-encoding": "identity",
	"accept-language": "en-US,en;q=0.9",
	"cache-control": "no-cache",
	"user-agent": UA,
};

const HEADERS_XHR = {
	"accept": "application/json, text/javascript, */*; q=0.01",
	"accept-encoding": "identity",
	"accept-language": "en-US,en;q=0.9",
	"cache-control": "no-cache",
	"pragma": "no-cache",
	"origin": BASE_URL,
	"referer": BASE_URL + "/",
	"user-agent": UA,
	"x-requested-with": "XMLHttpRequest",
};

function request(rawUrl, headers = HEADERS_XHR, parseJson = true) {
	return new Promise((resolve, reject) => {
		const parsed = new URL(rawUrl);
		const lib = parsed.protocol === "https:" ? https : http;

		const opts = {
			hostname: parsed.hostname,
			port: parsed.port || (parsed.protocol === "https:" ? 443 : 80),
			path: parsed.pathname + parsed.search,
			method: "GET",
			headers: {
				...headers,
				host: parsed.hostname
			},
			timeout: TIMEOUT_MS,
		};

		const req = lib.request(opts, (res) => {
			if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
				const next = res.headers.location.startsWith("http") ?
					res.headers.location :
					new URL(res.headers.location, rawUrl).href;
				return resolve(request(next, headers, parseJson));
			}
			let raw = "";
			res.setEncoding("utf8");
			res.on("data", (c) => (raw += c));
			res.on("error", reject);
			res.on("end", () => {
				let body = raw;
				if (parseJson) {
					try {
						body = JSON.parse(raw);
					} catch {
						body = raw;
					}
				}
				resolve({
					status: res.statusCode,
					headers: res.headers,
					body,
					raw
				});
			});
		});

		req.on("timeout", () => {
			req.destroy();
			reject(new Error(`Timeout: ${rawUrl}`));
		});
		req.on("error", reject);
		req.end();
	});
}

function parseCookies(h) {
	if (!h) return "";
	const arr = Array.isArray(h) ? h : [h];
	return arr.map((c) => c.split(";")[0].trim()).filter(Boolean).join("; ");
}

function mergeCookies(base, extra) {
	if (!base && !extra) return "";
	if (!base) return extra;
	if (!extra) return base;
	const map = new Map();
	for (const part of (base + "; " + extra).split(";")) {
		const [k, ...v] = part.trim().split("=");
		if (k) map.set(k.trim(), v.join("=").trim());
	}
	return [...map.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function extractBalancedArray(src, startIdx) {
	let depth = 0,
		inStr = false,
		strCh = "",
		escape = false;
	for (let i = startIdx; i < src.length; i++) {
		const ch = src[i];
		if (escape) {
			escape = false;
			continue;
		}
		if (ch === "\\") {
			escape = true;
			continue;
		}
		if (inStr) {
			if (ch === strCh) inStr = false;
			continue;
		}
		if (ch === '"' || ch === "'") {
			inStr = true;
			strCh = ch;
			continue;
		}
		if (ch === "[") depth++;
		else if (ch === "]") {
			depth--;
			if (depth === 0) return src.slice(startIdx, i + 1);
		}
	}
	return null;
}

function isValidConfig(p) {
	return (
		Array.isArray(p) && p.length >= 5 &&
		Array.isArray(p[0]) && p[0].length > 0 &&
		Array.isArray(p[2]) && p[2].length > 0 &&
		(typeof p[1] === "boolean" || p[1] === 0 || p[1] === 1)
	);
}

function findJsonConfig(src) {
	const parseRe = /\bjson\s*=\s*JSON\.parse\(\s*(['"])([\s\S]*?)\1\s*\)/g;
	let m;
	while ((m = parseRe.exec(src)) !== null) {
		try {
			const p = JSON.parse(m[2]);
			if (isValidConfig(p)) return p;
		} catch {}
	}

	for (const needle of ["var json=", "json=", "var json =", "json ="]) {
		let pos = 0;
		while (true) {
			const idx = src.indexOf(needle, pos);
			if (idx === -1) break;
			const arrStart = src.indexOf("[", idx + needle.length);
			if (arrStart === -1 || arrStart > idx + needle.length + 20) {
				pos = idx + 1;
				continue;
			}
			const raw = extractBalancedArray(src, arrStart);
			if (!raw) {
				pos = idx + 1;
				continue;
			}
			try {
				const p = JSON.parse(raw);
				if (isValidConfig(p)) return p;
			} catch {}
			pos = idx + 1;
		}
	}
	return null;
}

function extractInlineScripts(html) {
	const scripts = [],
		re = /<script(?![^>]*\bsrc\b)[^>]*>([\s\S]*?)<\/script>/gi;
	let m;
	while ((m = re.exec(html)) !== null) {
		if (m[1].trim()) scripts.push(m[1]);
	}
	return scripts;
}

function extractScriptSrcs(html, base) {
	const srcs = [],
		re = /<script[^>]+src=["']([^"']+)["']/gi;
	let m;
	while ((m = re.exec(html)) !== null) {
		try {
			srcs.push(new URL(m[1], base).href);
		} catch {}
	}
	return srcs;
}

function computeAuthorization(json) {
	const j0 = json[0],
		j1 = json[1],
		j2 = json[2];
	let e = "";
	for (let t = 0; t < j0.length; t++)
		e += String.fromCharCode(j0[t] - j2[j2.length - (t + 1)]);
	if (j1) e = e.split("").reverse().join("");
	return e.length > 32 ? e.substring(0, 32) : e;
}

function buildAuthResult(json, cookieJar = "") {
	const authKey = computeAuthorization(json);
	const paramCode = json[6] != null ? json[6] : 106;
	return {
		authKey,
		paramName: String.fromCharCode(paramCode),
		json,
		cookieJar
	};
}

async function getAuthKey() {
	const pageRes = await request(BASE_URL, HEADERS_HTML, false);
	if (pageRes.status !== 200) throw new Error(`Page fetch failed — HTTP ${pageRes.status}`);

	const html = pageRes.raw;
	const cookieJar = parseCookies(pageRes.headers["set-cookie"]);

	const inlineBlocks = extractInlineScripts(html);
	for (const block of inlineBlocks) {
		const cfg = findJsonConfig(block);
		if (cfg) return buildAuthResult(cfg, cookieJar);
	}

	const cfgFromHtml = findJsonConfig(html);
	if (cfgFromHtml) return buildAuthResult(cfgFromHtml, cookieJar);

	const srcs = extractScriptSrcs(html, BASE_URL);
	srcs.sort((a, b) =>
		(/app|main|index|convert|core|chunk|ytmp/i.test(a) ? 0 : 1) -
		(/app|main|index|convert|core|chunk|ytmp/i.test(b) ? 0 : 1)
	);

	for (const src of srcs) {
		try {
			const jsRes = await request(src, {
				...HEADERS_HTML,
				referer: BASE_URL + "/",
				...(cookieJar ? {
					cookie: cookieJar
				} : {})
			}, false);
			if (jsRes.status !== 200) continue;
			const merged = mergeCookies(cookieJar, parseCookies(jsRes.headers["set-cookie"]));
			const cfg = findJsonConfig(jsRes.raw);
			if (cfg) return buildAuthResult(cfg, merged);
		} catch {}
	}

	throw new Error(
		`Could not find json[] config. HTML length: ${html.length}\n` +
		`Inline blocks: ${inlineBlocks.length} | External scripts: ${srcs.length}\n` +
		inlineBlocks.map((b, i) => `[${i}] ${b.slice(0, 120)}`).join("\n")
	);
}

async function initialize(authKey, paramName, cookieJar = "") {
	const t = Math.floor(Date.now() / 1000);
	const qs = `${paramName}=${encodeURIComponent(authKey)}&t=${t}`;
	const hdrs = {
		...HEADERS_XHR,
		...(cookieJar ? {
			cookie: cookieJar
		} : {})
	};

	const directRes = await request(`${EPSILON_BASE}${INIT_PATH}?${qs}`, hdrs);
	if (directRes.status === 200) {
		const data = directRes.body;
		if (!data || (data.error !== 0 && data.error !== "0")) throw new Error(`Initialize API error — ${JSON.stringify(data)}`);
		if (!data.convertURL) throw new Error("Initialize: convertURL missing");
		return {
			convertURL: data.convertURL,
			ts: t,
			via: "direct"
		};
	}
	if (directRes.status === 429) throw new Error("Initialize — 429 Rate limited");

	const proxyRes = await request(`${BASE_URL}/~i/?${qs}`, hdrs);
	if (proxyRes.status === 429) throw new Error("Initialize proxy — 429 Rate limited");
	if (proxyRes.status !== 200) throw new Error(`Initialize failed — direct:${directRes.status} proxy:${proxyRes.status}`);

	const pdata = proxyRes.body;
	if (!pdata || (pdata.error !== 0 && pdata.error !== "0")) throw new Error(`Initialize proxy API error — ${JSON.stringify(pdata)}`);
	if (!pdata.convertURL) throw new Error("Initialize proxy: convertURL missing");
	return {
		convertURL: pdata.convertURL,
		ts: t,
		via: "proxy"
	};
}

async function convert(convertURL, videoId, format) {
	let cur = convertURL,
		hops = 0;
	const chain = [];

	while (hops < MAX_REDIRECT) {
		const t = Math.floor(Date.now() / 1000);
		if (cur.startsWith("/")) cur = BASE_URL + cur;
		if (cur.includes("&v=")) cur = cur.split("&v=")[0];
		const uri = `${cur}&v=${encodeURIComponent(videoId)}&f=${format}&t=${t}`;
		const res = await request(uri);

		if (res.status === 429) throw new Error(`Convert hop ${hops + 1} — 429 Rate limited`);
		if (res.status !== 200) throw new Error(`Convert hop ${hops + 1} — HTTP ${res.status}`);

		const data = res.body;
		chain.push({
			hop: hops + 1,
			url: uri,
			response: data
		});

		if (data.error && data.error !== 0) throw new Error(`Convert error code ${data.error} at hop ${hops + 1}`);
		if (data.redirect === 1 && data.redirectURL) {
			cur = data.redirectURL;
			hops++;
			continue;
		}
		if (data.progressURL || data.downloadURL) {
			return {
				hops: hops + 1,
				progressURL: data.progressURL ?? null,
				downloadURL: data.downloadURL ?? null,
				title: data.title ?? null,
				chain
			};
		}
		throw new Error(`Unexpected convert response: ${JSON.stringify(data)}`);
	}
	throw new Error(`Exceeded max redirect hops (${MAX_REDIRECT})`);
}

async function pollProgress(progressURL) {
	const polls = [];
	for (let i = 0; i < MAX_POLL; i++) {
		const t = Math.floor(Date.now() / 1000);
		const res = await request(`${progressURL}&t=${t}`);
		if (res.status === 429) throw new Error("Progress — 429 Rate limited");
		if (res.status !== 200) throw new Error(`Progress poll — HTTP ${res.status}`);
		const data = res.body;
		polls.push({
			attempt: i + 1,
			timestamp: Date.now(),
			data
		});
		if (data.error && data.error !== 0) throw new Error(`Progress error code ${data.error}`);
		if (data.progress >= 3) break;
		await new Promise((r) => setTimeout(r, POLL_MS));
	}
	return polls;
}

function extractVideoId(input) {
	if (!input) throw new Error("No input provided");
	input = input.trim();
	for (const re of [/[?&]v=([A-Za-z0-9_-]{11})/, /youtu\.be\/([A-Za-z0-9_-]{11})/, /\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})/, /^([A-Za-z0-9_-]{11})$/]) {
		const m = input.match(re);
		if (m) return m[1];
	}
	throw new Error(`Cannot extract video ID from: "${input}"`);
}

function validateFormat(fmt) {
	if (!["mp3", "mp4", "m4a", "webm"].includes(fmt)) throw new Error(`Invalid format "${fmt}". Use: mp3, mp4, m4a, webm`);
	return fmt;
}

async function youtubeDownloader(youtubeInput, format = "mp3", opts = {}) {
	const {
		poll = true
	} = opts;
	const startedAt = Date.now();
	const videoId = extractVideoId(youtubeInput);
	const fmt = validateFormat(format);

	const auth = await getAuthKey();
	const initResult = await initialize(auth.authKey, auth.paramName, auth.cookieJar);
	const conv = await convert(initResult.convertURL, videoId, fmt);

	const progressPolls = (poll && conv.progressURL) ? await pollProgress(conv.progressURL) : null;
	const finishedAt = Date.now();

	return {
		ok: true,
		video: {
			id: videoId,
			url: `https://www.youtube.com/watch?v=${videoId}`,
			title: conv.title ?? null,
			format: fmt
		},
		download: {
			url: conv.downloadURL,
			progressURL: conv.progressURL
		},
		progress: progressPolls,
		timing: {
			startedAt,
			finishedAt,
			durationMs: finishedAt - startedAt
		},
		debug: {
			authKey: auth.authKey,
			paramName: auth.paramName,
			jsonConfig: auth.json,
			via: initResult.via,
			convertChain: conv.chain,
			hops: conv.hops
		},
	};
}

// Wrapper untuk server.js compatibility
async function yt1s(url) {
	try {
		// Fetch both mp4 video and mp3 audio
		const [mp3Data, mp4Data] = await Promise.all([
			youtubeDownloader(url, "mp3", { poll: true }),
			youtubeDownloader(url, "mp4", { poll: true })
		]);

		if (!mp3Data || !mp3Data.ok || !mp3Data.download || !mp3Data.download.url) {
			throw new Error("Failed to convert YouTube URL");
		}

		const videos = [];
		if (mp4Data && mp4Data.ok && mp4Data.download && mp4Data.download.url) {
			videos.push({
				id: 'mp4',
				url: mp4Data.download.url,
				quality: '720p',
				ext: 'mp4',
				size: null,
				label: 'MP4 Video'
			});
		}

		return {
			type: 'video',
			username: "YouTube",
			thumb: `https://i.ytimg.com/vi/${mp3Data.video.id}/hqdefault.jpg`,
			title: mp3Data.video.title || "YouTube Video",
			videos: videos,
			images: [],
			mp3: [{ id: 'mp3', url: mp3Data.download.url }]
		};
	} catch (error) {
		console.error('YouTube Scraper Error:', error.message);
		throw error;
	}
}

module.exports = { yt1s };
