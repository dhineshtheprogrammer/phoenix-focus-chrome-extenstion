# Phoenix Focus

A powerful personal habit tracking and weighted scoring Chrome extension. Track daily habits, monitor progress with visual analytics, build streaks, and unlock gamified achievements.

**All data stays local — no cloud, no tracking, no servers.**

## Features

✨ **Habit Tracking**
- Binary (yes/no), Multi-Level (steps), and Numeric (count) habit types
- Positive and negative habit support
- Customizable weight and scoring

📊 **Analytics Dashboard**
- Daily contributions and target progress
- Weekly bar charts and best-day highlighting
- Monthly heatmap calendar with score trend
- Yearly 365-day GitHub-style heatmap
- 30-day habit analytics with completion rates and correlation analysis

🏆 **Gamified Achievements**
- 🌈 Rainbow (7-day streak)
- 🌙 Moon (28-day streak)
- 🌳 Tree (90-day streak)
- Visible in popup and dashboard

📈 **Smart Scoring**
- Weighted habit system normalized to 0–100
- Automatic daily score calculation
- Habit correlation analysis with total score
- Color-coded performance bands

💾 **Local Data Management**
- JSON file stores all data (you choose the location)
- Auto-sync every 4 hours
- CSV export for external analysis
- Manual backup and restore

🎨 **Customization**
- Dark mode (default) and light mode
- Timezone support (no midnight confusion)
- Drag-to-reorder habits
- Adjustable daily/weekly targets

---

## Quick Start

### 1. Installation

1. Clone this repository: `git clone https://github.com/yourusername/phoenix-focus.git`
2. Open Chrome and go to `chrome://extensions`
3. Enable **Developer Mode** (top-right toggle)
4. Click **"Load unpacked"** and select the project folder
5. Phoenix Focus appears in your toolbar (⚡ icon)

### 2. First Use

1. Click the extension icon
2. Click ⚙️ (Settings)
3. Click **"Choose JSON File"** to select your data storage location
4. Add habits, set targets, configure timezone
5. Start tracking!

→ **Full guide**: See [USER_GUIDE.md](USER_GUIDE.md)

---

## Project Structure

```
phoenix-focus/
├── manifest.json                 # Extension configuration
├── service-worker.js             # Background sync (4-hour timer)
├── shared/
│   ├── utils.js                 # Date, UUID, and helper functions
│   ├── db.js                    # Storage abstraction (IDB + chrome.storage + File API)
│   ├── scoring.js               # Score calculation engine
│   └── analytics.js             # Weekly/monthly/yearly stats & correlations
├── popup/
│   ├── popup.html               # Daily tracking UI (400×580px)
│   ├── popup.js                 # Habit interaction & sync
│   ├── popup.css                # Popup styles
│   └── dark-init.js             # Dark mode initialization
├── settings/
│   ├── settings.html            # Habit CRUD & file management
│   ├── settings.js              # Modal logic, drag-to-reorder, CSV export
│   ├── settings.css             # Settings styles
│   └── dark-init.js             # Dark mode initialization
├── dashboard/
│   ├── dashboard.html           # Analytics tabs (Daily/Weekly/Monthly/Heatmap/Habits)
│   ├── dashboard.js             # Chart rendering & data fetching
│   ├── dashboard.css            # Dashboard styles
│   └── dark-init.js             # Dark mode initialization
├── libs/
│   └── chart.min.js             # Chart.js 4.4.4 (minified)
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── USER_GUIDE.md                # Comprehensive user guide
└── README.md                    # This file
```

---

## Data Storage

All your data is stored **locally**:

1. **Browser cache** (`chrome.storage.local`): Fast working memory
2. **JSON file** (your chosen location): Persistent disk storage

**Sync happens automatically every 4 hours.** You can manually sync anytime in Settings.

Example JSON structure:
```json
{
  "habits": [...],
  "dailyLogs": {...},
  "settings": {...},
  "streaks": {...},
  "meta": {...}
}
```

No server, no cloud, no analytics. You own your data.

---

## Tech Stack

- **Manifest V3** (latest Chrome extension standard)
- **Vanilla JavaScript** (no framework, no build tool)
- **Chrome APIs**: `storage.local`, `alarms`, File System Access API
- **Chart.js 4.4.4** for analytics visualizations
- **CSS Custom Properties** for theme support

---

## Browser Compatibility

- **Chrome 88+** (Manifest V3 support required)
- **Edge 88+** (Chromium-based)
- **Brave** (Chromium-based)

---

## Usage Examples

### Example 1: Fitness Tracking

| Habit | Type | Weight | Max Score | Impact |
|-------|------|--------|-----------|--------|
| Morning Run | Binary | 10 | 10 | Positive |
| Gym | Binary | 8 | 10 | Positive |
| Stretching | Binary | 5 | 10 | Positive |
| Junk Food | Binary | 5 | 10 | Negative |

**Target**: 70/100 daily, 490/700 weekly

### Example 2: Productivity

| Habit | Type | Weight | Max Score | Impact |
|-------|------|--------|-----------|--------|
| Deep Work | Numeric | 8 | 8 hours | Positive |
| Emails | Multi-Level | 4 | 20 (None/Quick/Thorough) | Positive |
| Procrastination | Binary | 6 | 10 | Negative |

---

## Tips

- **Start small**: 3–5 habits is a good starting point
- **Weight wisely**: Higher weight = more impact on daily score
- **Review weekly**: Check patterns in the Weekly tab
- **Use correlations**: See which habits help your overall score most
- **Backup regularly**: Download CSV or copy your JSON file

---

## Known Limitations

- **No multi-device sync**: Data is local only (can manually sync via JSON file or CSV)
- **No mobile app**: Chrome extension only (works on mobile Chrome with limitations)
- **No cloud backup**: You manage your JSON file (use cloud storage if desired)

---

## Troubleshooting

**Extension not showing?**
- Go to `chrome://extensions`, enable Developer Mode, check it's enabled

**Data not syncing?**
- Check the sync dot (green = OK, red = error, gray = no file)
- Go to Settings → "Sync Now" to force sync

**Dark mode not working?**
- Toggle it off/on in Settings → Appearance

→ **Full troubleshooting guide**: See [USER_GUIDE.md](USER_GUIDE.md#troubleshooting)

---

## Contributing

Found a bug? Have a feature idea? Open an issue or submit a pull request!

---

## License

[Include your chosen license, e.g., MIT]

---

## Roadmap (Future Features)

- [ ] Multi-device sync (via cloud storage integration)
- [ ] Habit suggestions based on correlation analysis
- [ ] Customizable achievement milestones
- [ ] Weekly email summaries
- [ ] Mobile app companion
- [ ] Integration with other tracking apps

---

## Support

- 📖 **Full User Guide**: [USER_GUIDE.md](USER_GUIDE.md)
- 🐛 **Report Issues**: [GitHub Issues](https://github.com/yourusername/phoenix-focus/issues)
- 💬 **Discussions**: [GitHub Discussions](https://github.com/yourusername/phoenix-focus/discussions)

---

**Ready to build better habits? [Install now](USER_GUIDE.md#installation)** 🚀
