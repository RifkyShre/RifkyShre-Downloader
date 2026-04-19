// DOM Elements
const urlInput = document.getElementById('urlInput');
const fetchBtn = document.getElementById('fetchBtn');
const btnText = document.getElementById('btnText');
const btnSpinner = document.getElementById('btnSpinner');
const errorMessage = document.getElementById('errorMessage');
const heroSection = document.getElementById('heroSection');
const resultSection = document.getElementById('resultSection');
const closeResultBtn = document.getElementById('closeResultBtn');
const backToSearchBtn = document.getElementById('backToSearchBtn');
const themeToggle = document.getElementById('themeToggle');
const themeToggleIndicator = document.getElementById('themeToggleIndicator');

// Result Elements
const resultThumb = document.getElementById('resultThumb');
const resultTitle = document.getElementById('resultTitle');
const resultUsername = document.getElementById('resultUsername');
const resultSource = document.getElementById('resultSource');
const resultDuration = document.getElementById('resultDuration');
const downloadLinks = document.getElementById('downloadLinks');
const typeBadge = document.getElementById('typeBadge');

// Tab Buttons
const videoTab = document.getElementById('videoTab');
const audioTab = document.getElementById('audioTab');
const imageTab = document.getElementById('imageTab');

// State
let currentData = null;
let activeTab = 'video';

// Event Listeners
fetchBtn.addEventListener('click', handleFetch);
urlInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleFetch();
});
closeResultBtn.addEventListener('click', hideResults);
backToSearchBtn.addEventListener('click', hideResults);

videoTab.addEventListener('click', () => switchTab('video'));
audioTab.addEventListener('click', () => switchTab('audio'));
imageTab.addEventListener('click', () => switchTab('image'));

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

// Get platform display name
function getPlatformName(platform) {
    const names = {
        'instagram': 'Instagram',
        'youtube': 'YouTube',
        'tiktok': 'TikTok',
        'facebook': 'Facebook',
        'unknown': 'Unknown Platform'
    };
    return names[platform] || 'Unknown Platform';
}

// Get platform icon
function getPlatformIcon(platform) {
    const icons = {
        'instagram': 'camera_outdoor',
        'youtube': 'play_circle',
        'tiktok': 'music_note',
        'facebook': 'social_leaderboard',
        'unknown': 'link'
    };
    return icons[platform] || 'link';
}

// Handle Fetch Button Click
async function handleFetch() {
    const url = urlInput.value.trim();
    
    if (!url) {
        showError('Please enter a URL');
        return;
    }
    
    // Clear previous error
    hideError();
    
    // Show loading state
    setLoading(true);
    
    try {
        const response = await fetch('/api/download', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ url })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Failed to fetch video');
        }
        
        currentData = data;
        displayResults(data, url);
        
    } catch (error) {
        showError(error.message || 'Failed to fetch video. Please try again.');
    } finally {
        setLoading(false);
    }
}

// Set Loading State
function setLoading(loading) {
    if (loading) {
        btnText.textContent = 'Fetching...';
        btnSpinner.classList.remove('hidden');
        fetchBtn.disabled = true;
        fetchBtn.classList.add('opacity-75');
    } else {
        btnText.textContent = 'Fetch';
        btnSpinner.classList.add('hidden');
        fetchBtn.disabled = false;
        fetchBtn.classList.remove('opacity-75');
    }
}

// Show Error Message
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
}

// Hide Error Message
function hideError() {
    errorMessage.classList.add('hidden');
}

