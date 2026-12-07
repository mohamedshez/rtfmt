// Runs before the page is drawn, so a saved theme never flashes.
try {
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') document.querySelector('meta[name="color-scheme"]').content = saved;
} catch { /* storage is blocked: follow the system */ }
