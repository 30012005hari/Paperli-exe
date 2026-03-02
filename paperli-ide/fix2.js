const fs = require('fs');

// Fix 1: Add settings button to index.html
let html = fs.readFileSync('index.html', 'utf-8');
const lines = html.split('\n');

// Find the spacer line
const spacerIdx = lines.findIndex(l => l.includes('class="activity-spacer"'));
if (spacerIdx !== -1) {
    const settingsBtn = `    <button class="activity-btn" data-panel="settings" title="Settings">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <circle cx="12" cy="12" r="3"/>
        <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>
      </svg>
    </button>`;
    lines.splice(spacerIdx, 0, settingsBtn);
    console.log('Settings button inserted before spacer at line', spacerIdx + 1);
} else {
    console.log('ERROR: spacer not found!');
}

// Add settings panel after search panel
const settingsPanel = `
    <!-- Settings Panel -->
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
      </div>
    </div>
`;

// Find the Research Panel comment and insert settings panel before it
const researchIdx = lines.findIndex(l => l.includes('Research Panel Sidebar') || l.includes('id="research-panel"'));
if (researchIdx !== -1) {
    // Go back to find the start of the comment block
    let insertAt = researchIdx;
    // Look a couple lines back for comment
    for (let i = researchIdx; i >= Math.max(0, researchIdx - 3); i--) {
        if (lines[i].trim().startsWith('<!--') || lines[i].trim() === '') {
            insertAt = i;
            break;
        }
    }
    lines.splice(insertAt, 0, settingsPanel);
    console.log('Settings panel inserted before research panel at line', insertAt + 1);
} else {
    console.log('ERROR: research panel not found!');
}

fs.writeFileSync('index.html', lines.join('\n'), 'utf-8');
console.log('HTML done');

// Fix 2: Add AI command handler to renderer.js
let js = fs.readFileSync('renderer.js', 'utf-8');

// Add showPanel if not present
if (!js.includes('function showPanel(')) {
    // Find initOpenFolderButtons and insert showPanel before it
    js = js.replace(
        '// ═══════════════════════════════════════════════════════════════════════════\n// OPEN FOLDER',
        `// ═══════════════════════════════════════════════════════════════════════════
// PANEL NAVIGATION
// ═══════════════════════════════════════════════════════════════════════════
function showPanel(panelId) {
    document.querySelectorAll('.sidebar-panel').forEach(p => {
        p.style.display = (p.dataset.panelId === panelId) ? 'flex' : 'none';
    });
    document.querySelectorAll('.activity-btn[data-panel]').forEach(b => {
        b.classList.toggle('active', b.dataset.panel === panelId);
    });
}

// ═══════════════════════════════════════════════════════════════════════════
// OPEN FOLDER`
    );
    console.log('showPanel added:', js.includes('function showPanel('));
}

// Add tryHandleAppCommand if not present
if (!js.includes('tryHandleAppCommand')) {
    const cmdCode = `
// ═══════════════════════════════════════════════════════════════════════════
// AI APP COMMAND HANDLER
// ═══════════════════════════════════════════════════════════════════════════
function tryHandleAppCommand(msg) {
    const m = msg.toLowerCase().trim();
    if (/open.{0,10}setting|show.{0,10}setting|setting/.test(m) && m.length < 30) {
        showPanel('settings');
        addAIChatMessage('✅ Opened Settings panel.', 'assistant'); return true;
    }
    if (/open.{0,10}folder|open.{0,10}project/.test(m) && m.length < 30) {
        openFolder();
        addAIChatMessage('✅ Opening folder picker...', 'assistant'); return true;
    }
    if (/(open|show).{0,10}terminal/.test(m) && m.length < 30) {
        const tp = document.getElementById('terminal-panel');
        if (tp && tp.classList.contains('collapsed')) toggleTerminal();
        addAIChatMessage('✅ Terminal is open.', 'assistant'); return true;
    }
    if (/(close|hide).{0,10}terminal/.test(m) && m.length < 30) {
        const tp = document.getElementById('terminal-panel');
        if (tp && !tp.classList.contains('collapsed')) toggleTerminal();
        addAIChatMessage('✅ Terminal closed.', 'assistant'); return true;
    }
    if (/(open|show).{0,10}explorer/.test(m) && m.length < 30) {
        showPanel('explorer');
        addAIChatMessage('✅ Opened Explorer.', 'assistant'); return true;
    }
    if (/(open|show).{0,10}research/.test(m) && m.length < 30) {
        showPanel('research');
        addAIChatMessage('✅ Opened Research panel.', 'assistant'); return true;
    }
    if (/go.?live|start.{0,10}server|live.{0,10}server/.test(m) && m.length < 30) {
        document.getElementById('tb-golive')?.click();
        addAIChatMessage('✅ Starting Go Live server...', 'assistant'); return true;
    }
    if (/^run( file| code)?$/.test(m)) {
        document.getElementById('tb-run')?.click();
        addAIChatMessage('✅ Running current file...', 'assistant'); return true;
    }
    return false;
}

`;
    // Insert before sendAIMessage
    js = js.replace('let _aiAbortController = null;', cmdCode + 'let _aiAbortController = null;');
    console.log('tryHandleAppCommand added:', js.includes('tryHandleAppCommand'));
}

