import re

# ══════════════════════════════════════════════════════
# Fix renderer.js - replace initActivityBar
# ══════════════════════════════════════════════════════
with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Find initActivityBar function boundaries
start = js.find('function initActivityBar()')
if start == -1:
    print('ERROR: initActivityBar not found')
else:
    # Find the closing } of the function by counting braces
    depth = 0
    end = start
    for i in range(start, len(js)):
        if js[i] == '{': depth += 1
        elif js[i] == '}':
            depth -= 1
            if depth == 0:
                end = i + 1
                break

    old_fn = js[start:end]
    new_fn = """function showPanel(panelId) {
    var panelMap = {
        explorer: 'sidebar',
        research: 'research-panel',
        write: 'write-panel',
        search: 'search-panel',
        settings: 'settings-panel',
    };
    document.querySelectorAll('.sidebar-panel').forEach(function(p) { p.style.display = 'none'; });
    var targetId = panelMap[panelId];
    if (targetId) {
        var el = document.getElementById(targetId);
        if (el) el.style.display = 'flex';
    }
    document.querySelectorAll('.activity-btn[data-panel]').forEach(function(b) { b.classList.remove('active'); });
    var active = document.querySelector('.activity-btn[data-panel="' + panelId + '"]');
    if (active) active.classList.add('active');
}

function initActivityBar() {
    document.querySelectorAll('.activity-btn[data-panel]').forEach(function(btn) {
        btn.addEventListener('click', function() {
            var panel = btn.dataset.panel;
            if (panel === 'ai') { toggleAIPanel(); return; }
            showPanel(panel);
        });
    });
    document.getElementById('settings-wordwrap') && document.getElementById('settings-wordwrap').addEventListener('change', function(e) {
        if (state.editor) state.editor.updateOptions({ wordWrap: e.target.checked ? 'on' : 'off' });
    });
    document.getElementById('settings-minimap') && document.getElementById('settings-minimap').addEventListener('change', function(e) {
        if (state.editor) state.editor.updateOptions({ minimap: { enabled: e.target.checked } });
    });
    document.getElementById('settings-fontsize') && document.getElementById('settings-fontsize').addEventListener('input', function(e) {
        if (state.editor) state.editor.updateOptions({ fontSize: parseInt(e.target.value) || 14 });
    });
    document.getElementById('gemini-key-input') && document.getElementById('gemini-key-input').addEventListener('input', function(e) {
        state.geminiKey = e.target.value.trim();
    });
}"""

    js = js[:start] + new_fn + js[end:]
    print('initActivityBar replaced, length:', len(old_fn), '->', len(new_fn))

# Add tryHandleAppCommand if missing
if 'tryHandleAppCommand' not in js:
    cmd_code = """
// ═══════════════════════════════════════════════════
// AI APP COMMAND HANDLER
// ═══════════════════════════════════════════════════
function tryHandleAppCommand(msg) {
    var m = msg.toLowerCase().trim();
    if (m.length > 40) return false; // only short commands
    if (/open.{0,10}setting|show.{0,10}setting|^setting/.test(m)) {
        showPanel('settings');
        addAIChatMessage('\\u2705 Opened Settings.', 'assistant'); return true;
    }
    if (/open.{0,10}folder|open.{0,10}project/.test(m)) {
        openFolder();
        addAIChatMessage('\\u2705 Opening folder picker...', 'assistant'); return true;
    }
    if (/(open|show).{0,8}terminal/.test(m)) {
        var tp = document.getElementById('terminal-panel');
        if (tp && tp.classList.contains('collapsed')) toggleTerminal();
        addAIChatMessage('\\u2705 Terminal opened.', 'assistant'); return true;
    }
    if (/(close|hide).{0,8}terminal/.test(m)) {
        var tp2 = document.getElementById('terminal-panel');
        if (tp2 && !tp2.classList.contains('collapsed')) toggleTerminal();
        addAIChatMessage('\\u2705 Terminal closed.', 'assistant'); return true;
    }
    if (/(open|show).{0,8}explorer/.test(m)) {
        showPanel('explorer');
        addAIChatMessage('\\u2705 Opened Explorer.', 'assistant'); return true;
    }
    if (/(open|show).{0,8}research/.test(m)) {
        showPanel('research');
        addAIChatMessage('\\u2705 Opened Research panel.', 'assistant'); return true;
    }
    if (/go.?live|start.{0,8}server/.test(m)) {
        var gl = document.getElementById('tb-golive');
        if (gl) gl.click();
        addAIChatMessage('\\u2705 Starting Go Live...', 'assistant'); return true;
    }
    if (/^run( (file|code))?$/.test(m)) {
        var rb = document.getElementById('tb-run');
        if (rb) rb.click();
        addAIChatMessage('\\u2705 Running file...', 'assistant'); return true;
    }
    return false;
}

"""
    # Insert before sendAIMessage
    idx = js.find('async function sendAIMessage()')
    if idx != -1:
        # Go back to find let _aiAbortController or sendAIMessage directly
        js = js[:idx] + cmd_code + js[idx:]
        print('tryHandleAppCommand added before sendAIMessage')
    else:
        print('WARNING: sendAIMessage not found')

# Hook tryHandleAppCommand into sendAIMessage
if "tryHandleAppCommand(msg)" not in js:
    # Find the first addAIChatMessage call in sendAIMessage context
    hook_target = "addAIChatMessage(msg, 'user'); input.value = '';"
    if hook_target in js:
        js = js.replace(
            hook_target,
            hook_target + "\n    if (tryHandleAppCommand(msg)) return;",
            1  # only first occurrence
        )
        print('Hook added to sendAIMessage')
    else:
        print('WARNING: hook target not found')

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

print('renderer.js OK')
print('showPanel:', 'function showPanel' in js)
print('tryHandleAppCommand:', 'tryHandleAppCommand' in js)
print('hook:', 'tryHandleAppCommand(msg)' in js)

# ══════════════════════════════════════════════════════
# Fix index.html - add settings panel
# ══════════════════════════════════════════════════════
with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

if 'id="settings-panel"' not in html:
    settings_panel = '''
    <!-- Settings Panel -->
    <div id="settings-panel" class="sidebar-panel" style="display:none;flex-direction:column;">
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
'''
    # Insert just before the Main Layout comment
    html = html.replace(
        '  <!-- \u2554\u2550\u2550\u2550 Main Layout',
        settings_panel + '  <!-- \u2554\u2550\u2550\u2550 Main Layout'
    )
    # fallback: insert before main-layout div
    if 'id="settings-panel"' not in html:
        html = html.replace('<div id="main-layout">', settings_panel + '<div id="main-layout">')
    
    print('settings-panel added:', 'id="settings-panel"' in html)
else:
    print('settings-panel already present')

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(html)

print('index.html OK')
