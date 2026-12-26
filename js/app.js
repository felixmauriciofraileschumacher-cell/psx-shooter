// The game as an app on the home screen: the app info is manifest.webmanifest, offline play is sw.js. Does nothing when the file is opened directly on the computer.
if (/^http/.test(location.protocol)) {
  const link = document.createElement('link'); link.rel = 'manifest'; link.href = 'manifest.webmanifest'; document.head.append(link);
  if (navigator.serviceWorker) addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('sw.js'); const ready = await navigator.serviceWorker.ready;
      await new Promise(done => setTimeout(done, 3000));      // first let the game start
      const icons = [...PADS.flatMap(p => [p.icon, p.on]), 'scope-change', 'scope-change-solid', 'menu', 'door-close-solid', 'document-solid', 'break-in-solid', 'cancel-solid', 'semi-solid', 'auto-solid'].filter(Boolean).map(n => `icons/${n}.svg`);
      const files = [...performance.getEntriesByType('resource').map(r => r.name), location.pathname, 'manifest.webmanifest', 'js/recordings.js', 'icons/app-192.png', ...icons].map(f => new URL(f, document.baseURI)).filter(u => u.origin === location.origin && !u.pathname.endsWith('/sw.js')).map(u => u.origin + u.pathname);
      const line = new MessageChannel(); line.port1.onmessage = e => { window.offlineCopy = e.data; }; ready.active.postMessage({ keep: [...new Set(files)] }, [line.port2]);
    } catch { /* no offline copy, the game works as usual */ }
  });
}
