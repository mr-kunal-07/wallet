// The worker handles page navigation only. Auth and ledger requests go directly to Firebase.
const walletRoutes = new Set([
  '/',
  '/login',
  '/register',
  '/transactions',
  '/udhari',
  '/savings',
  '/budgets',
])

const offlinePage = `<!doctype html>
<html lang="en-IN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#181a20">
<title>Wallet is offline</title>
<style>
  * { box-sizing: border-box }
  body { margin: 0; background: #f4f4f4; color: #161616; font: 1rem/1.5 system-ui, sans-serif }
  main { min-height: 100vh; min-height: 100dvh; display: grid; align-content: center; justify-items: start; gap: 12px; max-width: 30rem; padding: 24px; margin: auto }
  h1, p { margin: 0 } h1 { font-size: 1.65rem } p { color: #525252 }
  button { padding: 12px 20px; border: 0; background: #0f62fe; color: white; font: inherit; cursor: pointer }
  button:focus-visible { outline: 2px solid #0043ce; outline-offset: 3px }
</style>
<main>
  <h1>Wallet is offline</h1>
  <p>Reconnect to open your wallet and save changes.</p>
  <form method="get"><button>Try again</button></form>
</main>
</html>`

self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) =>
  event.waitUntil(self.clients.claim()),
)
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || request.mode !== 'navigate') return
  const url = new URL(request.url)
  if (
    url.origin !== self.location.origin ||
    !walletRoutes.has(url.pathname.replace(/\/+$/, '') || '/')
  )
    return

  event.respondWith(
    fetch(request, { cache: 'no-store' }).catch(
      () =>
        new Response(offlinePage, {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        }),
    ),
  )
})
