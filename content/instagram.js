/**
 * Instagram Auto-Skipper Class
 * Handles auto-skipping for Instagram Reels and Stories
 */
class InstagramAutoSkipper extends VideoAutoSkipper {
  constructor() {
    super('instagram');
    
    // Instagram-specific selectors
    this.selectors = {
      video: 'video',
      reelsVideo: 'article video, [role="button"] video',
      nextButton: [
        '[aria-label="Next"]',
        'button[aria-label*="Next"]',
        '.coreSpriteRightPaginationArrow',
        'button[type="button"] svg[aria-label="Next"]'
      ],
      reelsContainer: [
        'section[role="main"]',
        '[role="main"]',
        'main',
        'section'
      ],
      progressBar: [
        '[role="progressbar"]',
        '.progress-bar',
        '.story-progress-bar'
      ]
    };
    
    this.isOnReelsPage = false;
    this.lastUrl = '';
    this.urlCheckInterval = null;
    this.reelScrollTimeout = null;
  }
  
  /**
   * Start observing for Instagram videos
   */
  startObserving() {
    this.log('Starting Instagram video observation');
    
    // Check current page type
    this.checkPageType();
    
    // Set up URL monitoring
    this.setupUrlMonitoring();
    
    // Set up DOM observer for dynamic content
    this.observer = new MutationObserver(this.throttle(() => {
      this.handleDOMChanges();
    }, 1000));
    
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'class', 'style']
    });
    
    // Initial video detection
    setTimeout(() => {
      this.detectAndAttachVideos();
    }, 1000);
  }
  
  /**
   * Set up URL monitoring for navigation changes
   */
  setupUrlMonitoring() {
    this.lastUrl = window.location.href;
    
    // Check URL changes
    this.urlCheckInterval = setInterval(() => {
      if (window.location.href !== this.lastUrl) {
        this.lastUrl = window.location.href;
        this.handleUrlChange();
      }
    }, 500);
    
    // Listen for navigation events
    window.addEventListener('popstate', () => this.handleUrlChange());
  }
  
  /**
   * Handle URL changes
   */
  handleUrlChange() {
    this.log('Instagram URL changed to: ' + window.location.href);
    
    // Clean up previous listeners
    this.videoEndListeners.forEach(video => {
      this.detachVideoListeners(video);
    });
    this.videoEndListeners.clear();
    
    // Check new page type and re-detect videos
    setTimeout(() => {
      this.checkPageType();
      this.detectAndAttachVideos();
    }, 1500);
  }
  
  /**
   * Check what type of Instagram page we're on
   */
  checkPageType() {
    const url = window.location.href;
    const pathname = window.location.pathname;
    
    this.isOnReelsPage = pathname.includes('/reels/') || 
                        pathname.includes('/reel/') ||
                        url.includes('/reels/') ||
                        document.querySelector('[data-testid="reels-tray"]') !== null;
    
    this.log('Instagram page type - Reels: ' + this.isOnReelsPage);
  }
  
  /**
   * Handle DOM changes
   */
  handleDOMChanges() {
    // Debounce rapid changes
    if (this.reelScrollTimeout) {
      clearTimeout(this.reelScrollTimeout);
    }
    
    this.reelScrollTimeout = setTimeout(() => {
      this.detectAndAttachVideos();
    }, 500);
  }
  
  /**
   * Detect and attach listeners to videos
   */
  detectAndAttachVideos() {
    let videos;
    
    if (this.isOnReelsPage) {
      // Look for Reels videos specifically
      videos = document.querySelectorAll(this.selectors.reelsVideo);
      if (videos.length === 0) {
        videos = document.querySelectorAll(this.selectors.video);
      }
    } else {
      // Regular Instagram videos (posts, stories, etc.)
      videos = document.querySelectorAll(this.selectors.video);
    }
    
    if (videos.length === 0) {
      return;
    }
    
    // Find the active video
    const targetVideo = this.findActiveVideo(videos);
    
    if (targetVideo && targetVideo !== this.currentVideo) {
      // Clean up previous video
      if (this.currentVideo) {
        this.detachVideoListeners(this.currentVideo);
      }
      
      this.currentVideo = targetVideo;
      this.attachVideoListeners(targetVideo);
      
      this.log('Attached to new Instagram video', {
        duration: targetVideo.duration,
        currentTime: targetVideo.currentTime,
        paused: targetVideo.paused,
        visible: this.isElementVisible(targetVideo)
      });
    }
  }
  
  /**
   * Find the currently active/visible video
   * @param {NodeList} videos - List of video elements
   * @returns {HTMLVideoElement|null} - Active video or null
   */
  findActiveVideo(videos) {
    if (videos.length === 0) return null;
    
    // For reels, find the most visible video
    if (this.isOnReelsPage) {
      return this.findMostVisibleVideo(videos) || this.findPlayingVideo(videos);
    }
    
    // For other pages, prioritize playing videos
    return this.findPlayingVideo(videos) || this.findMostVisibleVideo(videos);
  }
  
  /**
   * Find currently playing video
   * @param {NodeList} videos - List of video elements
   * @returns {HTMLVideoElement|null} - Playing video or null
   */
  findPlayingVideo(videos) {
    for (const video of videos) {
      if (!video.paused && video.currentTime > 0 && !video.ended) {
        // Make sure it's reasonably sized (not a tiny preview)
        if (video.offsetWidth > 100 && video.offsetHeight > 100) {
          return video;
        }
      }
    }
    return null;
  }
  
  /**
   * Handle video progress for Instagram-specific logic
   * @param {HTMLVideoElement} video - Video element
   */
  checkVideoProgress(video) {
    super.checkVideoProgress(video);
    
    // Instagram Reels specific handling
    if (this.isOnReelsPage && video.duration && video.currentTime) {
      const progress = video.currentTime / video.duration;
      
      // Reels often auto-loop, catch them before restart
      if (progress >= 0.92 && !video._instagramNearEnd) {
        video._instagramNearEnd = true;
        this.log(`Instagram Reel at ${Math.round(progress * 100)}%, preparing to skip`);
        
        // Delay to allow natural completion
        setTimeout(() => {
          if (video._instagramNearEnd && !video.ended) {
            this.onVideoEnd(video);
          }
        }, 800);
      }
      
      // Reset flag when video loops/restarts
      if (progress < 0.08) {
        video._instagramNearEnd = false;
      }
    }
  }
  
  /**
   * Skip to next video/reel
   */
  skipToNext() {
    this.log('Attempting to skip to next content on Instagram');
    
    if (this.isOnReelsPage) {
      this.skipReelsNext();
    } else {
      this.skipRegularNext();
    }
  }
  
  /**
   * Skip to next reel
   */
  skipReelsNext() {
    this.log('Skipping to next reel');
    
    // Method 1: Try clicking next button
    for (const selector of this.selectors.nextButton) {
      const button = document.querySelector(selector);
      if (button && this.isElementVisible(button)) {
        if (this.simulateClick(button)) {
          this.log('Clicked reels next button: ' + selector);
          return;
        }
      }
    }
    
    // Method 2: Scroll to next reel
    this.scrollToNextReel();
    
    // Method 3: Try keyboard navigation (if supported)
    setTimeout(() => {
      this.simulateKeypress('ArrowDown');
    }, 500);
  }
  
  /**
   * Skip regular content (stories, posts)
   */
  skipRegularNext() {
    this.log('Skipping regular Instagram content');
    
    // Try next button
    for (const selector of this.selectors.nextButton) {
      const button = document.querySelector(selector);
      if (button && !button.disabled) {
        if (this.simulateClick(button)) {
          this.log('Clicked next button: ' + selector);
          return;
        }
      }
    }
    
    // Try arrow key
    this.simulateKeypress('ArrowRight');
  }
  
  /**
   * Scroll to next reel
   */
  scrollToNextReel() {
    // Try different scrolling methods for reels
    
    // Method 1: Find reels container and scroll
    for (const selector of this.selectors.reelsContainer) {
      const container = document.querySelector(selector);
      if (container) {
        const viewportHeight = window.innerHeight;
        
        container.scrollBy({
          top: viewportHeight * 0.8,
          behavior: 'smooth'
        });
        
        this.log('Scrolled reels container');
        return;
      }
    }
    
    // Method 2: Scroll the window
    const currentScroll = window.scrollY;
    const viewportHeight = window.innerHeight;
    const scrollAmount = viewportHeight * 0.85;
    
    window.scrollTo({
      top: currentScroll + scrollAmount,
      behavior: 'smooth'
    });
    
    this.log('Scrolled window to next reel');
    
    // Method 3: Try scrolling into view of next video
    setTimeout(() => {
      this.scrollToNextVideoElement();
    }, 1000);
  }
  
  /**
   * Find and scroll to next video element
   */
  scrollToNextVideoElement() {
    const videos = document.querySelectorAll(this.selectors.video);
    let foundCurrent = false;
    
    for (const video of videos) {
      if (foundCurrent && video.offsetHeight > 200) {
        video.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        });
        this.log('Scrolled to next video element');
        return;
      }
      
      if (video === this.currentVideo) {
        foundCurrent = true;
      }
    }
  }
  
  /**
   * Handle touch/swipe gestures for mobile
   * @param {string} direction - Swipe direction ('up', 'down', 'left', 'right')
   */
  simulateSwipe(direction) {
    const target = this.currentVideo || document.body;
    const rect = target.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    
    let startX = centerX, startY = centerY;
    let endX = centerX, endY = centerY;
    
    const swipeDistance = 100;
    
    switch (direction) {
      case 'up':
        endY = startY - swipeDistance;
        break;
      case 'down':
        endY = startY + swipeDistance;
        break;
      case 'left':
        endX = startX - swipeDistance;
        break;
      case 'right':
        endX = startX + swipeDistance;
        break;
    }
    
    // Create touch events
    const touchStart = new TouchEvent('touchstart', {
      bubbles: true,
      cancelable: true,
      touches: [{
        clientX: startX,
        clientY: startY,
        target: target
      }]
    });
    
    const touchEnd = new TouchEvent('touchend', {
      bubbles: true,
      cancelable: true,
      changedTouches: [{
        clientX: endX,
        clientY: endY,
        target: target
      }]
    });
    
    target.dispatchEvent(touchStart);
    setTimeout(() => {
      target.dispatchEvent(touchEnd);
    }, 100);
    
    this.log(`Simulated ${direction} swipe`);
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
    
    if (this.reelScrollTimeout) {
      clearTimeout(this.reelScrollTimeout);
      this.reelScrollTimeout = null;
    }
  }
  
  /**
   * Clean up Instagram-specific resources
   */
  destroy() {
    this.stopObserving();
    window.removeEventListener('popstate', this.handleUrlChange);
  }
}

// Initialize Instagram Auto-Skipper
let instagramSkipper = null;

function initInstagramSkipper() {
  // Only initialize on Instagram domains
  if (!window.location.hostname.includes('instagram.com')) {
    return;
  }
  
  if (instagramSkipper) {
    instagramSkipper.destroy();
  }
  
  instagramSkipper = new InstagramAutoSkipper();
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initInstagramSkipper);
} else {
  // Small delay for Instagram's dynamic loading
  setTimeout(initInstagramSkipper, 2000);
}

// Handle page visibility changes
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && instagramSkipper) {
    setTimeout(() => {
      instagramSkipper.detectAndAttachVideos();
    }, 1000);
  }
});

// Re-initialize on focus (Instagram updates content dynamically)
window.addEventListener('focus', () => {
  if (instagramSkipper) {
    setTimeout(() => {
      instagramSkipper.detectAndAttachVideos();
    }, 1000);
  }
});

// Export for debugging
window.instagramSkipper = instagramSkipper;