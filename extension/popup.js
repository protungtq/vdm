const vdmBrowser = typeof browser === 'undefined' ? chrome : browser;

const DEFAULTS = { enabled: true, minSizeKB: 512 };
const $ = (id) => document.getElementById(id);

$('pairing').addEventListener('click', () => vdmBrowser.runtime.openOptionsPage());

(async () => {
  const cfg = { ...DEFAULTS, ...(await vdmBrowser.storage.local.get(DEFAULTS)) };
  $('enabled').checked = cfg.enabled;
  $('minSize').value = String(cfg.minSizeKB);
  $('enabled').addEventListener('change', (e) => vdmBrowser.storage.local.set({ enabled: e.target.checked }));
  $('minSize').addEventListener('change', (e) => vdmBrowser.storage.local.set({ minSizeKB: Number(e.target.value) }));

  const st = await vdmBrowser.runtime.sendMessage({ type: 'status' });
  const el = $('status');
  if (st && st.app) {
    el.className = 'status ok';
    $('statusText').textContent = st.enabled ? `Connected · v${st.version}` : 'Connected · integration is off in the app';
  } else {
    el.className = 'status bad';
    $('statusText').textContent = 'App not running — downloads stay in the browser';
  }
  // ---- videos found on this tab
  const [tab] = await vdmBrowser.tabs.query({ active: true, currentWindow: true });
  // the in-page button can be turned off for one website (it sometimes covers that site's own controls)
  let host = '';
  try {
    host = tab && /^https?:/i.test(tab.url || '') ? new URL(tab.url).hostname : '';
  } catch {
    /* no page */
  }
  if (host) {
    const { hiddenSites = [] } = await vdmBrowser.storage.local.get({ hiddenSites: [] });
    $('siteRow').hidden = false;
    $('siteRow').title = host; // shown only as a tooltip
    $('siteBtn').checked = !hiddenSites.includes(host);
    $('siteBtn').addEventListener('change', async (e) => {
      const { hiddenSites: now = [] } = await vdmBrowser.storage.local.get({ hiddenSites: [] });
      const rest = now.filter((h) => h !== host);
      await vdmBrowser.storage.local.set({ hiddenSites: e.target.checked ? rest : [...rest, host].slice(-500) });
    });
  }
  const found = tab ? (await vdmBrowser.runtime.sendMessage({ type: 'tab-media', tabId: tab.id })) || [] : [];
  $('vCount').textContent = String(found.length);
  const mb = (n) => (n > 0 ? (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`) : '');
  const name = (u) => {
    try {
      return decodeURIComponent(new URL(u).pathname.split('/').pop()) || new URL(u).hostname;
    } catch {
      return u;
    }
  };
  for (const v of found) {
    const row = document.createElement('div');
    row.className = 'v-item';
    row.title = v.url;
    const kind = document.createElement('span');
    kind.className = 'v-kind';
    kind.classList.add(v.kind);
    kind.textContent = v.kind.toUpperCase();
    const filename = document.createElement('span');
    filename.className = 'v-name';
    filename.textContent = name(v.url);
    const size = document.createElement('span');
    size.className = 'v-size';
    size.textContent = mb(v.size);
    row.append(kind, filename, size);
    row.addEventListener('click', async () => {
      await vdmBrowser.runtime.sendMessage({ type: 'grab-tab', tabId: tab.id, preferred: v });
      window.close();
    });
    $('vList').append(row);
  }
  $('grabVideo').addEventListener('click', async () => {
    $('grabVideo').textContent = 'Sending…';
    const ok = tab && (await vdmBrowser.runtime.sendMessage({ type: 'grab-tab', tabId: tab.id }));
    if (ok) window.close();
    else $('grabVideo').textContent = 'VDM isn’t running';
  });

  $('grab').addEventListener('click', async () => {
    $('grab').textContent = 'Sending…';
    await vdmBrowser.runtime.sendMessage({ type: 'grab' });
    window.close();
  });
})();
