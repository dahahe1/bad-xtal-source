const _filterList = ['cG9ybg==', 'Z29yZQ==', 'bnNmdw==', 'cnVsZTM0', 'eHh4', 'cG9ybmh1Yg==', 'eHZpZGVvcw==', 'bnVkZQ==', 'c2V4', 'aGVudGFp', 'ZXJvbWU=', 'cnVsZTM0', 'em9vcGhpbGU=', 'd2F0Y2hwZW9wbGVkaWU=', 'c2VlZ29yZQ==', 'cm9ubmllIG1jbnV0dA==', 'ZnVua3kgdG93biBnb3Jl', 'c2NhdA==', 'ZGljaw==', 'cHVzc3k=', 'Y29jaw==', 'Y2J0'];
const _terms = _filterList.map(w => atob(w));
const _lockDuration = 3;

let basePath = location.pathname.replace(/[^/]*$/, '');
if (!basePath.endsWith('/')) basePath += '/';
const _rPath = basePath + "scramjet/";

function checkLock() {
    let _t = localStorage.getItem('_cfg_lock');
    if (_t) {
        let _left = parseInt(_t) - Date.now();
        if (_left > 0) {
            return Math.ceil(_left / 60000);
        } else {
            localStorage.removeItem('_cfg_lock');
        }
    }
    return 0;
}

function applyLock() {
    localStorage.setItem('_cfg_lock', Date.now() + (_lockDuration * 60000));
}

function scanContent(_txt) {
    if (!_txt) return false;
    let _low = _txt.toLowerCase();
    for (let i = 0; i < _terms.length; i++) {
        if (_low.includes(_terms[i])) return true;
    }
    return false;
}

function showAccessDenied(msg) {
    _tabList.forEach(t => t.frame.frame.classList.add("hidden"));
    document.getElementById("loading").style.display = "none";
    document.getElementById("error").style.display = "flex";
    document.getElementById("error-message").textContent = msg;
}

const _defaultRelay = "wss://anura.pro/";
const _relayList = [
    { name: "Rhw's Relay", url: "wss://wisp.rhw.one/wisp/" },
    { name: "Anura's Relay", url: "wss://anura.pro/" }
];

if (!localStorage.getItem("_cfg_relay")) {
    localStorage.setItem("_cfg_relay", _defaultRelay);
}

if (typeof BareMux === 'undefined') {
    BareMux = { BareMuxConnection: class { constructor() { } setTransport() { } } };
}

let _rCtrl;
let _tabList = [];
let _currentTabId = null;
let _tabCounter = 1;

function encodeRoute(_u) {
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
}

