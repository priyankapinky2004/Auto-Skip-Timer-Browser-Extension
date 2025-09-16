/**
 * Storage utility class for managing extension settings and data
 */
class ExtensionStorage {
  /**
   * Get a single value from storage
   * @param {string} key - Storage key
   * @param {*} defaultValue - Default value if key doesn't exist
   * @returns {Promise<*>} - Stored value or default
   */
  static async get(key, defaultValue = null) {
    try {
      const result = await chrome.storage.sync.get([key]);
      return result[key] !== undefined ? result[key] : defaultValue;
    } catch (error) {
      console.error(`Error getting storage key ${key}:`, error);
      return defaultValue;
    }
  }
  
  /**
   * Set a single value in storage
   * @param {string} key - Storage key
   * @param {*} value - Value to store
   * @returns {Promise<void>}
   */
  static async set(key, value) {
    try {
      await chrome.storage.sync.set({ [key]: value });
    } catch (error) {
      console.error(`Error setting storage key ${key}:`, error);
    }
  }
  
  /**
   * Get multiple values from storage
   * @param {string[]} keys - Array of keys to retrieve
   * @returns {Promise<Object>} - Object with key-value pairs
   */
  static async getMultiple(keys) {
    try {
      return await chrome.storage.sync.get(keys);
    } catch (error) {
      console.error('Error getting multiple storage keys:', error);
      return {};
    }
  }
  
  /**
   * Set multiple values in storage
   * @param {Object} items - Object with key-value pairs to store
   * @returns {Promise<void>}
   */
  static async setMultiple(items) {
    try {
      await chrome.storage.sync.set(items);
    } catch (error) {
      console.error('Error setting multiple storage items:', error);
    }
  }
  
  /**
   * Remove a key from storage
   * @param {string} key - Key to remove
   * @returns {Promise<void>}
   */
  static async remove(key) {
    try {
      await chrome.storage.sync.remove([key]);
    } catch (error) {
      console.error(`Error removing storage key ${key}:`, error);
    }
  }
  
  /**
   * Remove multiple keys from storage
   * @param {string[]} keys - Keys to remove
   * @returns {Promise<void>}
   */
  static async removeMultiple(keys) {
    try {
      await chrome.storage.sync.remove(keys);
    } catch (error) {
      console.error('Error removing multiple storage keys:', error);
    }
  }
  
  /**
   * Clear all storage data
   * @returns {Promise<void>}
   */
  static async clear() {
    try {
      await chrome.storage.sync.clear();
    } catch (error) {
      console.error('Error clearing storage:', error);
    }
  }
  
  /**
   * Get all extension settings with defaults
   * @returns {Promise<Object>} - Settings object
   */
  static async getSettings() {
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
      
      // Merge with defaults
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
  
  /**
   * Save extension settings
   * @param {Object} settings - Settings to save
   * @returns {Promise<void>}
   */
  static async saveSettings(settings) {
    try {
      await chrome.storage.sync.set(settings);
    } catch (error) {
      console.error('Error saving settings:', error);
    }
  }
  
  /**
   * Get timer information for a specific tab
   * @param {number} tabId - Tab ID
   * @returns {Promise<Object|null>} - Timer info or null
   */
  static async getTimerInfo(tabId) {
    return await this.get(`timer_${tabId}`, null);
  }
  
  /**
   * Set timer information for a specific tab
   * @param {number} tabId - Tab ID
   * @param {Object} timerInfo - Timer information
   * @returns {Promise<void>}
   */
  static async setTimerInfo(tabId, timerInfo) {
    await this.set(`timer_${tabId}`, timerInfo);
  }
  
  /**
   * Remove timer information for a specific tab
   * @param {number} tabId - Tab ID
   * @returns {Promise<void>}
   */
  static async removeTimerInfo(tabId) {
    await this.remove(`timer_${tabId}`);
  }
  
  /**
   * Get all active timers
   * @returns {Promise<Object>} - Object with tab IDs as keys and timer info as values
   */
  static async getAllTimers() {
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
   * Debug logging helper
   * @param {string} message - Message to log
   * @param {*} data - Optional data to log
   */
  static async debugLog(message, data = null) {
    const settings = await this.getSettings();
    if (settings.debug) {
      console.log(`[Storage Debug]: ${message}`, data || '');
    }
  }
}

// Make available globally for content scripts
if (typeof window !== 'undefined') {
  window.ExtensionStorage = ExtensionStorage;
}