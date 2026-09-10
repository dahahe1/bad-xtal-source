const _swPath = self.location.pathname;
const basePath = _swPath.substring(0, _swPath.lastIndexOf('/') + 1);
self.basePath = self.basePath || basePath;

self.$scramjet = {
    files: {
        wasm: atob("aHR0cHM6Ly9jZG4uanNkZWxpdnIubmV0L2doL0Rlc3Ryb3llZDEyMTIxL1N0YXRpY3NqQG1haW4vSlMvc2NyYW1qZXQud2FzbS53YXNt"),
        sync: atob("aHR0cHM6Ly9jZG4uanNkZWxpdnIubmV0L2doL0Rlc3Ryb3llZDEyMTIxL1N0YXRpY3NqQG1haW4vSlMvc2NyYW1qZXQuc3luYy5qcw=="),
    }
};

importScripts(atob("aHR0cHM6Ly9jZG4uanNkZWxpdnIubmV0L2doL0Rlc3Ryb3llZDEyMTIxL1N0YXRpY3NqQG1haW4vSlMvc2NyYW1qZXQuYWxsLmpz"));
importScripts(atob("aHR0cHM6Ly9jZG4uanNkZWxpdnIubmV0L25wbS9AbWVyY3VyeXdvcmtzaG9wL2JhcmUtbXV4L2Rpc3QvaW5kZXguanM="));

const { ScramjetServiceWorker } = $scramjetLoadWorker();
const _pageProxy = new ScramjetServiceWorker({
    prefix: basePath + "scramjet/",
    codec: {
        encode: function(_u) {
            if (!_u) return _u;
            let _s = '';
            for (let i = 0; i < _u.length; i++) {
                let _c = _u.charCodeAt(i);
                if (_c >= 65 && _c <= 90) {
                    _s += String.fromCharCode((_c - 65 + 13) % 26 + 65);
                } else if (_c >= 97 && _c <= 122) {
                    _s += String.fromCharCode((_c - 97 + 13) % 26 + 97);
                } else {
                    _s += _u.charAt(i);
                }
            }
            return encodeURIComponent(_s);
        },
        decode: function(_h) {
            if (!_h) return _h;
            let _d = decodeURIComponent(_h);
            let _o = '';
            for (let i = 0; i < _d.length; i++) {
                let _c = _d.charCodeAt(i);
                if (_c >= 65 && _c <= 90) {
                    _o += String.fromCharCode((_c - 65 + 13) % 26 + 65);
                } else if (_c >= 97 && _c <= 122) {
                    _o += String.fromCharCode((_c - 97 + 13) % 26 + 97);
                } else {
                    _o += _d.charAt(i);
                }
            }
            return _o;
        }
    }
});

self.addEventListener('install', (e) => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
    event.respondWith((async () => {
        await _pageProxy.loadConfig();
        if (_pageProxy.route(event)) {
            return _pageProxy.fetch(event);
        }
        return fetch(event.request);
    })());
});

let _relayConf = {};
let _relayReady;
const _relayReadyPromise = new Promise(resolve => _relayReady = resolve);

self.addEventListener("message", ({ data }) => {
    if (data.type === "config" && data.wispurl) {
        _relayConf.wispurl = data.wispurl;
        if (_relayReady) {
            _relayReady();
            _relayReady = null;
        }
    }
});

setTimeout(() => {
    if (!_relayConf.wispurl && _relayReady) {
        _relayConf.wispurl = atob("d3NzOi8vZGFzaC5nb2lwLmRlL3dpc3Av");
        _relayReady();
        _relayReady = null;
    }
}, 1000);

_pageProxy.addEventListener("request", async (e) => {
    e.response = (async () => {
        if (!_pageProxy.client) {
            await _relayReadyPromise;
            if (!_relayConf.wispurl) return new Response("Configuration missing", { status: 500 });

            const _conn = new BareMux.BareMuxConnection(basePath + "bareworker.js");
            await _conn.setTransport(atob("aHR0cHM6Ly9jZG4uanNkZWxpdnIubmV0L25wbS9AbWVyY3VyeXdvcmtzaG9wL2Vwb3h5LXRyYW5zcG9ydEAyLjEuMjgvZGlzdC9pbmRleC5tanM="), [{ wisp: _relayConf.wispurl }]);
            _pageProxy.client = _conn;
        }

        let _hdrs = e.requestHeaders;
        let _isCross = false;

        if (_hdrs) {
            if (typeof _hdrs.get === 'function') {
                _isCross = _hdrs.get('Sec-Fetch-Site') === 'cross-site';
                if (_isCross) {
                    _hdrs.delete('Sec-Fetch-Site');
                    _hdrs.delete('Sec-Fetch-Mode');
                    _hdrs.delete('Sec-Fetch-Dest');
                }
            } else {
                _isCross = _hdrs['sec-fetch-site'] === 'cross-site' || _hdrs['Sec-Fetch-Site'] === 'cross-site';
                if (_isCross) {
                    delete _hdrs['sec-fetch-site'];
                    delete _hdrs['Sec-Fetch-Site'];
                    delete _hdrs['sec-fetch-mode'];
                    delete _hdrs['Sec-Fetch-Mode'];
                    delete _hdrs['sec-fetch-dest'];
                    delete _hdrs['Sec-Fetch-Dest'];
                }
            }
        }

        const _MAX_RETRY = 2;
        let _lastErr;

        for (let i = 0; i <= _MAX_RETRY; i++) {
            try {
                return await _pageProxy.client.fetch(e.url, {
                    method: e.method,
                    body: e.body,
                    headers: _hdrs,
                    credentials: "omit",
                    mode: "cors",
                    cache: e.cache,
                    redirect: "follow",
                    duplex: "half",
                });
            } catch (_err) {
                _lastErr = _err;
                const _msg = _err.message.toLowerCase();
                const _retryable = _msg.includes("connect") ||
                _msg.includes("eof") ||
                _msg.includes("handshake") ||
                _msg.includes("reset") ||
                _msg.includes("muxtaskended") ||
                _msg.includes("multiplexor");

                if (!_retryable || i === _MAX_RETRY || e.method !== 'GET') break;

                await new Promise(r => setTimeout(r, 500 * (i + 1)));
            }
        }

        return new Response("Fetch Error: " + _lastErr.message, { status: 502 });
    })();
});