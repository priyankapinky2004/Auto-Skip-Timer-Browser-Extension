/**
 * Background Service Worker
 * Handles extension lifecycle, alarms, and cross-tab communication
 */
class BackgroundService {
  constructor() {
    this.timers = new Map();
    this.init();
  }
  
  /**
   * Initialize background service
   */
  init() {
    console.log('Background service worker starting...');
    
    // Handle alarms for tab timers
    chrome.alarms.onAlarm.addListener((alarm) => {
      this.handleAlarm(alarm);
    });
    
    // Handle extension installation/update
    chrome.runtime.onInstalled.addListener((details) => {
      this.handleInstallation(details);
    });
    
    // Handle tab events
    this.setupTabEventListeners();
    
    // Handle messages from content scripts and popup
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Will respond asynchronously
    });
    
    // Initialize on startup
    this.initializeOnStartup();
    
    console.log('Background service worker initialized');
  }
  
  /**
   * Handle extension installation or update
   * @param {Object} details - Installation details
   */
  async handleInstallation(details) {
    console.log('Extension installed/updated:', details);
    
    if (details.reason === 'install') {
      await this.setDefaultSettings();
      console.log('Default settings applied for new installation');
    } else if (details.reason === 'update') {
      await this.migrateSettings(details.previousVersion);
      console.log('Settings migrated for update');
    }
  }
  
  /**
   * Set default settings on first install
   */
  async setDefaultSettings() {
    const defaultSettings = {
      autoSkipEnabled: true,
      timerEnabled: false,
      timerDuration: 30,
      skipDelay: 2,
      platforms: {
        youtube: true,
        instagram: true
      },
      debug: false
    };
    
    try {
      // Only set defaults if not already configured
      const existingSettings = await chrome.storage.sync.get(Object.keys(defaultSettings));
      
      for (const [key, value] of Object.entries(defaultSettings)) {
        if (existingSettings[key] === undefined) {
          await chrome.storage.sync.set({ [key]: value });
        }
      }
    } catch (error) {
      console.error('Failed to set default settings:', error);
    }
  }
  
  /**
   * Migrate settings for version updates
   * @param {string} previousVersion - Previous version number
   */
  async migrateSettings(previousVersion) {
    console.log('Migrating settings from version:', previousVersion);
    
    try {
      // Add any version-specific migration logic here
      // For example, if we add new settings in future versions
      
      const currentSettings = await chrome.storage.sync.get();
      
      // Ensure all new settings have defaults
      const updates = {};
      
      if (currentSettings.skipDelay === undefined) {
        updates.skipDelay = 2;
      }
      
      if (currentSettings.debug === undefined) {
        updates.debug = false;
      }
      
      if (Object.keys(updates).length > 0) {
        await chrome.storage.sync.set(updates);
        console.log('Settings migration completed:', updates);
      }
      
    } catch (error) {
      console.error('Failed to migrate settings:', error);
    }
  }
  
  /**
   * Initialize on service worker startup
   */
  async initializeOnStartup() {
    try {
      // Restore active timers
      await this.restoreActiveTimers();
      
      // Clean up orphaned data
      await this.cleanupOrphanedData();
      
    } catch (error) {
      console.error('Failed to initialize on startup:', error);
    }
  }
  
  /**
   * Set up tab event listeners
   */
  setupTabEventListeners() {
    // Handle tab closure - cleanup timers
    chrome.tabs.onRemoved.addListener((tabId, removeInfo) => {
      this.cleanupTabTimer(tabId);
    });
    
    // Handle tab updates - check for navigation changes
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (changeInfo.status === 'complete') {
        this.handleTabUpdate(tabId, tab);
      }
    });
    
    // Handle window closure - cleanup multiple timers
    chrome.windows.onRemoved.addListener((windowId) => {
      this.cleanupWindowTimers(windowId);
    });
  }
  
  /**
   * Handle tab updates
   * @param {number} tabId - Tab ID
   * @param {Object} tab - Tab object
   */
  async handleTabUpdate(tabId, tab) {
    // Check if timer exists for this tab
    const timerInfo = await this.getTimerInfo(tabId);
    if (timerInfo) {
      // Update timer info with new URL if needed
      if (tab.url !== timerInfo.url) {
        timerInfo.url = tab.url;
        timerInfo.title = tab.title;
        await this.setTimerInfo(tabId, timerInfo);
        console.log(`Updated timer info for tab ${tabId}`);
      }
    }
  }
  
  /**
   * Handle alarm events
   * @param {Object} alarm - Chrome alarm object
   */
  async handleAlarm(alarm) {
    console.log('Alarm triggered:', alarm.name);
    
    if (alarm.name.startsWith('tabTimer_')) {
      const tabId = parseInt(alarm.name.split('_')[1]);
      await this.closeTimedTab(tabId);
    }
  }
  
  /**
   * Close tab when timer expires
   * @param {number} tabId - Tab ID to close
   */
  async closeTimedTab(tabId) {
    try {
      // Verify timer is still active
      const timerInfo = await this.getTimerInfo(tabId);
      if (!timerInfo) {
        console.log(`No timer info found for tab ${tabId}, skipping closure`);
        return;
      }
      
      // Check if tab still exists
      const tab = await this.getTab(tabId);
      if (!tab) {
        console.log(`Tab ${tabId} no longer exists`);
        await this.cleanupTabTimer(tabId);
        return;
      }
      
      // Close the tab
      await chrome.tabs.remove(tabId);
      console.log(`Closed tab ${tabId} after timer expiration`);
      
      // Clean up timer data
      await this.cleanupTabTimer(tabId);
      
      // Show notification (optional)
      await this.showTimerNotification(timerInfo);
      
    } catch (error) {
      console.error(`Error closing timed tab ${tabId}:`, error);
      // Clean up anyway to prevent orphaned data
      await this.cleanupTabTimer(tabId);
    }
  }
  
  /**
   * Show notification when timer expires
   * @param {Object} timerInfo - Timer information
   */
  async showTimerNotification(timerInfo) {
    try {
      // Check if notifications are supported and permitted
      if (!chrome.notifications) return;
      
      const duration = Math.round(timerInfo.duration / 60000); // Convert to minutes
      
      await chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'Auto Skip & Timer',
        message: `Tab closed after ${duration} minute${duration > 1 ? 's' : ''}\n${timerInfo.title || 'Untitled'}`,
        priority: 1
      });
      
    } catch (error) {
      // Notifications might not be permitted, that's okay
      console.log('Could not show notification:', error.message);
    }
  }
  
  /**
   * Handle messages from content scripts and popup
   * @param {Object} message - Message object
   * @param {Object} sender - Message sender
   * @param {Function} sendResponse - Response callback
   */
  async handleMessage(message, sender, sendResponse) {
    try {
      switch (message.type) {
        case 'getTimerInfo':
          const timerInfo = await this.getTimerInfo(message.tabId);
          sendResponse({ success: true, data: timerInfo });
          break;
          
        case 'setTimerInfo':
          await this.setTimerInfo(message.tabId, message.timerInfo);
          sendResponse({ success: true });
          break;
          
        case 'removeTimerInfo':
          await this.cleanupTabTimer(message.tabId);
          sendResponse({ success: true });
          break;
          
        case 'getAllTimers':
          const allTimers = await this.getAllActiveTimers();
          sendResponse({ success: true, data: allTimers });
          break;
          
        case 'ping':
          sendResponse({ success: true, message: 'pong' });
          break;
          
        default:
          sendResponse({ success: false, error: 'Unknown message type' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ success: false, error: error.message });
    }
  }
  
  /**
   * Get tab information safely
   * @param {number} tabId - Tab ID
   * @returns {Promise<Object|null>} - Tab object or null
   */
  async getTab(tabId) {
    try {
      return await chrome.tabs.get(tabId);
    } catch (error) {
      // Tab doesn't exist
      return null;
    }
  }
  
  /**
   * Get timer information
   * @param {number} tabId - Tab ID
   * @returns {Promise<Object|null>} - Timer info or null
   */
  async getTimerInfo(tabId) {
    try {
      const result = await chrome.storage.sync.get([`timer_${tabId}`]);
      return result[`timer_${tabId}`] || null;
    } catch (error) {
      console.error(`Error getting timer info for tab ${tabId}:`, error);
      return null;
    }
  }
  
  /**
   * Set timer information
   * @param {number} tabId - Tab ID
   * @param {Object} timerInfo - Timer information
   */
  async setTimerInfo(tabId, timerInfo) {
    try {
      await chrome.storage.sync.set({ [`timer_${tabId}`]: timerInfo });
      this.timers.set(tabId, timerInfo);
    } catch (error) {
      console.error(`Error setting timer info for tab ${tabId}:`, error);
    }
  }
  
  /**
   * Clean up timer data for a specific tab
   * @param {number} tabId - Tab ID
   */
  async cleanupTabTimer(tabId) {
    try {
      // Remove timer data from storage
      await chrome.storage.sync.remove([`timer_${tabId}`]);
      
      // Clear alarm
      await chrome.alarms.clear(`tabTimer_${tabId}`);
      
      // Remove from local cache
      this.timers.delete(tabId);
      
      console.log(`Cleaned up timer for tab ${tabId}`);
    } catch (error) {
      console.error(`Error cleaning up timer for tab ${tabId}:`, error);
    }
  }
  
  /**
   * Clean up timers for all tabs in a closed window
   * @param {number} windowId - Window ID
   */
  async cleanupWindowTimers(windowId) {
    try {
      // Get all tabs that were in the closed window
      const allTimers = await this.getAllActiveTimers();
      
      for (const [tabId, timerInfo] of Object.entries(allTimers)) {
        // Check if tab still exists
        const tab = await this.getTab(parseInt(tabId));
        if (!tab) {
          await this.cleanupTabTimer(parseInt(tabId));
        }
      }
      
    } catch (error) {
      console.error(`Error cleaning up window timers for window ${windowId}:`, error);
    }
  }
  
  /**
   * Get all active timers
   * @returns {Promise<Object>} - Object with tab IDs as keys
   */
  async getAllActiveTimers() {
    try {
      const allData = await chrome.storage.sync.get();
      const timers = {};
      
      for (const [key, value] of Object.entries(allData)) {
        if (key.startsWith('timer_')) {
          const tabId = parseInt(key.replace('timer_', ''));
          timers[tabId] = value;
        }
      }
      
      return timers;
    } catch (error) {
      console.error('Error getting all timers:', error);
      return {};
    }
  }
  
  /**
   * Restore active timers on service worker startup
   */
  async restoreActiveTimers() {
    try {
      const timers = await this.getAllActiveTimers();
      const currentTime = Date.now();
      
      for (const [tabId, timerInfo] of Object.entries(timers)) {
        const tabIdInt = parseInt(tabId);
        
        // Check if timer has expired
        const elapsed = currentTime - timerInfo.startTime;
        const remaining = timerInfo.duration - elapsed;
        
        if (remaining <= 0) {
          // Timer expired while service worker was inactive
          await this.closeTimedTab(tabIdInt);
        } else {
          // Recreate alarm for remaining time
          const remainingMinutes = Math.ceil(remaining / 60000);
          await chrome.alarms.create(`tabTimer_${tabIdInt}`, {
            delayInMinutes: remainingMinutes
          });
          
          this.timers.set(tabIdInt, timerInfo);
          console.log(`Restored timer for tab ${tabIdInt}, ${remainingMinutes}min remaining`);
        }
      }
      
    } catch (error) {
      console.error('Error restoring active timers:', error);
    }
  }
  
  /**
   * Clean up orphaned data (timers for non-existent tabs)
   */
  async cleanupOrphanedData() {
    try {
      const timers = await this.getAllActiveTimers();
      const validTabs = await chrome.tabs.query({});
      const validTabIds = new Set(validTabs.map(tab => tab.id));
      
      for (const tabId of Object.keys(timers)) {
        const tabIdInt = parseInt(tabId);
        if (!validTabIds.has(tabIdInt)) {
          await this.cleanupTabTimer(tabIdInt);
          console.log(`Cleaned up orphaned timer for tab ${tabIdInt}`);
        }
      }
      
    } catch (error) {
      console.error('Error cleaning up orphaned data:', error);
    }
  }
  
  /**
   * Get extension settings
   * @returns {Promise<Object>} - Settings object
   */
  async getSettings() {
    const defaultSettings = {
      autoSkipEnabled: true,
      timerEnabled: false,
      timerDuration: 30,
      skipDelay: 2,
      platforms: {
        youtube: true,
        instagram: true
      },
      debug: false
    };
    
    try {
      const stored = await chrome.storage.sync.get(Object.keys(defaultSettings));
      const settings = { ...defaultSettings };
      
      for (const [key, value] of Object.entries(stored)) {
        if (value !== undefined) {
          if (typeof value === 'object' && !Array.isArray(value)) {
            settings[key] = { ...defaultSettings[key], ...value };
          } else {
            settings[key] = value;
          }
        }
      }
      
      return settings;
    } catch (error) {
      console.error('Error getting settings:', error);
      return defaultSettings;
    }
  }
}

// Initialize background service
const backgroundService = new BackgroundService();

// Keep service worker alive
chrome.runtime.onStartup.addListener(() => {
  console.log('Extension startup detected');
});

// Handle service worker suspension/activation
self.addEventListener('activate', (event) => {
  console.log('Service worker activated');
});

self.addEventListener('install', (event) => {
  console.log('Service worker installed');
  self.skipWaiting();
});

// Export for testing/debugging
if (typeof globalThis !== 'undefined') {
  globalThis.backgroundService = backgroundService;
}