// Hook into sendAIMessage
if (!js.includes('tryHandleAppCommand(msg)')) {
    js = js.replace(
        "    addAIChatMessage(msg, 'user'); input.value = '';\n\n    // Abort any previous request",
        "    addAIChatMessage(msg, 'user'); input.value = '';\n\n    // Check for app control commands first\n    if (tryHandleAppCommand(msg)) return;\n\n    // Abort any previous request"
    );
    console.log('Hook added:', js.includes('tryHandleAppCommand(msg)'));
}

// Fix openFolder to use showPanel
if (js.includes("document.getElementById('sidebar').style.display = 'flex';\n    document.querySelectorAll('.sidebar-panel').forEach(p => p.style.display = 'none')")) {
    js = js.replace(
        "document.getElementById('sidebar').style.display = 'flex';\n    document.querySelectorAll('.sidebar-panel').forEach(p => p.style.display = 'none');\n    document.getElementById('sidebar').style.display = 'flex';\n    document.getElementById('welcome-screen')?.style && (document.getElementById('welcome-screen').style.display = 'none');",
        "showPanel('explorer');\n    document.getElementById('welcome-view') && (document.getElementById('welcome-view').style.display = 'none');"
    );
    console.log('openFolder patched');
}

// Fix initActivityBar to use showPanel  
if (!js.includes("showPanel(panel)") && js.includes("function initActivityBar()")) {
    js = js.replace(
        `        btn.addEventListener('click', () => {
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
        });`,
        `        btn.addEventListener('click', () => {
            const panel = btn.dataset.panel;
            if (panel === 'ai') { toggleAIPanel(); return; }
            showPanel(panel);
        });`
    );
    console.log('initActivityBar patched:', js.includes('showPanel(panel)'));
}

// Add settings live-update handlers in initActivityBar
if (!js.includes('settings-wordwrap') && js.includes('function initActivityBar')) {
    js = js.replace(
        '    });\n}\n\n// ═══════════════════════════════════════════════════════════════════════════\n// RESEARCH PANEL',
        `    });
    // Settings panel live updates
    document.getElementById('settings-wordwrap')?.addEventListener('change', (e) => {
        state.editor?.updateOptions({ wordWrap: e.target.checked ? 'on' : 'off' });
    });
    document.getElementById('settings-minimap')?.addEventListener('change', (e) => {
        state.editor?.updateOptions({ minimap: { enabled: e.target.checked } });
    });
    document.getElementById('settings-fontsize')?.addEventListener('input', (e) => {
        state.editor?.updateOptions({ fontSize: parseInt(e.target.value) || 14 });
    });
    document.getElementById('gemini-key-input')?.addEventListener('input', (e) => {
        state.geminiKey = e.target.value.trim();
    });
}

// ═══════════════════════════════════════════════════════════════════════════
// RESEARCH PANEL`
    );
}

fs.writeFileSync('renderer.js', js, 'utf-8');
console.log('renderer.js done. Lines:', js.split('\n').length);
console.log('showPanel:', js.includes('function showPanel'));
console.log('tryHandleAppCommand:', js.includes('tryHandleAppCommand'));
console.log('hook:', js.includes('tryHandleAppCommand(msg)'));
