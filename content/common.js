/**
 * Base class for video auto-skipping functionality
 * This handles common logic shared across platforms
 */
class VideoAutoSkipper {
  constructor(platform) {
    this.platform = platform;
    this.isEnabled = false;
    this.currentVideo = null;
    this.observer = null;
    this.skipDelay = 2000; // 2 seconds default delay
    this.lastSkipTime = 0;
    this.skipCooldown = 5000; // 5 seconds between skips to prevent rapid firing
    this.videoEndListeners = new Set();
    this.settings = {};
    
    this.init();
  }
  
  /**
   * Initialize the auto-skipper
   */
  async init() {
    try {
      await this.loadSettings();
      
      if (this.isEnabled) {
        this.startObserving();
      }
      
      // Listen for settings changes
      this.setupStorageListener();
      
      this.log('Initialized for platform: ' + this.platform);
    } catch (error) {
      this.logError('Failed to initialize:', error);
    }
  }
  
  /**
   * Load settings from storage
   */
  async loadSettings() {
    this.settings = await ExtensionStorage.getSettings();
    this.isEnabled = this.settings.autoSkipEnabled && this.settings.platforms[this.platform];
    this.skipDelay = (this.settings.skipDelay || 2) * 1000; // Convert to milliseconds
  }
  
  /**
   * Set up listener for storage changes
   */
  setupStorageListener() {
    if (chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, namespace) => {
        if (namespace === 'sync') {
          this.handleSettingsChange(changes);
        }
      });
    }
  }
  
  /**
   * Handle settings changes
   * @param {Object} changes - Changed storage items
   */
  async handleSettingsChange(changes) {
    let settingsChanged = false;
    
    // Check if relevant settings changed
    if (changes.autoSkipEnabled || changes.platforms || changes.skipDelay) {
      settingsChanged = true;
    }
    
    if (settingsChanged) {
      await this.loadSettings();
      
      if (this.isEnabled && !this.observer) {
        this.startObserving();
      } else if (!this.isEnabled && this.observer) {
        this.stopObserving();
      }
      
      this.log('Settings updated - Enabled: ' + this.isEnabled);
    }
  }
  
  /**
   * Start observing for videos - must be implemented by platform-specific classes
   */
  startObserving() {
    throw new Error('startObserving must be implemented by platform-specific class');
  }
  
  /**
   * Stop observing for videos
   */
  stopObserving() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    
    // Clean up event listeners
    this.videoEndListeners.clear();
    this.currentVideo = null;
    
    this.log('Stopped observing');
  }
  
  /**
   * Handle when a video ends
   * @param {HTMLVideoElement} video - The video that ended
   */
  onVideoEnd(video = null) {
    if (!this.isEnabled) return;
    
    const now = Date.now();
    if (now - this.lastSkipTime < this.skipCooldown) {
      this.log('Skip on cooldown, ignoring');
      return;
    }
    
    this.log(`Video ended, will skip in ${this.skipDelay / 1000} seconds`);
    
    setTimeout(() => {
      if (this.isEnabled) {
        this.skipToNext();
        this.lastSkipTime = Date.now();
      }
    }, this.skipDelay);
  }
  
  /**
   * Skip to next video - must be implemented by platform-specific classes
   */
  skipToNext() {
    throw new Error('skipToNext must be implemented by platform-specific class');
  }
  
  /**
   * Add event listeners to a video element
   * @param {HTMLVideoElement} video - Video element to attach listeners to
   */
  attachVideoListeners(video) {
    if (!video || this.videoEndListeners.has(video)) {
      return;
    }
    
    // Listen for video end
    const endHandler = () => this.onVideoEnd(video);
    video.addEventListener('ended', endHandler);
    
    // Listen for time updates to catch near-end situations
    const timeUpdateHandler = () => this.checkVideoProgress(video);
    video.addEventListener('timeupdate', timeUpdateHandler);
    
    // Store handlers for cleanup
    video._skipperHandlers = { endHandler, timeUpdateHandler };
    this.videoEndListeners.add(video);
    
    this.log('Attached listeners to video');
  }
  
  /**
   * Remove event listeners from a video element
   * @param {HTMLVideoElement} video - Video element to detach listeners from
   */
  detachVideoListeners(video) {
    if (!video || !this.videoEndListeners.has(video)) {
      return;
    }
    
    if (video._skipperHandlers) {
      video.removeEventListener('ended', video._skipperHandlers.endHandler);
      video.removeEventListener('timeupdate', video._skipperHandlers.timeUpdateHandler);
      delete video._skipperHandlers;
    }
    
    this.videoEndListeners.delete(video);
    this.log('Detached listeners from video');
  }
  
  /**
   * Check video progress and handle near-completion
   * @param {HTMLVideoElement} video - Video element
   */
  checkVideoProgress(video) {
    if (!video.duration || !video.currentTime) return;
    
    const progress = video.currentTime / video.duration;
    
    // Consider video "ended" at 98% for better UX
    if (progress >= 0.98 && !video._skipperNearEnd) {
      video._skipperNearEnd = true;
      this.log(`Video at ${Math.round(progress * 100)}%, triggering skip`);
      
      // Small delay to allow natural end event
      setTimeout(() => {
        if (!video.ended) {
          this.onVideoEnd(video);
        }
      }, 200);
    }
    
    // Reset flag when video restarts/changes
    if (progress < 0.05) {
      video._skipperNearEnd = false;
    }
  }
  
  /**
   * Check if an element is currently visible in viewport
   * @param {HTMLElement} element - Element to check
   * @returns {boolean} - True if visible
   */
  isElementVisible(element) {
    if (!element) return false;
    
    const rect = element.getBoundingClientRect();
    const viewHeight = Math.max(document.documentElement.clientHeight, window.innerHeight);
    const viewWidth = Math.max(document.documentElement.clientWidth, window.innerWidth);
    
    return (
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= viewHeight &&
      rect.right <= viewWidth &&
      rect.width > 0 &&
      rect.height > 0
    );
  }
  
  /**
   * Find the most visible video element
   * @param {NodeList} videos - List of video elements
   * @returns {HTMLVideoElement|null} - Most visible video or null
   */
  findMostVisibleVideo(videos) {
    let bestVideo = null;
    let bestVisibility = 0;
    
    Array.from(videos).forEach(video => {
      const rect = video.getBoundingClientRect();
      const viewHeight = window.innerHeight;
      const viewWidth = window.innerWidth;
      
      // Calculate visibility percentage
      const visibleHeight = Math.min(rect.bottom, viewHeight) - Math.max(rect.top, 0);
      const visibleWidth = Math.min(rect.right, viewWidth) - Math.max(rect.left, 0);
      const visibleArea = Math.max(0, visibleHeight) * Math.max(0, visibleWidth);
      const totalArea = rect.width * rect.height;
      const visibility = totalArea > 0 ? visibleArea / totalArea : 0;
      
      if (visibility > bestVisibility && visibility > 0.5) { // At least 50% visible
        bestVisibility = visibility;
        bestVideo = video;
      }
    });
    
    return bestVideo;
  }
  
  /**
   * Simulate a click event on an element
   * @param {HTMLElement} element - Element to click
   * @returns {boolean} - True if successful
   */
  simulateClick(element) {
    if (!element) return false;
    
    try {
      // Create and dispatch mouse events
      const mouseEvents = ['mousedown', 'mouseup', 'click'];
      
      mouseEvents.forEach(eventType => {
        const event = new MouseEvent(eventType, {
          bubbles: true,
          cancelable: true,
          view: window
        });
        element.dispatchEvent(event);
      });
      
      return true;
    } catch (error) {
      this.logError('Failed to simulate click:', error);
      return false;
    }
  }
  
  /**
   * Simulate keyboard event
   * @param {string} key - Key to simulate
   * @param {Object} options - Event options
   * @returns {boolean} - True if successful
   */
  simulateKeypress(key, options = {}) {
    try {
      const event = new KeyboardEvent('keydown', {
        key: key,
        code: key,
        bubbles: true,
        cancelable: true,
        ...options
      });
      
      document.dispatchEvent(event);
      return true;
    } catch (error) {
      this.logError('Failed to simulate keypress:', error);
      return false;
    }
  }
  
  /**
   * Wait for an element to appear in DOM
   * @param {string} selector - CSS selector
   * @param {number} timeout - Timeout in milliseconds
   * @returns {Promise<HTMLElement|null>} - Found element or null
   */
  waitForElement(selector, timeout = 5000) {
    return new Promise((resolve) => {
      const element = document.querySelector(selector);
      if (element) {
        resolve(element);
        return;
      }
      
      const observer = new MutationObserver(() => {
        const element = document.querySelector(selector);
        if (element) {
          observer.disconnect();
          resolve(element);
        }
      });
      
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
      
      // Timeout fallback
      setTimeout(() => {
        observer.disconnect();
        resolve(null);
      }, timeout);
    });
  }
  
  /**
   * Throttle function execution
   * @param {Function} func - Function to throttle
   * @param {number} wait - Wait time in milliseconds
   * @returns {Function} - Throttled function
   */
  throttle(func, wait) {
    let timeout = null;
    let previous = 0;
    
    return function executedFunction(...args) {
      const now = Date.now();
      
      if (!previous) previous = now;
      
      const remaining = wait - (now - previous);
      
      if (remaining <= 0 || remaining > wait) {
        if (timeout) {
          clearTimeout(timeout);
          timeout = null;
        }
        previous = now;
        func.apply(this, args);
      } else if (!timeout) {
        timeout = setTimeout(() => {
          previous = Date.now();
          timeout = null;
          func.apply(this, args);
        }, remaining);
      }
    };
  }
  
  /**
   * Log debug message
   * @param {string} message - Message to log
   * @param {*} data - Optional data to log
   */
  log(message, data = null) {
    if (this.settings.debug) {
      const prefix = `[Auto-Skip ${this.platform}]`;
      if (data !== null) {
        console.log(prefix, message, data);
      } else {
        console.log(prefix, message);
      }
    }
  }
  
  /**
   * Log error message
   * @param {string} message - Error message
   * @param {Error} error - Error object
   */
  logError(message, error = null) {
    const prefix = `[Auto-Skip ${this.platform} ERROR]`;
    if (error) {
      console.error(prefix, message, error);
    } else {
      console.error(prefix, message);
    }
  }
  
  /**
   * Clean up resources
   */
  destroy() {
    this.stopObserving();
    this.log('Destroyed auto-skipper');
  }
}