// Update quality dropdown based on scraper results
function updateQualityOptions(platform, availableQualities = null) {
    const qualitySelect = document.getElementById('qualitySelect');
    const qualityDropdownMenu = document.getElementById('qualityDropdownMenu');
    const qualityNote = document.getElementById('qualityNote');
    const qualitySelectedText = document.getElementById('qualitySelectedText');
    
    // Clear existing options
    qualitySelect.innerHTML = '';
    qualityDropdownMenu.innerHTML = '';
    
    // Determine quality options
    let options = [];
    
    if (availableQualities && availableQualities.length > 0) {
        options = availableQualities;
    } else {
        // Fallback to platform-specific defaults
        const qualityOptions = {
            'youtube': [
                { value: 'auto', text: 'Auto (Best Available)' },
                { value: '4k', text: '4K Ultra HD (2160p)' },
                { value: '1080', text: 'Full HD (1080p)' },
                { value: '720', text: 'HD (720p)' },
                { value: '480', text: 'SD (480p)' },
                { value: '360', text: 'Low (360p)' }
            ],
            'instagram': [
                { value: 'auto', text: 'Auto (Best Available)' },
                { value: '1080', text: 'High (1080p)' }
            ],
            'tiktok': [
                { value: 'auto', text: 'Auto (Best Available)' },
                { value: '1080', text: 'HD (1080p)' }
            ],
            'facebook': [
                { value: 'auto', text: 'Auto (Best Available)' },
                { value: '1080', text: 'Full HD (1080p)' },
                { value: '720', text: 'HD (720p)' }
            ]
        };
        
        options = qualityOptions[platform] || qualityOptions['youtube'];
    }
    
    // Populate both native select and custom dropdown
    options.forEach((opt, index) => {
        // Native select option (hidden)
        const option = document.createElement('option');
        option.value = opt.value;
        option.textContent = opt.text;
        qualitySelect.appendChild(option);
        
        // Custom dropdown option
        const customOption = document.createElement('div');
        customOption.className = 'quality-option';
        customOption.dataset.value = opt.value;
        customOption.textContent = opt.text;
        if (index === 0) {
            customOption.classList.add('selected');
            qualitySelectedText.textContent = opt.text;
        }
        qualityDropdownMenu.appendChild(customOption);
    });
    
    // Update note text
    const platformNames = {
        'youtube': 'YouTube',
        'instagram': 'Instagram',
        'tiktok': 'TikTok',
        'facebook': 'Facebook'
    };
    qualityNote.textContent = `Available qualities for ${platformNames[platform] || 'this platform'}`;
}

