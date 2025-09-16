/**
 * Popup Manager Class
 * Handles all popup UI interactions and settings management
 */
class PopupManager {
  constructor() {
    this.currentTab = null;
    this.timerInterval = null;
    this.settings = {};
    
    this.init();
  }
  
  /**
   * Initialize the popup
   */
  async init() {
    try {
      // Get current tab info
      await this.getCurrentTab();
      
      // Load and apply settings
      await this.loadSettings();
      
      // Set up event listeners
      this.setupEventListeners();
      
      // Update UI
      this.updateTabInfo();
      this.updateTimerDisplay();
      
      console.log('Popup initialized successfully');
    } catch (error) {
      console.error('Failed to initialize popup:', error);
      this.showError('Failed to initialize extension popup');
    }
  }
  
  /**
   * Get current active tab
   */
  async getCurrentTab() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    this.currentTab = tabs[0];
  }
  
  /**
   * Load settings from storage
   */
  async loadSettings() {
    this.settings = await ExtensionStorage.getSettings();
    this.applySettingsToUI();
  }
  
  /**
   * Apply loaded settings to UI elements
   */
  applySettingsToUI() {
    // Auto-skip settings
    document.getElementById('autoSkipEnabled').checked = this.settings.autoSkipEnabled;
    document.getElementById('youtubeEnabled').checked = this.settings.platforms.youtube;
    document.getElementById('instagramEnabled').checked = this.settings.platforms.instagram;
    document.getElementById('skipDelay').value = this.settings.skipDelay;
    document.getElementById('skipDelayValue').textContent = this.settings.skipDelay + 's';
    
    // Timer settings
    document.getElementById('timerEnabled').checked = this.settings.timerEnabled;
    document.getElementById('timerDuration').value = this.settings.timerDuration;
    
    // Debug settings
    document.getElementById('debugEnabled').checked = this.settings.debug;
    
    // Toggle timer controls visibility
    this.toggleTimerControls(this.settings.timerEnabled);
    
    // Toggle platform settings visibility
    this.togglePlatformSettings(this.settings.autoSkipEnabled);
  }
  
  /**
   * Set up all event listeners
   */
  setupEventListeners() {
    // Auto-skip toggle
    document.getElementById('autoSkipEnabled').addEventListener('change', (e) => {
      this.togglePlatformSettings(e.target.checked);
    });
    
    // Timer toggle
    document.getElementById('timerEnabled').addEventListener('change', (e) => {
      this.toggleTimerControls(e.target.checked);
    });
    
    // Skip delay slider
    document.getElementById('skipDelay').addEventListener('input', (e) => {
      document.getElementById('skipDelayValue').textContent = e.target.value + 's';
    });
    
    // Timer buttons
    document.getElementById('startTimer').addEventListener('click', () => {
      this.startTabTimer();
    });
    
    document.getElementById('stopTimer').addEventListener('click', () => {
      this.stopTabTimer();
    });
    
    // Main buttons
    document.getElementById('saveSettings').addEventListener('click', () => {
      this.saveSettings();
    });
    
    document.getElementById('resetSettings').addEventListener('click', () => {
      this.resetSettings();
    });
    
    // Debug toggle
    document.getElementById('toggleDebug').addEventListener('click', () => {
      this.toggleDebugSection();
    });
    
    document.getElementById('clearStorageBtn').addEventListener('click', () => {
      this.clearAllData();
    });
    
    // Platform card clicks (for better UX)
    document.querySelectorAll('.platform-card').forEach(card => {
      card.addEventListener('click', () => {
        const checkbox = card.querySelector('input[type="checkbox"]');
        checkbox.checked = !checkbox.checked;
        checkbox.dispatchEvent(new Event('change'));
      });
    });
  }
  
  /**
   * Toggle platform settings visibility
   * @param {boolean} show - Whether to show platform settings
   */
  togglePlatformSettings(show) {
    const platformSettings = document.getElementById('platformSettings');
    platformSettings.style.display = show ? 'block' : 'none';
  }
  
  /**
   * Toggle timer controls visibility
   * @param {boolean} show - Whether to show timer controls
   */
  toggleTimerControls(show) {
    const timerControls = document.getElementById('timerControls');
    if (show) {
      timerControls.classList.add('active');
    } else {
      timerControls.classList.remove('active');
    }
  }
  
  /**
   * Start tab timer
   */
  async startTabTimer() {
    if (!this.currentTab) {
      this.showError('No active tab found');
      return;
    }
    
    const duration = parseInt(document.getElementById('timerDuration').value);
    const timerEnabled = document.getElementById('timerEnabled').checked;
    
    if (!timerEnabled) {
      this.showError('Please enable timer first');
      return;
    }
    
    if (duration < 1 || duration > 240) {
      this.showError('Duration must be between 1 and 240 minutes');
      return;
    }
    
    try {
      // Create alarm for tab closure
      const alarmName = `tabTimer_${this.currentTab.id}`;
      await chrome.alarms.create(alarmName, { delayInMinutes: duration });
      
      // Store timer info
      const timerInfo = {
        startTime: Date.now(),
        duration: duration * 60 * 1000, // Convert to milliseconds
        tabId: this.currentTab.id,
        url: this.currentTab.url,
        title: this.currentTab.title
      };
      
      await ExtensionStorage.setTimerInfo(this.currentTab.id, timerInfo);
      
      // Update UI
      this.showTimerButtons(false);
      this.showSuccess(`Timer started for ${duration} minute${duration > 1 ? 's' : ''}`);
      
      // Start countdown display
      this.startTimerCountdown(timerInfo);
      
    } catch (error) {
      console.error('Failed to start timer:', error);
      this.showError('Failed to start timer');
    }
  }
  
  /**
   * Stop tab timer
   */
  async stopTabTimer() {
    if (!this.currentTab) return;
    
    try {
      // Clear alarm
      const alarmName = `tabTimer_${this.currentTab.id}`;
      await chrome.alarms.clear(alarmName);
      
      // Remove timer data
      await ExtensionStorage.removeTimerInfo(this.currentTab.id);
      
      // Update UI
      this.showTimerButtons(true);
      this.hideTimerStatus();
      this.showSuccess('Timer stopped');
      
      // Clear countdown interval
      if (this.timerInterval) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
      }
      
    } catch (error) {
      console.error('Failed to stop timer:', error);
      this.showError('Failed to stop timer');
    }
  }
  
  /**
   * Start timer countdown display
   * @param {Object} timerInfo - Timer information
   */
  startTimerCountdown(timerInfo) {
    const updateCountdown = () => {
      const elapsed = Date.now() - timerInfo.startTime;
      const remaining = Math.max(0, timerInfo.duration - elapsed);
      
      if (remaining > 0) {
        const minutes = Math.floor(remaining / 60000);
        const seconds = Math.floor((remaining % 60000) / 1000);
        
        this.showTimerStatus(
          `Time remaining: ${minutes}:${seconds.toString().padStart(2, '0')}`,
          'info'
        );
      } else {
        this.showTimerStatus('Timer expired - tab will close soon', 'warning');
        this.showTimerButtons(true);
        
        if (this.timerInterval) {
          clearInterval(this.timerInterval);
          this.timerInterval = null;
        }
      }
    };
    
    // Update immediately
    updateCountdown();
    
    // Update every second
    this.timerInterval = setInterval(updateCountdown, 1000);
  }
  
  /**
   * Show/hide timer buttons
   * @param {boolean} showStart - Whether to show start button (vs stop button)
   */
  showTimerButtons(showStart) {
    document.getElementById('startTimer').style.display = showStart ? 'inline-flex' : 'none';
    document.getElementById('stopTimer').style.display = showStart ? 'none' : 'inline-flex';
  }
  
  /**
   * Update timer display on popup open
   */
  async updateTimerDisplay() {
    if (!this.currentTab) return;
    
    const timerInfo = await ExtensionStorage.getTimerInfo(this.currentTab.id);
    
    if (timerInfo) {
      this.showTimerButtons(false);
      this.startTimerCountdown(timerInfo);
    } else {
      this.showTimerButtons(true);
      this.hideTimerStatus();
    }
  }
  
  /**
   * Update tab info display
   */
  updateTabInfo() {
    if (!this.currentTab) {
      document.getElementById('tabUrl').textContent = 'No active tab';
      document.getElementById('tabStatus').textContent = 'Unknown';
      return;
    }
    
    // Update URL display
    const url = new URL(this.currentTab.url);
    document.getElementById('tabUrl').textContent = url.hostname + url.pathname;
    
    // Check compatibility
    const isCompatible = this.checkTabCompatibility(this.currentTab.url);
    const statusElement = document.getElementById('tabStatus');
    
    if (isCompatible === true) {
      statusElement.textContent = 'Compatible';
      statusElement.className = 'tab-status compatible';
    } else if (isCompatible === false) {
      statusElement.textContent = 'Not compatible';
      statusElement.className = 'tab-status incompatible';
    } else {
      statusElement.textContent = 'Unknown';
      statusElement.className = 'tab-status unknown';
    }
  }
  
  /**
   * Check if current tab is compatible with extension
   * @param {string} url - Tab URL
   * @returns {boolean|null} - True if compatible, false if not, null if unknown
   */
  checkTabCompatibility(url) {
    if (!url) return null;
    
    if (url.includes('youtube.com')) {
      return true;
    } else if (url.includes('instagram.com')) {
      return true;
    } else if (url.startsWith('chrome://') || url.startsWith('moz-extension://')) {
      return false;
    }
    
    return null; // Unknown
  }
  
  /**
   * Save all settings
   */
  async saveSettings() {
    try {
      const button = document.getElementById('saveSettings');
      button.classList.add('loading');
      
      const newSettings = {
        autoSkipEnabled: document.getElementById('autoSkipEnabled').checked,
        timerEnabled: document.getElementById('timerEnabled').checked,
        timerDuration: parseInt(document.getElementById('timerDuration').value),
        skipDelay: parseFloat(document.getElementById('skipDelay').value),
        platforms: {
          youtube: document.getElementById('youtubeEnabled').checked,
          instagram: document.getElementById('instagramEnabled').checked
        },
        debug: document.getElementById('debugEnabled').checked
      };
      
      await ExtensionStorage.saveSettings(newSettings);
      this.settings = newSettings;
      
      // Show success feedback
      this.showSuccess('Settings saved successfully');
      button.classList.remove('loading');
      button.classList.add('success');
      
      setTimeout(() => {
        button.classList.remove('success');
      }, 1500);
      
    } catch (error) {
      console.error('Failed to save settings:', error);
      this.showError('Failed to save settings');
      
      const button = document.getElementById('saveSettings');
      button.classList.remove('loading');
      button.classList.add('error');
      
      setTimeout(() => {
        button.classList.remove('error');
      }, 1500);
    }
  }
  
  /**
   * Reset settings to defaults
   */
  async resetSettings() {
    if (!confirm('Are you sure you want to reset all settings to defaults?')) {
      return;
    }
    
    try {
      // Clear all settings
      await ExtensionStorage.clear();
      
      // Reload settings (will use defaults)
      await this.loadSettings();
      
      this.showSuccess('Settings reset to defaults');
      
    } catch (error) {
      console.error('Failed to reset settings:', error);
      this.showError('Failed to reset settings');
    }
  }
  
  /**
   * Toggle debug section visibility
   */
  toggleDebugSection() {
    const debugSection = document.getElementById('debugSection');
    const isVisible = debugSection.style.display !== 'none';
    
    debugSection.style.display = isVisible ? 'none' : 'block';
    
    document.getElementById('toggleDebug').textContent = isVisible ? 'Debug' : 'Hide Debug';
  }
  
  /**
   * Clear all extension data
   */
  async clearAllData() {
    if (!confirm('This will delete all extension data including settings and timers. Are you sure?')) {
      return;
    }
    
    try {
      // Clear all storage
      await ExtensionStorage.clear();
      
      // Clear all alarms
      await chrome.alarms.clearAll();
      
      // Reload settings
      await this.loadSettings();
      
      this.showSuccess('All data cleared successfully');
      
    } catch (error) {
      console.error('Failed to clear data:', error);
      this.showError('Failed to clear data');
    }
  }
  
  /**
   * Show timer status message
   * @param {string} message - Status message
   * @param {string} type - Status type ('info', 'warning', 'error')
   */
  showTimerStatus(message, type = 'info') {
    const statusElement = document.getElementById('timerStatus');
    statusElement.textContent = message;
    statusElement.className = `timer-status active ${type}`;
  }
  
  /**
   * Hide timer status
   */
  hideTimerStatus() {
    const statusElement = document.getElementById('timerStatus');
    statusElement.classList.remove('active');
  }
  
  /**
   * Show success message
   * @param {string} message - Success message
   */
  showSuccess(message) {
    this.showTimerStatus(message, 'info');
    setTimeout(() => {
      this.hideTimerStatus();
    }, 3000);
  }
  
  /**
   * Show error message
   * @param {string} message - Error message
   */
  showError(message) {
    this.showTimerStatus(message, 'error');
    setTimeout(() => {
      this.hideTimerStatus();
    }, 5000);
  }
  
  /**
   * Clean up resources
   */
  destroy() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }
}

