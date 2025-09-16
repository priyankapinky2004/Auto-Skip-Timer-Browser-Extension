/**
 * YouTube Auto-Skipper Class
 * Handles auto-skipping for YouTube Shorts and regular videos
 */
class YouTubeAutoSkipper extends VideoAutoSkipper {
  constructor() {
    super('youtube');
    
    // YouTube-specific selectors
    this.selectors = {
      video: 'video',
      shortsVideo: '#shorts-player video, ytd-shorts video, .ytd-shorts video',
      nextButton: [
        '[aria-label="Next"]',
        '.ytp-next-button',
        '[title="Next (Shift+N)"]',
        '.navigation-button.next',
        'button[aria-label*="Next"]'
      ],
      shortsNextButton: [
        '[aria-label="Go to next video"]',
        'button[aria-label*="next"]',
        '.navigation-button',
        '#navigation-button-down'
      ]
    };
    
    this.isOnShortsPage = false;
    this.lastUrl = '';
    this.urlCheckInterval = null;
  }
  
  /**
   * Start observing for YouTube videos
   */
  startObserving() {
    this.log('Starting YouTube video observation');
    
    // Check current page type
    this.checkPageType();
    
    // Set up URL monitoring for navigation changes
    this.setupUrlMonitoring();
    
    // Set up DOM observer
    this.observer = new MutationObserver(this.throttle(() => {
      this.handleDOMChanges();
    }, 1000));
    
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'class']
    });
    
    // Initial video detection
    this.detectAndAttachVideos();
  }
  
  /**
   * Set up URL monitoring for SPA navigation
   */
  setupUrlMonitoring() {
    this.lastUrl = window.location.href;
    
    // Check URL changes periodically
    this.urlCheckInterval = setInterval(() => {
      if (window.location.href !== this.lastUrl) {
        this.lastUrl = window.location.href;
        this.handleUrlChange();
      }
    }, 500);
    
    // Also listen for navigation events
    window.addEventListener('popstate', () => this.handleUrlChange());
  }
  
  /**
   * Handle URL changes (navigation)
   */
  handleUrlChange() {
    this.log('URL changed to: ' + window.location.href);
    
    // Clean up previous video listeners
    this.videoEndListeners.forEach(video => {
      this.detachVideoListeners(video);
    });
    this.videoEndListeners.clear();
    
    // Check new page type
    setTimeout(() => {
      this.checkPageType();
      this.detectAndAttachVideos();
    }, 1000);
  }
  
  /**
   * Check what type of YouTube page we're on
   */
  checkPageType() {
    const url = window.location.href;
    this.isOnShortsPage = url.includes('/shorts/');
    this.log('Page type detected - Shorts: ' + this.isOnShortsPage);
  }
  
  /**
   * Handle DOM changes
   */
  handleDOMChanges() {
    this.detectAndAttachVideos();
  }
  
  /**
   * Detect and attach listeners to videos
   */
  detectAndAttachVideos() {
    let videos;
    
    if (this.isOnShortsPage) {
      // Look for Shorts videos specifically
      videos = document.querySelectorAll(this.selectors.shortsVideo);
      if (videos.length === 0) {
        // Fallback to general video selector
        videos = document.querySelectorAll(this.selectors.video);
      }
    } else {
      // Regular YouTube videos
      videos = document.querySelectorAll(this.selectors.video);
    }
    
    if (videos.length === 0) {
      return;
    }
    
    // Find the most relevant video
    const targetVideo = this.findActiveVideo(videos);
    
    if (targetVideo && targetVideo !== this.currentVideo) {
      // Clean up previous video
      if (this.currentVideo) {
        this.detachVideoListeners(this.currentVideo);
      }
      
      this.currentVideo = targetVideo;
      this.attachVideoListeners(targetVideo);
      
      this.log('Attached to new video', {
        duration: targetVideo.duration,
        currentTime: targetVideo.currentTime,
        paused: targetVideo.paused
      });
    }
  }
  
  /**
   * Find the currently active video
   * @param {NodeList} videos - List of video elements
   * @returns {HTMLVideoElement|null} - Active video or null
   */
  findActiveVideo(videos) {
    // For Shorts, find the most visible video
    if (this.isOnShortsPage) {
      return this.findMostVisibleVideo(videos);
    }
    
    // For regular videos, find the main player video
    for (const video of videos) {
      // Skip tiny videos (likely thumbnails)
      if (video.offsetWidth < 200 || video.offsetHeight < 150) {
        continue;
      }
      
      // Skip videos that are paused and at the beginning
      if (video.paused && video.currentTime < 1) {
        continue;
      }
      
      // Look for main player indicators
      if (video.closest('#movie_player') || 
          video.closest('.html5-video-player') ||
          video.closest('#player-container')) {
        return video;
      }
    }
    
    // Fallback to first non-tiny video
    for (const video of videos) {
      if (video.offsetWidth >= 200 && video.offsetHeight >= 150) {
        return video;
      }
    }
    
    return videos[0] || null;
  }
  
  /**
   * Skip to next video
   */
  skipToNext() {
    this.log('Attempting to skip to next video on YouTube');
    
    const success = this.isOnShortsPage ? 
      this.skipShortsNext() : 
      this.skipRegularNext();
    
    if (!success) {
      this.log('All skip methods failed, trying keyboard shortcut');
      this.simulateKeypress('N', { shiftKey: true });
    }
  }
  
  /**
   * Skip to next Shorts video
   * @returns {boolean} - True if successful
   */
  skipShortsNext() {
    // Method 1: Click next button
    for (const selector of this.selectors.shortsNextButton) {
      const button = document.querySelector(selector);
      if (button && !button.disabled && this.isElementVisible(button)) {
        if (this.simulateClick(button)) {
          this.log('Clicked Shorts next button: ' + selector);
          return true;
        }
      }
    }
    
    // Method 2: Scroll down (common Shorts navigation)
    this.scrollToNextShort();
    return true;
  }
  
  /**
   * Skip to next regular video
   * @returns {boolean} - True if successful
   */
  skipRegularNext() {
    // Try clicking next button
    for (const selector of this.selectors.nextButton) {
      const button = document.querySelector(selector);
      if (button && !button.disabled) {
        if (this.simulateClick(button)) {
          this.log('Clicked next button: ' + selector);
          return true;
        }
      }
    }
    
    return false;
  }
  
  /**
   * Scroll to next Shorts video
   */
  scrollToNextShort() {
    const currentScroll = window.scrollY;
    const viewportHeight = window.innerHeight;
    const scrollAmount = viewportHeight * 0.9; // 90% of viewport
    
    // Smooth scroll down
    window.scrollTo({
      top: currentScroll + scrollAmount,
      behavior: 'smooth'
    });
    
    this.log('Scrolled to next Short');
    
    // Alternative method: try scrolling the shorts container
    const shortsContainer = document.querySelector('#shorts-container, .ytd-shorts, [role="main"]');
    if (shortsContainer) {
      shortsContainer.scrollBy({
        top: scrollAmount,
        behavior: 'smooth'
      });
    }
  }
  
  /**
   * Handle video progress for YouTube-specific logic
   * @param {HTMLVideoElement} video - Video element
   */
  checkVideoProgress(video) {
    super.checkVideoProgress(video);
    
    // YouTube Shorts specific handling
    if (this.isOnShortsPage && video.duration && video.currentTime) {
      const progress = video.currentTime / video.duration;
      
      // Shorts often loop, so we want to catch them before they restart
      if (progress >= 0.95 && !video._youtubeNearEnd) {
        video._youtubeNearEnd = true;
        this.log(`YouTube Short at ${Math.round(progress * 100)}%, preparing to skip`);
        
        // Set a flag to skip after a short delay
        setTimeout(() => {
          if (video._youtubeNearEnd) {
            this.onVideoEnd(video);
          }
        }, 500);
      }
      
      // Reset flag when video restarts (loops)
      if (progress < 0.1) {
        video._youtubeNearEnd = false;
      }
    }
  }
  
  /**
   * Stop observing (cleanup)
   */
  stopObserving() {
    super.stopObserving();
    
    if (this.urlCheckInterval) {
      clearInterval(this.urlCheckInterval);
      this.urlCheckInterval = null;
    }
  }
  
  /**
   * Clean up YouTube-specific resources
   */
  destroy() {
    this.stopObserving();
    window.removeEventListener('popstate', this.handleUrlChange);
  }
}

// Initialize YouTube Auto-Skipper when script loads
let youtubeSkipper = null;

// Wait for page to be ready
function initYouTubeSkipper() {
  if (youtubeSkipper) {
    youtubeSkipper.destroy();
  }
  youtubeSkipper = new YouTubeAutoSkipper();
}

// Initialize immediately if DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initYouTubeSkipper);
} else {
  initYouTubeSkipper();
}

// Handle page visibility changes
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && youtubeSkipper) {
    // Re-detect videos when page becomes visible
    setTimeout(() => {
      youtubeSkipper.detectAndAttachVideos();
    }, 1000);
  }
});

// Export for debugging
window.youtubeSkipper = youtubeSkipper;