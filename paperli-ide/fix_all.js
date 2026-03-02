const fs = require('fs');

// ── 1. Fix index.html ──────────────────────────────────────────────────────
let html = fs.readFileSync('index.html', 'utf-8');

// Add settings button to activity bar (before the spacer)
html = html.replace(
    `    <div class="activity-spacer"></div>
    <button class="activity-btn" id="btn-open-folder" title="Open Folder">`,
    `    <button class="activity-btn" data-panel="settings" title="Settings">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>
      </svg>
    </button>
    <div class="activity-spacer"></div>
    <button class="activity-btn" id="btn-open-folder" title="Open Folder">`
);

// Add settings sidebar panel (after search panel closing </div>)
const settingsPanel = `
    <!-- Settings Panel Sidebar -->
    <div id="settings-panel" class="sidebar-panel" data-panel-id="settings" style="display:none;">
      <div class="sidebar-header">
        <span class="sidebar-title">SETTINGS</span>
      </div>
      <div class="research-content">
        <div class="research-section">
          <div class="section-label">AI PROVIDER</div>
          <div class="config-group">
            <label class="config-label">Gemini API Key</label>
            <input type="password" id="gemini-key-input" class="config-input" placeholder="AIza...">
          </div>
          <div class="config-group">
            <label class="config-label">Default Model</label>
            <select id="settings-model" class="config-input" style="height:32px;">
              <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
              <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
              <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
              <option value="gemini-1.5-flash">Gemini 1.5 Flash</option>
            </select>
          </div>
        </div>
        <div class="research-section">
          <div class="section-label">EDITOR</div>
          <div class="config-group" style="display:flex;align-items:center;justify-content:space-between;">
            <label class="config-label" style="margin:0;">Word Wrap</label>
            <input type="checkbox" id="settings-wordwrap" style="width:auto;">
          </div>
          <div class="config-group" style="display:flex;align-items:center;justify-content:space-between;">
            <label class="config-label" style="margin:0;">Minimap</label>
            <input type="checkbox" id="settings-minimap" checked style="width:auto;">
          </div>
          <div class="config-group">
            <label class="config-label">Font Size</label>
            <input type="number" id="settings-fontsize" class="config-input" value="14" min="10" max="28">
          </div>
        </div>
        <div class="research-section">
          <div class="section-label">TERMINAL</div>
          <div class="config-group">
            <label class="config-label">Shell</label>
            <select id="settings-shell" class="config-input" style="height:32px;">
              <option value="powershell">PowerShell</option>
              <option value="cmd">Command Prompt</option>
            </select>
          </div>
        </div>
      </div>
    </div>
`;

// Insert after search panel
html = html.replace(
    `    <!-- Research Panel Sidebar -->`,
    settingsPanel + `\n    <!-- Research Panel Sidebar -->`
);

// Also remove duplicate gemini-key-input from research panel (keep only settings one)
html = html.replace(
    `          <!-- Gemini Key - in Settings -->
          <div class="config-group" id="gemini-key-group" style="display:none;">
            <label class="config-label">Gemini API Key</label>
            <input type="password" id="gemini-key-input" class="config-input" placeholder="AIza...">
          </div>`,
    `          <!-- Gemini Key - now in Settings panel -->`
);
// Remove the duplicate from research section bottom
html = html.replace(
    `              <input type="password" id="gemini-key-input" class="config-input" placeholder="AIza...">`,
    `              <input type="password" id="gemini-key-input-research" class="config-input" placeholder="AIza...">`
);

fs.writeFileSync('index.html', html, 'utf-8');
console.log('HTML updated OK');

// ── 2. Fix renderer.js ─────────────────────────────────────────────────────
let js = fs.readFileSync('renderer.js', 'utf-8');

// Fix initOpenFolderButtons - add ALL button IDs
js = js.replace(
    `function initOpenFolderButtons() {
    document.getElementById('btn-open-folder')?.addEventListener('click', openFolder);
    document.getElementById('btn-open-folder-empty')?.addEventListener('click', openFolder);
    document.getElementById('btn-open-folder-welcome')?.addEventListener('click', openFolder);
}`,
    `function initOpenFolderButtons() {
    // Wire all possible open-folder buttons
    ['btn-open-folder','btn-open-folder-2','btn-open-folder-3',
     'btn-open-folder-empty','btn-open-folder-welcome'].forEach(id => {
        document.getElementById(id)?.addEventListener('click', openFolder);
    });
}`
);

// Fix openFolder - clean bulletproof version
js = js.replace(
    `async function openFolder() {
    const folderPath = await window.electronAPI.openFolder();
    if (!folderPath) return;
    state.rootPath = folderPath;
    document.getElementById('titlebar-path').textContent = folderPath;
    document.getElementById('sidebar').style.display = 'flex';
    document.querySelectorAll('.sidebar-panel').forEach(p => p.style.display = 'none');
    document.getElementById('sidebar').style.display = 'flex';
    document.getElementById('welcome-screen')?.style && (document.getElementById('welcome-screen').style.display = 'none');
    await renderFileTree(folderPath);
    // Set terminal cwd if ready
    if (state.terminalReady) {
        window.electronAPI.shellInput(\`cd "\${folderPath}"\\n\`);
    }
}`,
    `async function openFolder() {
    try {
        const folderPath = await window.electronAPI.openFolder();
        if (!folderPath) return;
        state.rootPath = folderPath;

        // Show explorer sidebar
        showPanel('explorer');

        // Hide welcome view
        const welcome = document.getElementById('welcome-view');
        if (welcome) welcome.style.display = 'none';

        // Update title
        const titleEl = document.getElementById('titlebar-path');
        if (titleEl) titleEl.textContent = folderPath;

        await renderFileTree(folderPath);

        if (state.terminalReady) {
            window.electronAPI.shellInput('cd "' + folderPath + '"\\n');
        }
    } catch(err) {
        console.error('openFolder error:', err);
    }
}`
);