function decodeRoute(_h) {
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

document.addEventListener('DOMContentLoaded', async function () {
    const { ScramjetController } = $scramjetLoadController();

    _rCtrl = new ScramjetController({
        prefix: _rPath,
        codec: {
            encode: encodeRoute,
            decode: decodeRoute
        },
        files: {
            wasm: atob("aHR0cHM6Ly9jZG4uanNkZWxpdnIubmV0L2doL0Rlc3Ryb3llZDEyMTIxL1N0YXRpY3NqQG1haW4vSlMvc2NyYW1qZXQud2FzbS53YXNt"),
            all:  atob("aHR0cHM6Ly9jZG4uanNkZWxpdnIubmV0L2doL0Rlc3Ryb3llZDEyMTIxL1N0YXRpY3NqQG1haW4vSlMvc2NyYW1qZXQuYWxsLmpz"),
            sync: atob("aHR0cHM6Ly9jZG4uanNkZWxpdnIubmV0L2doL0Rlc3Ryb3llZDEyMTIxL1N0YXRpY3NqQG1haW4vSlMvc2NyYW1qZXQuc3luYy5qcw==")
        }
    });

    await _rCtrl.init();

    if ('serviceWorker' in navigator) {
        const _swReg = await navigator.serviceWorker.register(basePath + 'sw.js', { scope: basePath });
        await navigator.serviceWorker.ready;
        const _relayUrl = localStorage.getItem("_cfg_relay") || _defaultRelay;

        const _sw = _swReg.active || navigator.serviceWorker.controller;
        if (_sw) {
            _sw.postMessage({ type: "config", wispurl: _relayUrl });
        }

        if (navigator.serviceWorker.controller && navigator.serviceWorker.controller !== _sw) {
            navigator.serviceWorker.controller.postMessage({ type: "config", wispurl: _relayUrl });
        }

        _swReg.update();

        const _conn = new BareMux.BareMuxConnection(basePath + "bareworker.js");
        await _conn.setTransport(atob("aHR0cHM6Ly9jZG4uanNkZWxpdnIubmV0L25wbS9AbWVyY3VyeXdvcmtzaG9wL2Vwb3h5LXRyYW5zcG9ydEAyLjEuMjgvZGlzdC9pbmRleC5tanM="), [{ wisp: _relayUrl }]);
    }

    await setupBrowserUI();
});

async function setupBrowserUI() {
    const _root = document.getElementById("app");
    _root.innerHTML = `
        <div class="browser-container">
            <div class="flex tabs" id="tabs-container"></div>
            <div class="flex nav">
                <button id="back-btn" title="Back"><i class="fa-solid fa-chevron-left"></i></button>
                <button id="fwd-btn" title="Forward"><i class="fa-solid fa-chevron-right"></i></button>
                <button id="reload-btn" title="Reload"><i class="fa-solid fa-rotate-right"></i></button>
                <div class="address-wrapper">
                    <input class="bar" id="address-bar" autocomplete="off" placeholder="Search or enter URL">
                    <button id="home-btn-nav" title="Home"><i class="fa-solid fa-house"></i></button>
                </div>
                <button id="devtools-btn" title="DevTools"><i class="fa-solid fa-code"></i></button>
                <button id="net-settings-btn" title="Network Settings"><i class="fa-solid fa-gear"></i></button>
            </div>
            <div class="loading-bar-container"><div class="loading-bar" id="loading-bar"></div></div>
            <div class="iframe-container" id="iframe-container">
                <div id="loading" class="message-container" style="display: none;">
                    <div class="message-content">
                        <div class="spinner"></div>
                        <h1 id="loading-title">Connecting</h1>
                        <p id="loading-url">Initializing...</p>
                        <button id="skip-btn">Skip</button>
                    </div>
                </div>
                <div id="error" class="message-container" style="display: none;">
                    <div class="message-content">
                        <h1>Connection Error</h1>
                        <p id="error-message">An error occurred.</p>
                    </div>
                </div>
            </div>
        </div>`;

    document.getElementById('back-btn').onclick = () => currentTab()?.frame.back();
    document.getElementById('fwd-btn').onclick = () => currentTab()?.frame.forward();
    document.getElementById('reload-btn').onclick = () => currentTab()?.frame.reload();
    document.getElementById('home-btn-nav').onclick = () => window.location.href = '../index.html';
    document.getElementById('devtools-btn').onclick = openDebugConsole;
    document.getElementById('net-settings-btn').onclick = openRelayPanel;

    const _skipBtn = document.getElementById('skip-btn');
    if (_skipBtn) {
        _skipBtn.onclick = () => {
            const _tab = currentTab();
            if (_tab) {
                _tab.loading = false;
                setLoadingState(false);
            }
        };
    }

    const _addrBar = document.getElementById('address-bar');
    _addrBar.onkeyup = (e) => { if (e.key === 'Enter') navigateTo(); };
    _addrBar.onfocus = () => _addrBar.select();

    window.addEventListener('message', (e) => {
        if (e.data?.type === 'navigate') navigateTo(e.data.url);
    });

    addTab(true);
    handleDeepLink();
}

function addTab(_makeActive = true) {
    const _frame = _rCtrl.createFrame();
    const _tab = {
        id: _tabCounter++,
        title: "New Tab",
        url: "NT.html",
        frame: _frame,
        loading: false,
        favicon: null,
        skipTimeout: null
    };

    _frame.frame.src = "NT.html";

    _frame.addEventListener("urlchange", (e) => {
        let _url = e.url;
        if (_url.includes(_rPath)) {
            let _enc = _url.split(_rPath)[1];
            _url = decodeRoute(_enc);
        }

        let _locked = checkLock();
        if (_locked > 0) {
            _tab.frame.frame.src = 'about:blank';
            if (_tab.id === _currentTabId) showAccessDenied(`You are locked out for ${_locked} more minute(s) due to a policy violation.`);
            return;
        }

        if (scanContent(_url)) {
            applyLock();
            _tab.frame.frame.src = 'about:blank';
            if (_tab.id === _currentTabId) showAccessDenied(`Access Denied. You have been locked out for ${_lockDuration} minutes due to a policy violation.`);
            return;
        }

        _tab.url = _url;
        _tab.loading = true;

        if (_tab.id === _currentTabId) {
            setLoadingState(true, _tab.url);
        }

        try {
            const _urlObj = new URL(_url);
            _tab.title = _urlObj.hostname;
            _tab.favicon = `https://www.google.com/s2/favicons?domain=${_urlObj.hostname}&sz=32`;
        } catch {
            _tab.title = "Browsing";
            _tab.favicon = null;
        }
        refreshTabBar();
        refreshAddressBar();
        setProgressBar(_tab, 10);

        if (_tab.skipTimeout) clearTimeout(_tab.skipTimeout);
        _tab.skipTimeout = setTimeout(() => {
            if (_tab.loading && _tab.id === _currentTabId) {
                const _skipBtn = document.getElementById('skip-btn');
                if (_skipBtn) _skipBtn.style.display = 'inline-block';
            }
        }, 1000);
    });

    _frame.frame.addEventListener('load', () => {
        _tab.loading = false;
        if (_tab.skipTimeout) clearTimeout(_tab.skipTimeout);

        if (_tab.id === _currentTabId) {
            setLoadingState(false);
        }

        try {
            const _title = _frame.frame.contentWindow.document.title;
            if (_title) _tab.title = _title;
        } catch { }

        if (_frame.frame.contentWindow.location.href.includes('NT.html')) {
            _tab.title = "New Tab";
            _tab.url = "";
            _tab.favicon = null;
        }

        refreshTabBar();
        refreshAddressBar();
        setProgressBar(_tab, 100);
    });

    _tabList.push(_tab);
    document.getElementById("iframe-container").appendChild(_frame.frame);
    if (_makeActive) focusTab(_tab.id);
    return _tab;
}

function setLoadingState(_show, _url = '') {
    let _locked = checkLock();
    if (_locked > 0) return;

    const _loader = document.getElementById("loading");
    const _title = document.getElementById("loading-title");
    const _urlText = document.getElementById("loading-url");
    const _skipBtn = document.getElementById("skip-btn");

    if (_loader) {
        _loader.style.display = _show ? "flex" : "none";
        const _tab = currentTab();
        if (_tab) {
            _tab.frame.frame.classList.toggle('loading', _show);
        }
        if (_show) {
            _title.textContent = "Connecting";
            _urlText.textContent = _url || "Loading content...";
            _skipBtn.style.display = 'none';
        }
    }
}

function focusTab(_tabId) {
    _currentTabId = _tabId;
    const _tab = currentTab();

    let _locked = checkLock();
    if (_locked > 0) {
        showAccessDenied(`You are locked out for ${_locked} more minute(s) due to a policy violation.`);
        refreshTabBar();
        refreshAddressBar();
        return;
    }

    document.getElementById("error").style.display = "none";
    _tabList.forEach(t => t.frame.frame.classList.toggle("hidden", t.id !== _tabId));

    if (_tab) {
        setLoadingState(_tab.loading, _tab.url);
    }

    refreshTabBar();
    refreshAddressBar();
}

function removeTab(_tabId) {
    const _idx = _tabList.findIndex(t => t.id === _tabId);
    if (_idx === -1) return;

    if (_tabList[_idx].skipTimeout) clearTimeout(_tabList[_idx].skipTimeout);
    _tabList[_idx].frame.frame.remove();
    _tabList.splice(_idx, 1);

    if (_currentTabId === _tabId) {
        if (_tabList.length > 0) focusTab(_tabList[Math.max(0, _idx - 1)].id);
        else addTab(true);
    } else {
        refreshTabBar();
    }
}

function refreshTabBar() {
    const _container = document.getElementById("tabs-container");
    _container.innerHTML = "";

    _tabList.forEach(_tab => {
        const _el = document.createElement("div");
        _el.className = `tab ${_tab.id === _currentTabId ? "active" : ""}`;

        let _iconHtml;
        if (_tab.loading) {
            _iconHtml = `<div class="tab-spinner"></div>`;
        } else if (_tab.favicon) {
            _iconHtml = `<img src="${_tab.favicon}" class="tab-favicon" onerror="this.style.display='none'">`;
        } else {
            _iconHtml = ``;
        }

        _el.innerHTML = `
            ${_iconHtml}
            <span class="tab-title">${_tab.title}</span>
            <span class="tab-close">&times;</span>
        `;

        _el.onclick = () => focusTab(_tab.id);
        _el.querySelector(".tab-close").onclick = (e) => { e.stopPropagation(); removeTab(_tab.id); };
        _container.appendChild(_el);
    });

    const _newBtn = document.createElement("button");
    _newBtn.className = "new-tab";
    _newBtn.innerHTML = "<i class='fa-solid fa-plus'></i>";
    _newBtn.onclick = () => addTab(true);
    _container.appendChild(_newBtn);
}

function refreshAddressBar() {
    const _bar = document.getElementById("address-bar");
    const _tab = currentTab();
    if (_bar && _tab) {
        _bar.value = (_tab.url && !_tab.url.includes("NT.html")) ? _tab.url : "";
    }
}

function currentTab() { return _tabList.find(t => t.id === _currentTabId); }

function navigateTo(_url) {
    let _input = _url || document.getElementById("address-bar").value.trim();
    if (!_input) return;

    let _locked = checkLock();
    if (_locked > 0) {
        showAccessDenied(`You are locked out for ${_locked} more minute(s) due to a policy violation.`);
        return;
    }

    if (scanContent(_input)) {
        applyLock();
        showAccessDenied(`Access Denied. You have been locked out for ${_lockDuration} minutes due to a policy violation.`);
        return;
    }

    document.getElementById("error").style.display = "none";
    const _tab = currentTab();

    if (!_input.startsWith('http')) {
        if (_input.includes('.') && !_input.includes(' ')) _input = 'https://' + _input;
        else _input = 'https://duckduckgo.com/?q=' + encodeURIComponent(_input);
    }

    const _encoded = encodeRoute(_input);
    _tab.frame.frame.src = _rPath + _encoded;
}

function setProgressBar(_tab, _pct) {
    if (_tab.id !== _currentTabId) return;
    const _bar = document.getElementById("loading-bar");
    _bar.style.width = _pct + "%";
    _bar.style.opacity = _pct === 100 ? "0" : "1";
    if (_pct === 100) setTimeout(() => { _bar.style.width = "0%"; }, 200);
}

function openRelayPanel() {
    const _modal = document.getElementById('net-settings-panel');
    _modal.classList.remove('hidden');

    document.getElementById('close-net-panel').onclick = () => _modal.classList.add('hidden');
    document.getElementById('save-custom-relay').onclick = saveRelay;

    _modal.onclick = (e) => {
        if (e.target === _modal) _modal.classList.add('hidden');
    };

    renderRelayOptions();
}

function getCustomRelays() {
    try { return JSON.parse(localStorage.getItem('_cfg_custom') || '[]'); }
    catch { return []; }
}

function renderRelayOptions() {
    const _list = document.getElementById('relay-list');
    _list.innerHTML = '';

    const _activeUrl = localStorage.getItem('_cfg_relay') || _defaultRelay;
    const _allRelays = [..._relayList, ...getCustomRelays()];

    _allRelays.forEach((_server, _idx) => {
        const _isActive = _server.url === _activeUrl;
        const _isCustom = _idx >= _relayList.length;

        const _item = document.createElement('div');
        _item.className = `relay-option ${_isActive ? 'active' : ''}`;

        const _delBtn = _isCustom
            ? `<button class="delete-relay-btn" onclick="event.stopPropagation(); removeRelay('${_server.url}')"><i class="fa-solid fa-trash"></i></button>`
            : '';

        _item.innerHTML = `
            <div class="wisp-option-header">
                <div class="wisp-option-name">
                    ${_server.name}
                    ${_isActive ? '<i class="fa-solid fa-check" style="margin-left:8px; font-size: 0.7em; color: var(--accent);"></i>' : ''}
                </div>
                <div class="server-status">
                    <span class="ping-text">...</span>
                    <div class="status-indicator"></div>
                    ${_delBtn}
                </div>
            </div>
            <div class="wisp-option-url">${_server.url}</div>
        `;

        _item.onclick = () => activateRelay(_server.url);
        _list.appendChild(_item);

        pingRelay(_server.url, _item);
    });
}

function saveRelay() {
    const _input = document.getElementById('custom-relay-input');
    const _url = _input.value.trim();

    if (!_url) return;
    if (!_url.startsWith('ws://') && !_url.startsWith('wss://')) {
        if (typeof Notify !== 'undefined') Notify.error('Invalid URL', 'URL must start with wss:// or ws://');
        else alert("URL must start with wss:// or ws://");
        return;
    }

    const _stored = getCustomRelays();
    if (_stored.some(w => w.url === _url) || _relayList.some(w => w.url === _url)) {
        if (typeof Notify !== 'undefined') Notify.warning('Already Exists', 'This server is already in the list.');
        else alert("This server is already in the list.");
        return;
    }

    _stored.push({ name: `Custom ${_stored.length + 1}`, url: _url });
    localStorage.setItem('_cfg_custom', JSON.stringify(_stored));

    if (typeof Notify !== 'undefined') Notify.success('Server Added', 'Custom server has been added.');

    _input.value = '';
    renderRelayOptions();
}

window.removeRelay = function (_urlToDelete) {
    if (!confirm("Remove this server?")) return;

    let _stored = getCustomRelays().filter(w => w.url !== _urlToDelete);
    localStorage.setItem('_cfg_custom', JSON.stringify(_stored));

    if (localStorage.getItem('_cfg_relay') === _urlToDelete) {
        activateRelay(_defaultRelay);
    } else {
        renderRelayOptions();
    }
};

async function pingRelay(_url, _element) {
    const _dot = _element.querySelector('.status-indicator');
    const _text = _element.querySelector('.ping-text');
    const _start = Date.now();

    try {
        const _socket = new WebSocket(_url);

        const _timeout = setTimeout(() => {
            if (_socket.readyState !== WebSocket.OPEN) {
                _socket.close();
                _markOffline();
            }
        }, 3000);

        _socket.onopen = () => {
            clearTimeout(_timeout);
            const _latency = Date.now() - _start;
            _socket.close();

            _dot.classList.add('status-success');
            _text.textContent = `${_latency}ms`;
        };

        _socket.onerror = () => { clearTimeout(_timeout); _markOffline(); };

    } catch { _markOffline(); }

    function _markOffline() {
        _dot.classList.add('status-error');
        _text.textContent = "Offline";

        const _cur = localStorage.getItem('_cfg_relay') || _defaultRelay;
        if (_url === _cur && typeof Notify !== 'undefined') {
            Notify.error('Connection Failed', 'Current server is offline. Try switching servers.');
        }
    }
}

function activateRelay(_url) {
    const _oldUrl = localStorage.getItem('_cfg_relay');
    localStorage.setItem('_cfg_relay', _url);

    if (typeof Notify !== 'undefined' && _oldUrl !== _url) {
        const _name = [..._relayList, ...getCustomRelays()].find(s => s.url === _url)?.name || 'Custom Server';
        Notify.success('Server Changed', `Switching to ${_name}...`);
    }

    if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'config', wispurl: _url });
    }

    setTimeout(() => location.reload(), 600);
}

function openDebugConsole() {
    const _win = currentTab()?.frame.frame.contentWindow;
    if (!_win) return;
    if (_win.eruda) {
        _win.eruda.show();
        return;
    }
    const _script = _win.document.createElement('script');
    _script.src = atob("aHR0cHM6Ly9jZG4uanNkZWxpdnIubmV0L25wbS9lcnVkYQ==");
    _script.onload = () => { _win.eruda.init(); _win.eruda.show(); };
    _win.document.body.appendChild(_script);
}

async function handleDeepLink() {
    if (window.location.hash) {
        const _hash = decodeURIComponent(window.location.hash.substring(1));
        if (_hash) navigateTo(_hash);
        history.replaceState(null, null, location.pathname);
    }
}