/* 페이크 콜 PWA — 오프라인 기본 캐시 서비스 워커 (v8: 이상한 멘트·이름 반복 수정 · 첫 마디 에코 차단)
 *
 * - 같은 출처(origin)의 GET 정적 파일만 캐시한다.
 * - OpenAI API(api.openai.com)처럼 다른 출처의 요청은 fetch 핸들러가 건드리지 않고
 *   그대로 네트워크로 보낸다 (캐시에 저장되지 않음).
 */
'use strict';

var CACHE_NAME = 'fake-call-pwa-v11';
var PRECACHE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './ringtone.mp3'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE).catch(function () {});
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) {
        return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;                       // POST(OpenAI 호출 등)는 절대 캐시하지 않음
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;        // 다른 출처(api.openai.com 등)는 그대로 통과
  if (url.pathname.indexOf('/api/') === 0) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html');
      });
    })
  );
});