// Add showPanel helper (utility used by openFolder and AI control)
if (!js.includes('function showPanel(')) {
    js = js.replace(
        'function initOpenFolderButtons() {',
        `// Show a named sidebar panel, hide others
function showPanel(panelId) {
    document.querySelectorAll('.sidebar-panel').forEach(p => {
        p.style.display = (p.dataset.panelId === panelId) ? 'flex' : 'none';
    });
    document.querySelectorAll('.activity-btn[data-panel]').forEach(b => {
        b.classList.toggle('active', b.dataset.panel === panelId);
    });
}

function initOpenFolderButtons() {`
    );
}

// Fix initActivityBar to use showPanel
js = js.replace(
    `function initActivityBar() {
    document.querySelectorAll('.activity-btn[data-panel]').forEach(btn => {
        btn.addEventListener('click', () => {
            const panel = btn.dataset.panel;

            // Toggle sidebar panels
            document.querySelectorAll('.sidebar-panel').forEach(p => p.style.display = 'none');
            if (panel === 'explorer') {
                document.getElementById('sidebar').style.display = 'flex';
            } else if (panel === 'research') {
                document.getElementById('research-panel').style.display = 'flex';
            } else if (panel === 'write') {
                document.getElementById('write-panel').style.display = 'flex';
            } else if (panel === 'ai') {
                toggleAIPanel();
            }

            document.querySelectorAll('.activity-btn[data-panel]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });
}`,
    `function initActivityBar() {
    document.querySelectorAll('.activity-btn[data-panel]').forEach(btn => {
        btn.addEventListener('click', () => {
            const panel = btn.dataset.panel;
            if (panel === 'ai') { toggleAIPanel(); return; }
            showPanel(panel);
        });
    });
    // Settings panel live updates
    document.getElementById('settings-wordwrap')?.addEventListener('change', (e) => {
        state.editor?.updateOptions({ wordWrap: e.target.checked ? 'on' : 'off' });
    });
    document.getElementById('settings-minimap')?.addEventListener('change', (e) => {
        state.editor?.updateOptions({ minimap: { enabled: e.target.checked } });
    });
    document.getElementById('settings-fontsize')?.addEventListener('change', (e) => {
        state.editor?.updateOptions({ fontSize: parseInt(e.target.value) || 14 });
    });
    document.getElementById('gemini-key-input')?.addEventListener('input', (e) => {
        state.geminiKey = e.target.value.trim();
    });
}`
);

// ── AI App Control ─────────────────────────────────────────────────────────
// Find sendAIMessage and add command detection before sending to AI
const aiCommandCode = `
// ── AI App Commands ────────────────────────────────────────────────────────
function tryHandleAppCommand(msg) {
    const m = msg.toLowerCase().trim();
    if (m.includes('open settings') || m.includes('show settings') || m === 'settings') {
        showPanel('settings'); addAIChatMessage('Opened Settings panel.', 'assistant'); return true;
    }
    if (m.includes('open folder') || m.includes('open project')) {
        openFolder(); addAIChatMessage('Opening folder picker...', 'assistant'); return true;
    }
    if ((m.includes('open') || m.includes('show')) && m.includes('terminal')) {
        const tp = document.getElementById('terminal-panel');
        if (tp && tp.classList.contains('collapsed')) toggleTerminal();
        addAIChatMessage('Terminal is open.', 'assistant'); return true;
    }
    if ((m.includes('open') || m.includes('show')) && m.includes('explorer')) {
        showPanel('explorer'); addAIChatMessage('Opened Explorer.', 'assistant'); return true;
    }
    if ((m.includes('open') || m.includes('show')) && m.includes('research')) {
        showPanel('research'); addAIChatMessage('Opened Research panel.', 'assistant'); return true;
    }
    if ((m.includes('close') || m.includes('hide')) && m.includes('terminal')) {
        const tp = document.getElementById('terminal-panel');
        if (tp && !tp.classList.contains('collapsed')) toggleTerminal();
        addAIChatMessage('Terminal closed.', 'assistant'); return true;
    }
    if (m.includes('go live') || m.includes('start server') || m.includes('live server')) {
        document.getElementById('tb-golive')?.click();
        addAIChatMessage('Starting Go Live server...', 'assistant'); return true;
    }
    if (m.includes('run file') || m.includes('run code') || m === 'run') {
        document.getElementById('tb-run')?.click();
        addAIChatMessage('Running current file...', 'assistant'); return true;
    }
    return false;
}
`;

if (!js.includes('tryHandleAppCommand')) {
    js = js.replace('let _aiAbortController = null;', aiCommandCode + '\nlet _aiAbortController = null;');
}

// Hook into sendAIMessage to check commands first
js = js.replace(
    `async function sendAIMessage() {
    const input = document.getElementById('ai-input');
    const msg = input.value.trim(); if (!msg) return;
    addAIChatMessage(msg, 'user'); input.value = '';

    // Abort any previous request`,
    `async function sendAIMessage() {
    const input = document.getElementById('ai-input');
    const msg = input.value.trim(); if (!msg) return;
    addAIChatMessage(msg, 'user'); input.value = '';

    // Check for app control commands first
    if (tryHandleAppCommand(msg)) return;

    // Abort any previous request`
);

fs.writeFileSync('renderer.js', js, 'utf-8');
console.log('renderer.js updated OK');
console.log('Lines:', js.split('\n').length);
