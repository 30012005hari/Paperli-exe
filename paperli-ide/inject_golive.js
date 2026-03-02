const fs = require('fs');
const code = fs.readFileSync('renderer.js', 'utf-8');
const lines = code.split('\n');

// Find the closing brace of initToolbar at line 114 (0-indexed: 113)
// We insert the Go Live handler just before line 114
const goLiveCode = `
    // ── Go Live ────────────────────────────────────────────────────────────
    let _livePort = null;
    document.getElementById('tb-golive')?.addEventListener('click', async () => {
        const btn = document.getElementById('tb-golive');
        const label = btn && btn.querySelector('span');
        if (_livePort) {
            window.electronAPI.shellInput('\\x03');
            _livePort = null;
            if (btn) btn.style.color = '#f0a500';
            if (label) label.textContent = 'Go Live';
            return;
        }
        const cwd = state.rootPath || null;
        const port = 5500 + Math.floor(Math.random() * 500);
        const termPanel = document.getElementById('terminal-panel');
        if (termPanel && termPanel.classList.contains('collapsed')) toggleTerminal();
        await new Promise(r => setTimeout(r, 500));
        if (cwd) window.electronAPI.shellInput('cd "' + cwd + '"\\n');
        setTimeout(() => { window.electronAPI.shellInput('python -m http.server ' + port + '\\n'); }, 400);
        setTimeout(async () => {
            try { await window.electronAPI.shellRun('start http://localhost:' + port, cwd); } catch(e) {}
            _livePort = port;
            if (btn) btn.style.color = '#6a9955';
            if (label) label.textContent = 'Live :' + port;
        }, 2000);
    });
`;

// Insert before the closing } of initToolbar (line 114, 0-indexed 113)
const insertAt = 113; // 0-indexed line 113 = line 114 in 1-indexed
lines.splice(insertAt, 0, goLiveCode);

fs.writeFileSync('renderer.js', lines.join('\n'), 'utf-8');
console.log('Go Live handler inserted at line', insertAt + 1);