// Display Results
function displayResults(data, originalUrl) {
    const platform = identifyPlatform(originalUrl);
    
    // Set thumbnail
    if (data.thumb) {
        resultThumb.src = data.thumb;
    } else {
        resultThumb.src = `https://placehold.co/400x600/131313/958ea0?text=${getPlatformName(platform)}`;
    }
    
    // Set title with overflow handling
    const title = data.title || `${getPlatformName(platform)} Content`;
    resultTitle.textContent = title;
    resultTitle.title = title; // Show full title on hover
    
    // Set username with overflow handling
    const username = data.username || 'Unknown Creator';
    resultUsername.textContent = username.startsWith('@') ? username : `@${username}`;
    resultUsername.title = username;
    
    // Set source
    resultSource.textContent = getPlatformName(platform);
    
    // Update quality options based on platform and available qualities from scraper
    const availableQualities = data.qualities || null;
    updateQualityOptions(platform, availableQualities);
    
    // Show/hide duration badge for videos
    if (data.type === 'video' || data.videos?.length > 0) {
        resultDuration.classList.remove('hidden');
    } else {
        resultDuration.classList.add('hidden');
    }
    
    // Set type badge
    const typeLabels = {
        'video': 'Video',
        'photo': 'Photo',
        'carousel': 'Carousel',
        'audio': 'Audio'
    };
    typeBadge.innerHTML = `<span class="px-3 py-1 rounded-full bg-tertiary/20 text-tertiary text-xs font-bold uppercase tracking-wider">${typeLabels[data.type] || 'Media'}</span>`;
    
    // Auto-switch format type based on content
    const formatButtons = document.querySelectorAll('[data-format]');
    if (formatButtons.length >= 2) {
        let targetFormat = 'video'; // default
        
        // Check data type to determine which tab to show
        // Priority: Image > Video (if has images, show image tab)
        if (data.type === 'photo' || data.type === 'image') {
            targetFormat = 'image';
        } else if (data.type === 'carousel') {
            // For carousel, check what content is available
            // If more images than videos, show image tab
            if (data.images?.length > 0 && data.images.length >= (data.videos?.length || 0)) {
                targetFormat = 'image';
            } else if (data.videos?.length > 0) {
                targetFormat = 'video';
            }
        } else if (data.images?.length > 0 && (!data.videos || data.videos.length === 0)) {
            // Has only images, no videos
            targetFormat = 'image';
        }
        
        // Trigger click on the appropriate format button
        const targetBtn = document.querySelector(`[data-format="${targetFormat}"]`);
        if (targetBtn) {
            targetBtn.click();
        }
    }
    
    // Configure tabs based on available content
    configureTabs(data);
    
    // Show default tab content
    switchTab('video');
    
    // Show results section, hide hero
    heroSection.classList.add('hidden');
    resultSection.classList.remove('hidden');
    
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Configure available tabs based on data
function configureTabs(data) {
    // Reset tabs
    videoTab.classList.add('hidden');
    audioTab.classList.add('hidden');
    imageTab.classList.add('hidden');
    
    let firstAvailableTab = null;
    
    if (data.videos && data.videos.length > 0) {
        videoTab.classList.remove('hidden');
        if (!firstAvailableTab) firstAvailableTab = 'video';
    }
    
    if (data.mp3 && data.mp3.length > 0) {
        audioTab.classList.remove('hidden');
        if (!firstAvailableTab) firstAvailableTab = 'audio';
    }
    
    if (data.images && data.images.length > 0) {
        imageTab.classList.remove('hidden');
        if (!firstAvailableTab) firstAvailableTab = 'image';
    }
    
    // Set first available tab as active
    if (firstAvailableTab) {
        activeTab = firstAvailableTab;
    }
}

// Switch Tab
function switchTab(tab) {
    if (!currentData) return;
    
    activeTab = tab;
    
    // Update tab styles
    const tabs = [
        { el: videoTab, name: 'video' },
        { el: audioTab, name: 'audio' },
        { el: imageTab, name: 'image' }
    ];
    
    tabs.forEach(({ el, name }) => {
        if (name === tab) {
            el.classList.remove('text-on-surface-variant', 'hover:bg-surface-container-high');
            el.classList.add('bg-gradient-to-r', 'from-primary/20', 'to-primary-container/20', 'text-primary', 'border', 'border-primary/20');
        } else {
            el.classList.add('text-on-surface-variant', 'hover:bg-surface-container-high');
            el.classList.remove('bg-gradient-to-r', 'from-primary/20', 'to-primary-container/20', 'text-primary', 'border', 'border-primary/20');
        }
    });
    
    // Update download links
    updateDownloadLinks();
}

// Update Download Links - show all available content types
function updateDownloadLinks() {
    if (!currentData) return;
    
    downloadLinks.innerHTML = '';
    
    // Collect all available downloads
    const allDownloads = [];
    
    // Get selected quality from dropdown
    const qualitySelect = document.getElementById('qualitySelect');
    const selectedQuality = qualitySelect ? qualitySelect.value : 'auto';
    
    // Add videos - filter by selected quality
    if (currentData.videos && currentData.videos.length > 0) {
        // If auto selected, show only best quality (first one)
        // If specific quality selected, find matching quality
        let videosToShow = currentData.videos;
        if (selectedQuality === 'auto') {
            videosToShow = [currentData.videos[0]]; // Best quality only
        } else {
            // Find video matching selected quality
            const matching = currentData.videos.filter(v => {
                const q = v.quality || v.label || '';
                return q.includes(selectedQuality);
            });
            if (matching.length > 0) videosToShow = matching;
        }
        
        videosToShow.forEach((link, i) => {
            const isObject = typeof link === 'object';
            const qualityLabel = isObject && link.label ? link.label : (isObject && link.quality ? link.quality : null);
            allDownloads.push({
                url: isObject ? link.url : link,
                type: 'video',
                label: qualityLabel || (currentData.videos.length > 1 ? `MP4 #${i + 1}` : 'MP4'),
                icon: 'videocam',
                extension: 'mp4',
                index: i + 1
            });
        });
    }
    
    // Add images
    if (currentData.images && currentData.images.length > 0) {
        currentData.images.forEach((link, i) => {
            allDownloads.push({
                url: typeof link === 'object' ? link.url : link,
                type: 'image',
                label: currentData.images.length > 1 ? `JPG #${i + 1}` : 'JPG',
                icon: 'image',
                extension: 'jpg',
                index: i + 1
            });
        });
    }
    
    // Add audio
    if (currentData.mp3 && currentData.mp3.length > 0) {
        currentData.mp3.forEach((link, i) => {
            allDownloads.push({
                url: typeof link === 'object' ? link.url : link,
                type: 'audio',
                label: currentData.mp3.length > 1 ? `MP3 #${i + 1}` : 'MP3',
                icon: 'audiotrack',
                extension: 'mp3',
                index: i + 1
            });
        });
    }
    
    if (allDownloads.length === 0) {
        downloadLinks.innerHTML = `
            <div class="p-4 rounded-xl bg-surface-container-low text-on-surface-variant text-center text-sm">
                No downloads available for this content.
            </div>
        `;
        return;
    }
    
    // Use for...of loop instead of forEach to avoid closure issues
    for (let i = 0; i < allDownloads.length; i++) {
        const item = allDownloads[i];
        const url = item.url;
        const label = item.label;
        const icon = item.icon;
        const extension = item.extension;
        
        const downloadItem = document.createElement('button');
        downloadItem.className = 'w-full flex items-center justify-between p-3 sm:p-4 rounded-xl bg-surface-container-high border border-outline-variant/10 hover:bg-surface-bright hover:border-primary/30 transition-all group min-w-0 text-left';
        
        // Add index to filename for multiple items
        const indexSuffix = allDownloads.length > 1 ? `_${item.index}` : '';
        const fileName = (currentData && currentData.videoId) 
            ? `RifkyShre_${currentData.videoId}${indexSuffix}.${extension}` 
            : `RifkyShre_Media${indexSuffix}.${extension}`;
        
        // Click handler to download via fetch blob - using scoped variables
        downloadItem.onclick = async function() {
            const thisUrl = url; // Capture url in this function scope
            const thisLabel = label;
            const thisFileName = fileName;
            
            try {
                console.log(`[RifkyShre] Downloading: ${thisLabel}, URL:`, thisUrl.substring(0, 100) + '...');
                downloadItem.disabled = true;
                const btnText = downloadItem.querySelector('.download-text');
                const originalText = btnText ? btnText.textContent : 'Download';
                const iconContainer = downloadItem.querySelector('.rounded-full');
                const originalIcon = iconContainer ? iconContainer.innerHTML : '';
                
                // Show loading state
                if (btnText) btnText.textContent = 'Downloading...';
                if (iconContainer) {
                    iconContainer.innerHTML = `
                        <svg class="animate-spin h-5 w-5 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                    `;
                }
                
                // For epsiloncloud URLs, use iframe trick to bypass CORS
                const isEpsiloncloud = thisUrl.includes('epsiloncloud');
                
                if (isEpsiloncloud) {
                    // Use hidden iframe for epsiloncloud (no CORS restriction on iframe)
                    console.log('[RifkyShre] Using iframe download for epsiloncloud');
                    const iframe = document.createElement('iframe');
                    iframe.style.display = 'none';
                    iframe.src = thisUrl;
                    document.body.appendChild(iframe);
                    setTimeout(() => document.body.removeChild(iframe), 10000);
                } else {
                    // Try direct fetch first (works for TikTok/TikWM)
                    let blobUrl;
                    // Add cache-buster to prevent CORS proxy caching
                    const cacheBuster = `&_cb=${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
                    const urlWithCacheBuster = thisUrl + (thisUrl.includes('?') ? cacheBuster : '?' + cacheBuster);
                    try {
                        const response = await fetch(urlWithCacheBuster);
                        if (!response.ok) throw new Error('Direct fetch failed');
                        const blob = await response.blob();
                        blobUrl = URL.createObjectURL(blob);
                    } catch (directErr) {
                        // Fallback: use server proxy for CORS-restricted URLs (Instagram)
                        console.log('[RifkyShre] Direct fetch failed, using proxy. URL:', thisUrl.substring(0, 50) + '...');
                        const proxyUrl = `/api/download-proxy?url=${encodeURIComponent(urlWithCacheBuster)}&filename=${encodeURIComponent(thisFileName)}`;
                        console.log('[RifkyShre] Proxy URL:', proxyUrl.substring(0, 80) + '...');
                        blobUrl = proxyUrl; // Proxy returns direct download
                    }
                    
                    // Create temporary anchor to trigger download
                    const tempAnchor = document.createElement('a');
                    tempAnchor.href = blobUrl;
                    tempAnchor.download = thisFileName;
                    document.body.appendChild(tempAnchor);
                    tempAnchor.click();
                    document.body.removeChild(tempAnchor);
                    
                    // Cleanup if it's a blob URL
                    if (blobUrl.startsWith('blob:')) {
                        URL.revokeObjectURL(blobUrl);
                    }
                }
                
                // Restore original state
                if (btnText) btnText.textContent = originalText;
                if (iconContainer) iconContainer.innerHTML = originalIcon;
                downloadItem.disabled = false;
            } catch (err) {
                console.error('Download error:', err);
                // Restore original state on error
                const btnText = downloadItem.querySelector('.download-text');
                const iconContainer = downloadItem.querySelector('.rounded-full');
                if (btnText) btnText.textContent = 'Download Failed';
                if (iconContainer) iconContainer.innerHTML = '<span class="material-symbols-outlined text-lg sm:text-xl">error</span>';
                
                // Show specific error message for expired URLs
                const errorMsg = document.createElement('div');
                errorMsg.className = 'text-red-400 text-sm mt-2 animate-pulse';
                errorMsg.innerHTML = '⚠️ Link sudah expired! Copy ulang link dari Instagram dan paste lagi.';
                
                // Insert after download item
                downloadItem.parentNode.insertBefore(errorMsg, downloadItem.nextSibling);
                
                // Auto remove after 5 seconds
                setTimeout(() => {
                    errorMsg.remove();
                }, 5000);
                
                downloadItem.disabled = false;
            }
        };
        
        downloadItem.innerHTML = `
            <div class="flex items-center gap-2 sm:gap-3 overflow-hidden min-w-0 flex-1">
                <div class="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <span class="material-symbols-outlined text-primary text-lg sm:text-xl">${icon}</span>
                </div>
                <div class="overflow-hidden min-w-0 flex-1">
                    <p class="text-xs sm:text-sm font-bold text-on-surface truncate-text download-text">Download ${label}</p>
                    <p class="text-[10px] sm:text-xs text-on-surface-variant truncate-text">Click to download</p>
                </div>
            </div>
            <div class="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary group-hover:text-on-primary-fixed transition-all shrink-0 ml-2">
                <span class="material-symbols-outlined text-lg sm:text-xl">download</span>
            </div>
        `;
        
        downloadLinks.appendChild(downloadItem);
    }
}

// Hide Results and show hero again
function hideResults() {
    resultSection.classList.add('hidden');
    heroSection.classList.remove('hidden');
    
    // Update bottom nav to Home
    setActiveNavItem(bottomHome);
    
    // Clear input
    urlInput.value = '';
    urlInput.focus();
    
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Modal Elements
const libraryModal = document.getElementById('libraryModal');
const libraryOverlay = document.getElementById('libraryOverlay');
const closeLibraryBtn = document.getElementById('closeLibraryBtn');
const libraryContent = document.getElementById('libraryContent');
const sidebarLibrary = document.getElementById('sidebarLibrary');

const supportedModal = document.getElementById('supportedModal');
const supportedOverlay = document.getElementById('supportedOverlay');
const closeSupportedBtn = document.getElementById('closeSupportedBtn');
const sidebarSupported = document.getElementById('sidebarSupported');

const settingsModal = document.getElementById('settingsModal');
const settingsOverlay = document.getElementById('settingsOverlay');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const qualitySelect = document.getElementById('qualitySelect');

const profileModal = document.getElementById('profileModal');
const closeProfileBtn = document.getElementById('closeProfileBtn');

const sidebarDownloader = document.getElementById('sidebarDownloader');
const sidebarSettings = document.getElementById('sidebarSettings');
const sidebarProfile = document.getElementById('sidebarProfile');

// Bottom Navigation Elements
const bottomNav = document.getElementById('bottomNav');
const bottomHome = document.getElementById('bottomHome');
const bottomLibrary = document.getElementById('bottomLibrary');
const bottomBrowser = document.getElementById('bottomBrowser');
const bottomSettings = document.getElementById('bottomSettings');
const bottomProfile = document.getElementById('bottomProfile');
const navItems = document.querySelectorAll('.nav-item');

// Settings State
let isDarkMode = true;
let defaultQuality = 'high';
let downloadHistory = [];

// Load saved data from localStorage
function loadFromStorage() {
    try {
        const savedHistory = localStorage.getItem('obsidian_download_history');
        if (savedHistory) {
            downloadHistory = JSON.parse(savedHistory);
        }
        
        const savedTheme = localStorage.getItem('obsidian_theme');
        if (savedTheme) {
            isDarkMode = savedTheme === 'dark';
            // Set checkbox state
            const themeCheckbox = document.getElementById('themeToggle');
            if (themeCheckbox) {
                themeCheckbox.checked = isDarkMode;
            }
            applyTheme();
        } else {
            // Default to dark mode, check the checkbox
            const themeCheckbox = document.getElementById('themeToggle');
            if (themeCheckbox) {
                themeCheckbox.checked = true;
            }
        }
        
        const savedQuality = localStorage.getItem('obsidian_quality');
        if (savedQuality) {
            defaultQuality = savedQuality;
            qualitySelect.value = savedQuality;
        }
    } catch (e) {
        console.error('Error loading from localStorage:', e);
    }
}

// Save to localStorage
function saveToStorage() {
    try {
        localStorage.setItem('obsidian_download_history', JSON.stringify(downloadHistory));
        localStorage.setItem('obsidian_theme', isDarkMode ? 'dark' : 'light');
        localStorage.setItem('obsidian_quality', defaultQuality);
    } catch (e) {
        console.error('Error saving to localStorage:', e);
    }
}

// Apply theme
function applyTheme() {
    const html = document.documentElement;
    
    if (isDarkMode) {
        html.classList.add('dark');
        html.classList.remove('light');
    } else {
        html.classList.remove('dark');
        html.classList.add('light');
    }
}

// Toggle theme
function toggleTheme() {
    isDarkMode = !isDarkMode;
    applyTheme();
    // Save to localStorage
    localStorage.setItem('rifkyshre_theme', isDarkMode ? 'dark' : 'light');
}

// Add to download history
function addToHistory(data, url) {
    const platform = identifyPlatform(url);
    const historyItem = {
        id: Date.now(),
        title: data.title || `${getPlatformName(platform)} Content`,
        username: data.username || 'Unknown',
        platform: platform,
        thumb: data.thumb || '',
        type: data.type,
        url: url,
        timestamp: new Date().toISOString()
    };
    
    // Add to beginning of array, keep only last 50
    downloadHistory.unshift(historyItem);
    if (downloadHistory.length > 50) {
        downloadHistory = downloadHistory.slice(0, 50);
    }
    
    saveToStorage();
}

// Format date
function formatDate(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Render library content
function renderLibrary() {
    if (downloadHistory.length === 0) {
        libraryContent.innerHTML = '<p class="text-on-surface-variant text-center py-8">Your library is empty. Download videos to see them here.</p>';
        return;
    }
    
    libraryContent.innerHTML = downloadHistory.map(item => `
        <div class="flex items-center gap-4 p-4 rounded-xl bg-surface-container-low border border-outline-variant/10 mb-3">
            <div class="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-surface-container-high">
                ${item.thumb ? `<img src="${item.thumb}" class="w-full h-full object-cover" alt="">` : 
                    `<div class="w-full h-full flex items-center justify-center"><span class="material-symbols-outlined text-on-surface-variant">${getPlatformIcon(item.platform)}</span></div>`}
            </div>
            <div class="flex-1 min-w-0">
                <p class="font-bold text-sm truncate-text" title="${item.title}">${item.title}</p>
                <p class="text-xs text-on-surface-variant">${getPlatformName(item.platform)} • ${item.username}</p>
                <p class="text-xs text-primary mt-1">${formatDate(item.timestamp)}</p>
            </div>
        </div>
    `).join('');
}

// Modal functions
function showModal(modal) {
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function hideModal(modal) {
    modal.classList.add('hidden');
    document.body.style.overflow = '';
}

// Event listeners for modals
sidebarLibrary.addEventListener('click', () => {
    renderLibrary();
    showModal(libraryModal);
});

closeLibraryBtn.addEventListener('click', () => hideModal(libraryModal));
libraryOverlay.addEventListener('click', () => hideModal(libraryModal));

sidebarSupported.addEventListener('click', () => showModal(supportedModal));
closeSupportedBtn.addEventListener('click', () => hideModal(supportedModal));
supportedOverlay.addEventListener('click', () => hideModal(supportedModal));

sidebarSettings.addEventListener('click', () => showModal(settingsModal));
closeSettingsBtn.addEventListener('click', () => hideModal(settingsModal));
settingsOverlay.addEventListener('click', () => hideModal(settingsModal));

sidebarProfile.addEventListener('click', () => showModal(profileModal));
closeProfileBtn.addEventListener('click', () => hideModal(profileModal));

// Theme toggle - handle checkbox change event for sun/moon toggle
themeToggle.addEventListener('change', (e) => {
    isDarkMode = e.target.checked;
    applyTheme();
    saveToStorage();
});

// Custom Quality Dropdown functionality
const qualitySelectTrigger = document.getElementById('qualitySelectTrigger');
const qualityDropdownMenu = document.getElementById('qualityDropdownMenu');
const qualitySelectedText = document.getElementById('qualitySelectedText');

// Toggle dropdown
qualitySelectTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    qualityDropdownMenu.classList.toggle('hidden');
});

// Close dropdown when clicking outside
document.addEventListener('click', (e) => {
    if (!qualitySelectTrigger.contains(e.target) && !qualityDropdownMenu.contains(e.target)) {
        qualityDropdownMenu.classList.add('hidden');
    }
});

// Handle option selection
qualityDropdownMenu.addEventListener('click', (e) => {
    const option = e.target.closest('.quality-option');
    if (option) {
        const value = option.dataset.value;
        const text = option.textContent.trim();
        
        // Update hidden select
        qualitySelect.value = value;
        qualitySelectedText.textContent = text;
        defaultQuality = value;
        
        // Update visual selection
        qualityDropdownMenu.querySelectorAll('.quality-option').forEach(opt => {
            opt.classList.remove('selected');
        });
        option.classList.add('selected');
        
        // Close dropdown
        qualityDropdownMenu.classList.add('hidden');
        
        // Save to storage
        saveToStorage();
    }
});

// Original select change handler (for programmatic changes)
qualitySelect.addEventListener('change', (e) => {
    defaultQuality = e.target.value;
    const selectedOption = qualitySelect.options[qualitySelect.selectedIndex];
    if (selectedOption && qualitySelectedText) {
        qualitySelectedText.textContent = selectedOption.text;
    }
    // Re-render download links with new quality filter
    if (currentData) {
        updateDownloadLinks();
    }
    saveToStorage();
});


// Sidebar downloader button
sidebarDownloader.addEventListener('click', () => {
    hideResults();
});

// Bottom Navigation Functions
function setActiveNavItem(activeItem) {
    navItems.forEach(item => {
        item.classList.remove('active');
        if (item === activeItem) {
            item.classList.add('active');
        }
    });
}

// Bottom Home - Reset to Paste Link state
bottomHome.addEventListener('click', () => {
    setActiveNavItem(bottomHome);
    hideResults();
    urlInput.focus();
});

// Bottom Library - Show library modal
bottomLibrary.addEventListener('click', () => {
    setActiveNavItem(bottomLibrary);
    renderLibrary();
    showModal(libraryModal);
});

// Bottom Browser - Show supported platforms
bottomBrowser.addEventListener('click', () => {
    setActiveNavItem(bottomBrowser);
    showModal(supportedModal);
});

// Bottom Settings - Show settings modal
bottomSettings.addEventListener('click', () => {
    setActiveNavItem(bottomSettings);
    showModal(settingsModal);
});

// Bottom Profile - Show profile modal
bottomProfile.addEventListener('click', () => {
    setActiveNavItem(bottomProfile);
    showModal(profileModal);
});

// Update active nav item based on current view
function updateBottomNavState() {
    if (!resultSection.classList.contains('active')) {
        // We're on the home/hero view
        setActiveNavItem(bottomHome);
    }
}

// Update displayResults to add to history and update nav state
const originalDisplayResults = displayResults;
displayResults = function(data, url) {
    originalDisplayResults(data, url);
    addToHistory(data, url);
    // Remove active state from bottom nav when showing results
    navItems.forEach(item => item.classList.remove('active'));
};

// Close modals on Escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        hideModal(libraryModal);
        hideModal(supportedModal);
        hideModal(settingsModal);
        hideModal(profileModal);
    }
});

// Initialize
loadFromStorage();
setActiveNavItem(bottomHome);
urlInput.focus();
