// Session and device data are always fetched from the server.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !['/remote/phone', '/remote/phone/'].includes(url.pathname)) return;
  event.respondWith(fetch(event.request).catch(() => new Response(`<!doctype html>
<html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#090d16"><title>PC Hỗ trợ</title>
<style>body{max-width:34rem;margin:12vh auto;padding:20px;color:#f4f6fc;background:#090d16;font:16px system-ui}h1{color:#ffe267}p{line-height:1.6}a{display:inline-block;border:1px solid #ffe267;padding:12px 16px;color:#ffe267;border-radius:5px}</style>
<h1>Bạn đang ngoại tuyến</h1><p>Kết nối lại Internet để nhận yêu cầu hỗ trợ.</p><a href="/remote/phone">Thử lại</a></html>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })));
});
