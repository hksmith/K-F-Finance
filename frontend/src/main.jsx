import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './style.css';
createRoot(document.getElementById('root')).render(<App />);
// Check for a new version every time the app is opened or comes back to the screen; reload once when it's installed
if ('serviceWorker' in navigator) addEventListener('load', async () => {
  const reg = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !window.__kfReloaded) { window.__kfReloaded = true; location.reload(); } });
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update());
});
// block pinch-zoom (iOS ignores the viewport setting)
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault()));
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
