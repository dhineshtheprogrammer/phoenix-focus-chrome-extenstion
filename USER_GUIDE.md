# Phoenix Focus — User Guide

A personal habit tracking and weighted scoring Chrome extension for tracking daily habits with visual analytics, streaks, and gamified achievements.

## Table of Contents

- [Installation](#installation)
- [Quick Start](#quick-start)
- [Core Features](#core-features)
- [Settings & Configuration](#settings--configuration)
- [Dashboard Analytics](#dashboard-analytics)
- [Achievements & Gamification](#achievements--gamification)
- [Data Management](#data-management)
- [Troubleshooting](#troubleshooting)
- [FAQ](#faq)

---

## Installation

### Step 1: Clone or Download the Repository

```bash
git clone https://github.com/yourusername/phoenix-focus.git
cd "phoenix-focus"
```

Or download the ZIP and extract it.

### Step 2: Open Chrome Extensions Page

1. Open Chrome and go to **`chrome://extensions`**
2. Enable **"Developer Mode"** (toggle in the top-right corner)

### Step 3: Load the Extension

1. Click **"Load unpacked"**
2. Navigate to the project folder and select it
3. Phoenix Focus should appear in your toolbar with a ⚡ icon

### Step 4: First Time Setup

1. Click the Phoenix Focus icon in your toolbar
2. Click the ⚙️ (settings) icon in the popup
3. Click **"Choose JSON File"** to select where to store your data
4. Add your first habits in the **Habits** section
5. Configure targets and appearance as desired

---

## Quick Start

### Adding Your First Habit

1. Go to Settings (⚙️ icon in popup)
2. Click **"+ Add Habit"** in the Habits section
3. Fill in:
   - **Habit Name**: e.g., "Morning Exercise"
   - **Type**: Binary (yes/no), Multi-Level (steps), or Numeric (count)
   - **Weight**: Importance relative to other habits (1–100)
   - **Max Score**: Points when fully completed
   - **Impact**: Positive (helps score) or Negative (hurts score)
4. Click **"Save Habit"**

### Tracking a Habit

1. Click the Phoenix Focus icon in your toolbar
2. For each habit, interact with the control:
   - **Binary**: Toggle the switch
   - **Multi-Level**: Click a level button (e.g., "Basic", "Full")
   - **Numeric**: Use −/+ buttons or type a value
3. Your **daily score** updates in real-time (0–100)
4. Sync happens automatically every 4 hours

---

## Core Features

### 1. Daily Popup (400×580px)

**Header:**
- Date display
- Animated SVG score ring (0–100) with color coding
- Daily target indicator (✓ or gap)
- Sync status dot (green = synced, red = error, gray = no file)

**Habit List:**
- Positive habits listed first, then a "Reduce" section for negative habits
- Each habit shows:
  - Current score contribution
  - Appropriate control (toggle, pills, stepper)
  - Streak indicator (🔥 next to habit if active)
- Achievement strip (🌈🌙🌳 earned badges, 🔥 current streak)

**Footer:**
- 📊 Dashboard button
- Settings (⚙️) button

### 2. Settings Page

#### Data File Section
- **Choose JSON File**: Pick a local JSON file (stores habits, logs, streaks)
- **Sync Now**: Manual sync to file (useful if auto-sync hasn't run yet)
- **Load from File**: Reload data from disk (overwrites current cache)
- **Export CSV**: Download all habit data as CSV for analysis
- **Status Indicator**: Shows file name and last sync time

#### Score Targets
- **Daily Target** (0–100): Daily score goal shown in popup
- **Weekly Target** (0–700): Sum of 7 daily scores you aim for

#### Habits
- **List** of all habits with type, weight, and max score
- **Drag to reorder**: Click the ⠿ handle and drag habits to reorder
- **Edit** (✏️): Modify habit settings
- **Delete** (✕): Remove habit (confirms before deleting)

**Habit Modal (Add/Edit):**
- **Name, Weight, Max Score, Impact**: Common to all types
- **Binary**: No extra config (done or not done)
- **Multi-Level**:
  - Score Distribution: Equal, Fibonacci, Linear, or Manual
  - Levels list: Add/edit/delete levels (first level always "None" = 0)
  - Manual mode lets you set scores individually
- **Numeric**:
  - Unit (e.g., "sets", "pages", "minutes")
  - Min/Max Value range
  - Scoring Curve: Linear (equal points per unit) or Logarithmic (diminishing returns)

#### Appearance
- **Dark Mode**: Toggle light/dark theme (persists)
- **Timezone**: Select your timezone for correct date rollover (default: Asia/Kolkata)

### 3. Dashboard — 5 Analytics Tabs

#### Daily Tab
- **Today's Score**: Current day's total
- **Daily Target**: Progress toward daily goal
- **Habits Completed**: X/Y habits with % done
- **Habit Contributions**: Bar for each habit showing score/max with streak badge
- **Achievements**: Active/earned badges for score streaks

#### Weekly Tab
- **Weekly Average**: Mean of 7 daily scores
- **Weekly Target**: Total scored vs. goal
- **Best Day**: Highest-scoring day of the week
- **Bar Chart**: 7 days with color gradient (green ≥80, yellow 60–79, orange 40–59, red <40)
- **Week Navigation**: Prev/Next buttons to browse weeks

#### Monthly Tab
- **Monthly Average**: Mean score for the month
- **Days Tracked**: X/Y days with data
- **Best Day**: Highest-scoring day of the month
- **Heatmap Calendar**: 7-column grid (Mon–Sun) with 6 heat colors (gray to dark indigo)
  - Hover for exact score on that day
  - Color legend shows Less ← → More
- **Score Trend**: Line chart showing daily score progression through the month
- **Month Navigation**: Prev/Next buttons

#### Heatmap Tab (Yearly — Last 365 Days)
- **Days Tracked**: Count of days with scores
- **Yearly Average**: Mean score across the year
- **Best Month**: Month with highest average score
- **Achievements**: Shows earned badges (🌈 Rainbow at 7d, 🌙 Moon at 28d, 🌳 Tree at 90d)
- **GitHub-Style Heat Grid**:
  - 52 weeks × 7 days = 365-day view
  - Color-coded by score intensity
  - Month labels above each month column
  - Left side: Mon–Sun day labels
  - Hover for exact date and score
  - Horizontal scroll on small screens

#### Habits Tab (30-Day Analytics)
- **Table** with one row per habit:
  - Name, Type, Current Streak (with "Best" subtext)
  - Completion Rate (% of last 30 days tracked)
  - Avg Score (points per tracked day)
  - **Correlation**: Pearson coefficient with total daily score
    - 🟢 Green (strong positive): Doing this habit correlates with higher overall score
    - 🟡 Yellow (moderate): Some positive correlation
    - 🔴 Red (negative): Doing this hurts overall score
    - ⚪ Gray: Insufficient data or no correlation

---

## Settings & Configuration

### Timezone

The extension uses your selected timezone to determine "today" and midnight rollover. Change it in Settings → Appearance → Timezone.

**Common timezones:**
- Asia/Kolkata (IST)
- America/New_York (EST)
- America/Los_Angeles (PST)
- Europe/London (GMT)
- Asia/Tokyo (JST)
- Australia/Sydney (AEST)

### Dark Mode

Toggle **Dark Mode** in Settings → Appearance. Applies to popup, settings, and dashboard.

### Scoring System

**Daily Score Formula:**
```
(weighted_habit_scores / total_positive_weight) × 100, clamped to [0, 100]
```

- Each positive habit contributes: `(habit_score / habit_max_score) × habit_weight`
- Each negative habit subtracts: `(habit_score / habit_max_score) × habit_weight`
- Result is normalized and clamped

**Color Bands:**
- 🟢 Green: ≥ 80
- 🟡 Lime: 60–79
- 🟠 Orange: 40–59
- 🟣 Red: 20–39
- 🔴 Dark Red: < 20

---

## Achievements & Gamification

### Score Streak Achievements

Unlock badges by maintaining your **daily score above the daily target** for consecutive days:

| Badge | Milestone | Requirement |
|-------|-----------|-------------|
| 🌈 Rainbow | 7 days | 7 consecutive days ≥ target |
| 🌙 Moon | 28 days | 28 consecutive days ≥ target |
| 🌳 Tree | 90 days | 90 consecutive days ≥ target |

**Active vs. Earned:**
- **Active** (glowing): Current streak is still ongoing
- **Earned** (grayed): Streak ended, but you achieved it once

**Where to See:**
- **Popup**: Achievement strip below the score ring (compact view)
- **Dashboard Daily Tab**: Full achievement card
- **Dashboard Heatmap Tab**: Achievement list with current streak

---

## Data Management

### JSON File Structure

Your data file is a single JSON with this structure:

```json
{
  "version": "1.0",
  "habits": [
    {
      "id": "uuid",
      "name": "Morning Exercise",
      "type": "binary",
      "weight": 8,
      "maxScore": 20,
      "isNegative": false,
      "levels": [...],
      "numericConfig": {...},
      "order": 0,
      "createdAt": "2026-06-17T..."
    }
  ],
  "dailyLogs": {
    "2026-06-17": {
      "habit_uuid": { "value": 1, "score": 20 },
      "totalScore": 72.5,
      "completedAt": "2026-06-17T..."
    }
  },
  "settings": {
    "dailyTarget": 70,
    "weeklyTarget": 490,
    "darkMode": true,
    "timezone": "Asia/Kolkata"
  },
  "streaks": {
    "habit_uuid": { "current": 5, "longest": 12, "lastDate": "2026-06-16" }
  },
  "meta": {
    "lastSynced": "2026-06-17T...",
    "version": "1.0"
  }
}
```

### Automatic Sync

- **Every 4 hours**: Service worker alarm syncs to your JSON file
- **On startup**: If sync was pending, extension syncs on next page open
- **Manual**: Click "Sync Now" in Settings → Data File

### CSV Export

Click **Export CSV** to download a file with:
- Columns: `date`, `total_score`, then one column per habit
- Rows: One per tracked day
- Useful for: spreadsheet analysis, sharing, backup

### Manual Backup

1. Open Settings → Data File
2. Copy the file to a backup location
3. Or export as CSV for long-term archival

### Load from File

To restore data:
1. Settings → Data File → **Load from File**
2. Select the JSON file
3. Confirm (overwrites current cache)

---

## Troubleshooting

### Extension Not Appearing

1. Go to `chrome://extensions`
2. Check that **Developer Mode** is enabled
3. Check that Phoenix Focus shows as enabled (toggle should be ON)

### "No file selected" Error

1. Go to Settings (⚙️ icon)
2. Click **"Choose JSON File"** and select a location
3. Extension can now sync and load

### Data Not Syncing

1. Check the **sync dot** in the popup:
   - 🟢 Green = File linked and synced
   - 🔴 Red = Permission error (re-authorize in Settings)
   - ⚪ Gray = No file selected
2. Click **"Sync Now"** in Settings to force a sync
3. Check your JSON file on disk (it should update within 4 hours)

### Dark Mode Not Applying

1. Toggle **Dark Mode OFF**, then ON** in Settings → Appearance
2. Reload the extension (refresh popup or dashboard tab)

### Scores Resetting

Your data is stored in `chrome.storage.local` (browser cache) and synced to your JSON file. If:
- Browser cache cleared → data lost (restore from JSON via "Load from File")
- JSON file deleted → create new file and choose it in Settings

**Always keep a backup of your JSON file.**

### Habit Not Tracking

- Check if the habit is in the list (Settings → Habits)
- Try **reordering** (drag) or **edit** then **save**
- Reload the popup (`Ctrl+Shift+R` on popup window)

### Performance Issues

- If you have >50 habits, dashboard charts may be slow
- Correlations compute only on first Habits tab load
- Clear old data with CSV export + JSON cleanup

---

## FAQ

### Q: Is my data stored online?

**A:** No. All data is stored locally:
1. **In browser**: `chrome.storage.local` (working cache)
2. **On disk**: Your chosen JSON file (synced every 4 hours)

No cloud, no servers, no tracking. You control your data.

### Q: Can I sync across devices?

**A:** Not built-in, but you can:
1. Export CSV on one device
2. Manually import data on another (edit JSON file on another machine, then "Load from File")
3. Or use cloud storage (Google Drive, Dropbox, etc.) to sync the JSON file

### Q: What happens if I uninstall?

**A:** Your JSON file is safe (you chose the location). Reinstall the extension and click "Choose JSON File" → select the same file → click "Load from File".

### Q: Can I edit the JSON manually?

**A:** Yes, but be careful:
1. Make a backup first
2. Edit in a text editor
3. Keep the structure consistent
4. Reload the extension with "Load from File"

### Q: How do I delete all data?

**A:** 
1. Settings → Data File → **Load from File** → choose an empty JSON file, or
2. Uninstall extension and delete your JSON file, or
3. Go to `chrome://extensions` → Phoenix Focus → **Remove**

### Q: Can I change my timezone after tracking?

**A:** Yes, but it affects "today" going forward. Dates already tracked remain the same.

### Q: What if my habit name contains special characters?

**A:** They're supported, but:
- **CSV export**: Commas in habit names are converted to semicolons
- **JSON**: Escaping is automatic
- **UI**: Should display fine

### Q: How are correlations calculated?

**A:** Pearson correlation coefficient between:
- **X-axis**: Score of each habit (last 30 days)
- **Y-axis**: Total daily score (last 30 days)

Shows which habits most strongly correlate with your overall performance. Requires at least 3 days of data.

### Q: Why does my streak reset?

**A:** Streaks are based on **daily score ≥ daily target**, not individual habits. If your total score drops below the target one day, the streak resets.

### Q: Can I reorder habits?

**A:** Yes! 
1. Settings → Habits
2. Click and drag the ⠿ handle on any habit card
3. Order is saved automatically

### Q: Is there a mobile app?

**A:** Not yet. This is a Chrome extension only. You can use it on Chromebooks or on mobile via Chrome on Android (with limitations).

### Q: How do I suggest features?

**A:** Open a GitHub issue in the repository with:
- Your feature idea
- Why you want it
- Use cases

### Q: Can I contribute?

**A:** Yes! Feel free to:
- Report bugs
- Suggest improvements
- Submit pull requests

---

## Tips & Best Practices

1. **Set realistic targets**: Start with a daily target you can achieve 70% of the time
2. **Weight by importance**: Habits you care most about should have higher weight
3. **Use negative habits sparingly**: They're for things to reduce (e.g., "Junk food"), not main goals
4. **Review weekly**: Check the Weekly tab every Sunday to spot patterns
5. **Check correlations**: The Habits tab shows which habits help your overall score most
6. **Backup regularly**: Download CSV or copy your JSON file monthly
7. **Adjust targets**: If your actual average is 65%, lower the target to 65 so achievements feel attainable
8. **Use the heatmap**: Spot seasonal trends (e.g., "I always dip in winter")

---

## License

[Include your license here, e.g., MIT, GPL, etc.]

---

## Support

For issues or questions:
- Check [GitHub Issues](https://github.com/yourusername/phoenix-focus/issues)
- Open a new issue with details (extension version, habit count, error message)

---

**Happy tracking! 🚀**