// Storage utility for popup (simplified version)
class ExtensionStorage {
  static async get(key, defaultValue = null) {
    try {
      const result = await chrome.storage.sync.get([key]);
      return result[key] !== undefined ? result[key] : defaultValue;
    } catch (error) {
      console.error(`Error getting storage key ${key}:`, error);
      return defaultValue;
    }
  }
  
  static async set(key, value) {
    try {
      await chrome.storage.sync.set({ [key]: value });
    } catch (error) {
      console.error(`Error setting storage key ${key}:`, error);
    }
  }
  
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
  
  static async saveSettings(settings) {
    try {
      await chrome.storage.sync.set(settings);
    } catch (error) {
      console.error('Error saving settings:', error);
    }
  }
  
  static async getTimerInfo(tabId) {
    return await this.get(`timer_${tabId}`, null);
  }
  
  static async setTimerInfo(tabId, timerInfo) {
    await this.set(`timer_${tabId}`, timerInfo);
  }
  
  static async removeTimerInfo(tabId) {
    try {
      await chrome.storage.sync.remove([`timer_${tabId}`]);
    } catch (error) {
      console.error(`Error removing timer info for tab ${tabId}:`, error);
    }
  }
  
  static async clear() {
    try {
      await chrome.storage.sync.clear();
    } catch (error) {
      console.error('Error clearing storage:', error);
    }
  }
}

// Initialize popup when DOM is ready
let popupManager = null;

document.addEventListener('DOMContentLoaded', () => {
  popupManager = new PopupManager();
});

// Clean up when popup closes
window.addEventListener('beforeunload', () => {
  if (popupManager) {
    popupManager.destroy();
  }
});