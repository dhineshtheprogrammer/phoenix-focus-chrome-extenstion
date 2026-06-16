// dashboard/dark-init.js — apply dark mode class before CSS loads to prevent FOUC
chrome.storage.local.get('settings', function(r) {
  const s = r.settings || {};
  if (s.darkMode !== false) document.documentElement.classList.add('dark');
});
