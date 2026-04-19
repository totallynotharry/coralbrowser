const state = {
  tabs: [],
  activeTabId: null,
  tabCounter: 0,
  groupedMode: false
};

const mdRender = (text) => text
  .replace(/^### (.*$)/gim, '<h3>$1</h3>')
  .replace(/^## (.*$)/gim, '<h2>$1</h2>')
  .replace(/^# (.*$)/gim, '<h1>$1</h1>')
  .replace(/\*\*(.*)\*\*/gim, '<b>$1</b>')
  .replace(/\*(.*)\*/gim, '<i>$1</i>')
  .replace(/\n$/gim, '<br />');

const refs = {
  tabList: document.getElementById('tabList'),
  webviews: document.getElementById('webviews'),
  urlInput: document.getElementById('urlInput'),
  notesPanel: document.getElementById('notesPanel'),
  notesInput: document.getElementById('notesInput'),
  notesPreview: document.getElementById('notesPreview'),
  summaryOutput: document.getElementById('summaryOutput')
};

function normalizeUrl(input) {
  if (!input) return 'https://duckduckgo.com';
  if (input.startsWith('http://') || input.startsWith('https://')) return input;
  if (input.includes('.') && !input.includes(' ')) return `https://${input}`;
  return `https://duckduckgo.com/?q=${encodeURIComponent(input)}`;
}

function addTab(initialUrl = 'https://duckduckgo.com') {
  const id = `tab-${++state.tabCounter}`;
  const tab = { id, title: 'New Tab', url: normalizeUrl(initialUrl), group: state.groupedMode ? 'Group A' : 'Ungrouped' };
  state.tabs.push(tab);

  const tabEl = document.createElement('li');
  tabEl.id = `${id}-item`;
  tabEl.innerText = `[${tab.group}] ${tab.title}`;
  tabEl.addEventListener('click', () => activateTab(id));
  refs.tabList.append(tabEl);

  const webview = document.createElement('webview');
  webview.id = `${id}-view`;
  webview.src = tab.url;
  webview.setAttribute('partition', 'persist:coral');
  webview.setAttribute('allowpopups', 'true');
  webview.setAttribute('useragent', 'Coral/1.0');
  webview.addEventListener('page-title-updated', (event) => {
    tab.title = event.title;
    tabEl.innerText = `[${tab.group}] ${tab.title.slice(0, 40)}`;
  });
  webview.addEventListener('did-navigate', () => {
    tab.url = webview.getURL();
    if (state.activeTabId === id) refs.urlInput.value = tab.url;
  });

  refs.webviews.append(webview);
  activateTab(id);
}

function activateTab(id) {
  state.activeTabId = id;
  for (const tab of state.tabs) {
    const webview = document.getElementById(`${tab.id}-view`);
    const item = document.getElementById(`${tab.id}-item`);
    const active = tab.id === id;
    webview.classList.toggle('active', active);
    item.classList.toggle('active', active);
  }
  const activeTab = state.tabs.find((t) => t.id === id);
  refs.urlInput.value = activeTab?.url || '';
}

function getActiveWebview() {
  if (!state.activeTabId) return null;
  return document.getElementById(`${state.activeTabId}-view`);
}

async function runSummarizer() {
  const provider = document.getElementById('summaryProvider').value;
  const endpoint = document.getElementById('summaryEndpoint').value;
  const model = document.getElementById('summaryModel').value;
  const prompt = document.getElementById('summaryPrompt').value;

  refs.summaryOutput.textContent = 'Summarizing...';

  try {
    let body;
    if (provider === 'ollama') {
      body = { model, prompt: `Summarize this in bullet points:\n${prompt}`, stream: false };
    } else {
      body = { model, prompt: `Summarize this in bullet points:\n${prompt}` };
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const json = await response.json();
    refs.summaryOutput.textContent = json.response || json.output_text || json.completion || JSON.stringify(json, null, 2);
  } catch (error) {
    refs.summaryOutput.textContent = `Summary failed: ${error.message}`;
  }
}

async function setWallpaper() {
  const file = await window.coral.selectFile([
    { name: 'Media', extensions: ['png', 'jpg', 'jpeg', 'webp', 'mp4', 'webm', 'mov'] }
  ]);

  if (!file) return;
  const app = document.getElementById('app');

  document.querySelectorAll('.wallpaper-layer').forEach((el) => el.remove());

  const source = `file://${file}`;

  if (file.endsWith('.mp4') || file.endsWith('.webm') || file.endsWith('.mov')) {
    const video = document.createElement('video');
    video.src = source;
    video.className = 'wallpaper-layer';
    video.autoplay = true;
    video.loop = true;
    video.muted = true;
    app.append(video);
  } else {
    const img = document.createElement('img');
    img.src = source;
    img.className = 'wallpaper-layer';
    app.append(img);
  }

  await window.coral.setSetting('wallpaper', file);
}

async function loadSettings() {
  const settings = await window.coral.getSettings();
  const app = document.getElementById('app');

  document.getElementById('themeSelect').value = settings.theme;
  document.getElementById('accentPicker').value = settings.accentColor;
  app.className = `theme-${settings.theme}`;
  app.style.setProperty('--accent', settings.accentColor);

  if (settings.wallpaper) {
    document.querySelectorAll('.wallpaper-layer').forEach((el) => el.remove());
    const source = `file://${settings.wallpaper}`;
    if (settings.wallpaper.endsWith('.mp4') || settings.wallpaper.endsWith('.webm') || settings.wallpaper.endsWith('.mov')) {
      const video = document.createElement('video');
      video.src = source;
      video.className = 'wallpaper-layer';
      video.autoplay = true;
      video.loop = true;
      video.muted = true;
      app.append(video);
    } else {
      const img = document.createElement('img');
      img.src = source;
      img.className = 'wallpaper-layer';
      app.append(img);
    }
  }
}

async function takeScreenshot() {
  const webview = getActiveWebview();
  if (!webview) return;

  let dataUrl = '';
  try {
    const image = await webview.capturePage();
    dataUrl = image.toDataURL();
  } catch {
    dataUrl = '';
  }

  if (!dataUrl) {
    alert('Could not capture screenshot for this page.');
    return;
  }
  await window.coral.saveScreenshot(dataUrl);
}

async function downloadVideo() {
  const current = refs.urlInput.value;
  const hint = [
    'Coral uses yt-dlp for major sites (YouTube, TikTok, etc.).',
    'Install yt-dlp and run:',
    `yt-dlp "${current}"`
  ].join('\n');
  alert(hint);
}

function bindUi() {
  document.getElementById('newTabBtn').addEventListener('click', () => addTab());
  document.getElementById('groupTabBtn').addEventListener('click', () => {
    state.groupedMode = !state.groupedMode;
    document.getElementById('groupTabBtn').textContent = state.groupedMode ? 'Ungroup' : 'Group';
  });
  document.getElementById('goBtn').addEventListener('click', () => {
    const webview = getActiveWebview();
    if (!webview) return;
    webview.loadURL(normalizeUrl(refs.urlInput.value));
  });
  document.getElementById('backBtn').addEventListener('click', () => getActiveWebview()?.goBack());
  document.getElementById('forwardBtn').addEventListener('click', () => getActiveWebview()?.goForward());
  document.getElementById('refreshBtn').addEventListener('click', () => getActiveWebview()?.reload());

  document.getElementById('toggleNotesBtn').addEventListener('click', () => refs.notesPanel.classList.toggle('hidden'));
  refs.notesInput.addEventListener('input', () => {
    localStorage.setItem('coral-notes', refs.notesInput.value);
    refs.notesPreview.innerHTML = mdRender(refs.notesInput.value);
  });

  document.getElementById('runSummaryBtn').addEventListener('click', runSummarizer);
  document.getElementById('setWallpaperBtn').addEventListener('click', setWallpaper);
  document.getElementById('takeShotBtn').addEventListener('click', takeScreenshot);
  document.getElementById('downloadBtn').addEventListener('click', downloadVideo);

  document.getElementById('pipBtn').addEventListener('click', async () => {
    const webview = getActiveWebview();
    if (!webview) return;
    await webview.executeJavaScript(`
      (() => {
        const video = document.querySelector('video');
        if (video && document.pictureInPictureEnabled) {
          video.requestPictureInPicture();
        }
      })();
    `);
  });

  document.getElementById('themeSelect').addEventListener('change', async (event) => {
    const theme = event.target.value;
    const app = document.getElementById('app');
    app.className = `theme-${theme}`;
    await window.coral.setSetting('theme', theme);
  });

  document.getElementById('accentPicker').addEventListener('change', async (event) => {
    const color = event.target.value;
    document.getElementById('app').style.setProperty('--accent', color);
    await window.coral.setSetting('accentColor', color);
  });

  refs.notesInput.value = localStorage.getItem('coral-notes') || '';
  refs.notesPreview.innerHTML = mdRender(refs.notesInput.value);
}

bindUi();
loadSettings();
addTab();
