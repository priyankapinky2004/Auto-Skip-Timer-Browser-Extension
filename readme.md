# Auto Skip & Timer Browser Extension

A powerful browser extension that automatically skips videos on YouTube Shorts and Instagram Reels, plus includes a tab timer feature to help manage browsing time.

## 🚀 Features

### 🎬 Auto-Skip Videos
- **YouTube Shorts**: Automatically skip to next short when current one ends
- **Instagram Reels**: Scroll to next reel when current one completes
- **Customizable Delay**: Set skip delay from 0-10 seconds
- **Platform Toggle**: Enable/disable for specific platforms

### ⏰ Tab Timer
- **Auto-Close Tabs**: Set timers to automatically close tabs after specified time
- **Flexible Duration**: 1-240 minutes timer support
- **Real-time Countdown**: Live display of remaining time
- **Persistent Timers**: Timers survive browser restarts

### 🎛️ User Controls
- **Modern Popup UI**: Clean, intuitive interface
- **Live Settings**: Changes apply immediately
- **Debug Mode**: Advanced logging for troubleshooting
- **Reset Options**: Easy restoration to defaults

## 📦 Installation

### From Chrome Web Store (Coming Soon)
1. Visit the Chrome Web Store
2. Search for "Auto Skip & Timer Extension"
3. Click "Add to Chrome"

### Manual Installation (Developer Mode)
1. Download or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top-right corner
4. Click "Load unpacked" and select the extension folder
5. The extension should now appear in your browser toolbar

## 📁 Project Structure

```
auto-skip-extension/
├── manifest.json                 # Extension manifest (Manifest V3)
├── popup/
│   ├── popup.html               # Popup interface
│   ├── popup.js                 # Popup logic and UI management
│   └── popup.css                # Modern styling
├── content/
│   ├── common.js                # Base auto-skipper class
│   ├── youtube.js               # YouTube Shorts handler
│   └── instagram.js             # Instagram Reels handler
├── background/
│   └── service-worker.js        # Background service worker
├── utils/
│   └── storage.js               # Storage utilities
├── icons/
│   ├── icon16.png               # 16x16 icon
│   ├── icon32.png               # 32x32 icon
│   ├── icon48.png               # 48x48 icon
│   └── icon128.png              # 128x128 icon (for store)
└── README.md                    # This file
```

## 🔧 Configuration

### Auto-Skip Settings
- **Enable Auto Skip**: Master toggle for video skipping
- **Skip Delay**: Time to wait before skipping (0-10 seconds)
- **YouTube Shorts**: Toggle for YouTube platform
- **Instagram Reels**: Toggle for Instagram platform

### Timer Settings
- **Enable Tab Timer**: Master toggle for timer feature
- **Duration**: Timer length in minutes (1-240)
- **Start/Stop**: Manual timer controls

## 🎯 How It Works

### Auto-Skip Mechanism
1. **Content Scripts**: Injected into YouTube and Instagram pages
2. **Video Detection**: Uses MutationObserver to detect video elements
3. **Progress Monitoring**: Tracks video completion via `timeupdate` events
4. **Skip Actions**: Simulates clicks or keyboard shortcuts to navigate

### Timer System
1. **Chrome Alarms**: Uses native alarm API for reliable timers
2. **Background Service**: Manages timers across browser sessions
3. **Storage Sync**: Persists timer data in Chrome sync storage
4. **Tab Management**: Automatically closes tabs when timers expire

## 🔍 Technical Details

### Supported Browsers
- ✅ Chrome (Recommended)
- ✅ Edge (Chromium-based)
- ⚠️ Firefox (May require manifest adaptation)

### Permissions Used
- `activeTab`: Access current tab for timer functionality
- `storage`: Save user preferences and timer data
- `tabs`: Manage tab closure for timers
- `alarms`: Reliable timer implementation
- `host_permissions`: Access YouTube and Instagram for auto-skip

### Manifest V3 Features
- Service Worker background script
- Modern permission system
- Enhanced security and performance
- Future-proof architecture

## 🐛 Troubleshooting

### Auto-Skip Not Working
1. Check if the extension is enabled for the current platform
2. Ensure you're on a supported page (YouTube Shorts, Instagram Reels)
3. Enable debug mode to see console logs
4. Try refreshing the page

### Timer Issues
1. Verify timer is enabled and duration is set
2. Check browser alarm permissions
3. Ensure tab isn't pinned (pinned tabs may not close)
4. Look for timer status in popup

### General Issues
1. Try disabling and re-enabling the extension
2. Clear extension storage via debug panel
3. Reload affected pages
4. Check browser console for errors

## 🔮 Future Enhancements

### AI Features (Planned)
- **Smart Skip Timing**: Learn user preferences with AI
- **Content Analysis**: Skip based on video quality/relevance
- **Usage Analytics**: Detailed viewing habit insights
- **Claude API Integration**: Personalized recommendations

### Additional Platforms
- TikTok support
- Twitter/X video integration
- Twitch clips handling
- Generic video player support

### Advanced Features
- Custom skip conditions
- Batch timer management
- Usage limit warnings
- Parental controls

## 🛡️ Privacy & Security

### Data Collection
- **Minimal Data**: Only stores user preferences locally
- **No Tracking**: No user behavior tracking
- **Local Storage**: All data stays on your device
- **No Analytics**: No usage statistics collected

### Security Measures
- **Manifest V3**: Latest security standards
- **Minimal Permissions**: Only necessary permissions requested
- **Content Script Isolation**: Secure code injection
- **No External Servers**: Everything runs locally

## 🤝 Contributing

### Development Setup
1. Clone the repository
2. Make your changes
3. Test in developer mode
4. Submit a pull request

### Code Style
- Use modern JavaScript (ES6+)
- Follow async/await patterns
- Include error handling
- Add descriptive comments

### Testing
- Test on multiple video types
- Verify timer functionality
- Check cross-platform compatibility
- Test error scenarios

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

### Getting Help
- Check the troubleshooting section above
- Open an issue on GitHub
- Review browser console for errors
- Try resetting extension settings

### Reporting Bugs
1. Describe the issue clearly
2. Include browser version
3. Provide steps to reproduce
4. Share console error messages if any

## ⚡ Performance Notes

### Resource Usage
- Minimal CPU impact when inactive
- Lightweight DOM observation
- Efficient storage operations
- Optimized for battery life

### Best Practices
- Extension auto-disables on non-video pages
- Throttled event handling
- Smart cleanup of resources
- Respectful of platform performance

## 🔄 Changelog

### Version 1.0.0
- Initial release
- YouTube Shorts auto-skip
- Instagram Reels auto-skip
- Tab timer functionality
- Modern popup interface
- Manifest V3 compliance

---

**Note**: This extension is designed to enhance your browsing experience while respecting platform policies and user privacy. Use responsibly and be mindful of your consumption habits.