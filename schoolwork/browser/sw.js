const swPath = self.location.pathname;
const basePath = swPath.substring(0, swPath.lastIndexOf('/') + 1);
self.basePath = self.basePath || basePath;

self.$scramjet = {
    files: {
        wasm: "https://cdn.jsdelivr.net/gh/Destroyed12121/Staticsj@main/JS/scramjet.wasm.wasm",
        sync: "https://cdn.jsdelivr.net/gh/Destroyed12121/Staticsj@main/JS/scramjet.sync.js",
    }
};

importScripts("https://cdn.jsdelivr.net/gh/Destroyed12121/Staticsj@main/JS/scramjet.all.js");
importScripts("https://cdn.jsdelivr.net/npm/@mercuryworkshop/bare-mux/dist/index.js");

const { ScramjetServiceWorker } = $scramjetLoadWorker();
const scramjet = new ScramjetServiceWorker({
    prefix: basePath + "scramjet/",
    codec: {
        encode: function(theurl) {
            if (!theurl) return theurl;
            let thescrambled = '';
            for (let i = 0; i < theurl.length; i++) {
                let thecharcode = theurl.charCodeAt(i);
                if (thecharcode >= 65 && thecharcode <= 90) {
                    thescrambled += String.fromCharCode((thecharcode - 65 + 13) % 26 + 65);
                } else if (thecharcode >= 97 && thecharcode <= 122) {
                    thescrambled += String.fromCharCode((thecharcode - 97 + 13) % 26 + 97);
                } else {
                    thescrambled += theurl.charAt(i);
                }
            }
            return encodeURIComponent(thescrambled);
        },
        decode: function(thehiddenurl) {
            if (!thehiddenurl) return thehiddenurl;
            let thedecoded = decodeURIComponent(thehiddenurl);
            let theoriginal = '';
            for (let i = 0; i < thedecoded.length; i++) {
                let thecharcode = thedecoded.charCodeAt(i);
                if (thecharcode >= 65 && thecharcode <= 90) {
                    theoriginal += String.fromCharCode((thecharcode - 65 + 13) % 26 + 65);
                } else if (thecharcode >= 97 && thecharcode <= 122) {
                    theoriginal += String.fromCharCode((thecharcode - 97 + 13) % 26 + 97);
                } else {
                    theoriginal += thedecoded.charAt(i);
                }
            }
            return theoriginal;
        }
    }
});

self.addEventListener('install', (e) => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
    event.respondWith((async () => {
        await scramjet.loadConfig();
        if (scramjet.route(event)) {
            return scramjet.fetch(event);
        }
        return fetch(event.request);
    })());
});

let wispConfig = {};
let resolveConfigReady;
const configReadyPromise = new Promise(resolve => resolveConfigReady = resolve);

self.addEventListener("message", ({ data }) => {
    if (data.type === "config" && data.wispurl) {
        wispConfig.wispurl = data.wispurl;
        if (resolveConfigReady) {
            resolveConfigReady();
            resolveConfigReady = null;
        }
    }
});

setTimeout(() => {
    if (!wispConfig.wispurl && resolveConfigReady) {
        wispConfig.wispurl = "wss://dash.goip.de/wisp/";
        resolveConfigReady();
        resolveConfigReady = null;
    }
}, 1000);

scramjet.addEventListener("request", async (e) => {
    e.response = (async () => {
        if (!scramjet.client) {
            await configReadyPromise;
            if (!wispConfig.wispurl) return new Response("WISP URL missing", { status: 500 });

            const connection = new BareMux.BareMuxConnection(basePath + "bareworker.js");
            await connection.setTransport("https://cdn.jsdelivr.net/npm/@mercuryworkshop/epoxy-transport@2.1.28/dist/index.mjs", [{ wisp: wispConfig.wispurl }]);
            scramjet.client = connection;
        }
        
        let headersToUse = e.requestHeaders;
        let isCrossSite = false;

        if (headersToUse) {
            if (typeof headersToUse.get === 'function') {
                isCrossSite = headersToUse.get('Sec-Fetch-Site') === 'cross-site';
                if (isCrossSite) {
                    headersToUse.delete('Sec-Fetch-Site');
                    headersToUse.delete('Sec-Fetch-Mode');
                    headersToUse.delete('Sec-Fetch-Dest');
                }
            } else {
                isCrossSite = headersToUse['sec-fetch-site'] === 'cross-site' || headersToUse['Sec-Fetch-Site'] === 'cross-site';
                if (isCrossSite) {
                    delete headersToUse['sec-fetch-site'];
                    delete headersToUse['Sec-Fetch-Site'];
                    delete headersToUse['sec-fetch-mode'];
                    delete headersToUse['Sec-Fetch-Mode'];
                    delete headersToUse['sec-fetch-dest'];
                    delete headersToUse['Sec-Fetch-Dest'];
                }
            }
        }

        const MAX_RETRIES = 2;
        let lastErr;

        for (let i = 0; i <= MAX_RETRIES; i++) {
            try {
                return await scramjet.client.fetch(e.url, {
                    method: e.method,
                    body: e.body,
                    headers: headersToUse,
                    credentials: "omit",
                    mode: "cors",
                    cache: e.cache,
                    redirect: "follow",
                    duplex: "half",
                });
            } catch (err) {
                lastErr = err;
                const errMsg = err.message.toLowerCase();
                const isRetryable = errMsg.includes("connect") ||
                errMsg.includes("eof") ||
                errMsg.includes("handshake") ||
                errMsg.includes("reset") ||
                errMsg.includes("muxtaskended") ||  
                errMsg.includes("multiplexor");     

                if (!isRetryable || i === MAX_RETRIES || e.method !== 'GET') break;

                await new Promise(r => setTimeout(r, 500 * (i + 1)));
            }
        }

        return new Response("Scramjet Fetch Error: " + lastErr.message, { status: 502 });
    })();
});