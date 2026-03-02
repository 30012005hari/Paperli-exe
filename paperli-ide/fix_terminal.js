const fs = require('fs');
const { execSync } = require('child_process');

let content = fs.readFileSync('renderer.js', 'utf-8');
const eol = content.includes('\r\n') ? '\r\n' : '\n';

// Replace initTerminal with a bullet-proof version that logs everything
const startMarker = 'async function initTerminal() {';
const endMarker = 'new ResizeObserver(() => { try { state.fitAddon?.fit(); } catch(e) {} }).observe(container);';

let start = content.indexOf(startMarker);
let end = content.indexOf(endMarker, start);
if (start === -1 || end === -1) {
    // fallback: find by the simpler original marker
    const endMarker2 = 'new ResizeObserver(() => state.fitAddon?.fit()).observe(container);';
    end = content.indexOf(endMarker2, start);
    if (end === -1) { console.error('Cannot find initTerminal end!'); process.exit(1); }
    end += endMarker2.length + 1; // +1 for the closing }
} else {
    end += endMarker.length;
    // find the closing }
    let closeIdx = content.indexOf('\n}', end);
    if (closeIdx !== -1) end = closeIdx + 2;
}

console.log('Replacing initTerminal at lines ~' + content.slice(0, start).split('\n').length);

const newFunc = `async function initTerminal() {
    console.log('[Terminal] initTerminal called');
    const container = document.getElementById('terminal-container');
    if (!container) { console.error('[Terminal] terminal-container not found!'); return; }
    if (state.terminal) { 
        console.log('[Terminal] already initialized, just fitting');
        try { state.fitAddon?.fit(); } catch(e) {}
        return; 
    }
    if (typeof Terminal === 'undefined') { 
        console.error('[Terminal] xterm.js Terminal not loaded! Check CDN links.'); 
        return; 
    }
    state.terminal = new Terminal({
        fontFamily: "'Consolas', 'Courier New', monospace",
        fontSize: 13, lineHeight: 1.4, cursorBlink: true, cursorStyle: 'bar',
        scrollback: 5000,
        allowProposedApi: true,
        theme: {
            background: '#1e1e1e', foreground: '#cccccc', cursor: '#ffffff',
            selectionBackground: '#264f78',
        },
    });
    console.log('[Terminal] Terminal created, cols=' + state.terminal.cols + ' rows=' + state.terminal.rows);
    try {
        state.fitAddon = new FitAddon.FitAddon();
        state.terminal.loadAddon(state.fitAddon);
    } catch(e) { console.error('[Terminal] FitAddon error:', e.message); }
    state.terminal.open(container);
    state.terminal.writeln('\\x1b[33mInitializing terminal...\\x1b[0m');
    await new Promise(function(r) { setTimeout(r, 150); });
    try { state.fitAddon?.fit(); } catch(e) { console.warn('[Terminal] fit error:', e); }
    var cols = state.terminal.cols || 120;
    var rows = state.terminal.rows || 30;
    console.log('[Terminal] After fit: cols=' + cols + ' rows=' + rows);
    var ok;
    try {
        ok = await window.electronAPI.createTerminal(cols, rows);
    } catch(e) { 
        console.error('[Terminal] createTerminal threw:', e);
        state.terminal.writeln('\\x1b[31mError: ' + e.message + '\\x1b[0m');
        return;
    }
    console.log('[Terminal] createTerminal returned:', ok);
    if (!ok) {
        state.terminal.writeln('\\x1b[31m⚠ node-pty failed. Try: npm install node-pty in the paperli-ide folder.\\x1b[0m');
        return;
    }
    state.terminalReady = true;
    state.terminal.writeln('\\x1b[32m✓ Shell ready\\x1b[0m');
    state.terminal.onData(function(data) { window.electronAPI.sendTerminalInput(data); });
    window.electronAPI.onTerminalData(function(data) { state.terminal.write(data); });
    window.electronAPI.onTerminalExit(function(code) {
        state.terminal.writeln('\\r\\n\\x1b[31mProcess exited (' + code + ')\\x1b[0m');
        state.terminalReady = false;
    });
    state.terminal.onResize(function(sz) { window.electronAPI.resizeTerminal(sz.cols, sz.rows); });
    if (state.rootPath) window.electronAPI.setCwd(state.rootPath);
    new ResizeObserver(function() { try { state.fitAddon?.fit(); } catch(e) {} }).observe(container);
    console.log('[Terminal] setup complete!');
}
`;

content = content.slice(0, start) + newFunc + content.slice(end);
fs.writeFileSync('renderer.js', content, 'utf-8');

try {
    execSync('node --check renderer.js', { stdio: 'pipe' });
    console.log('✓ SYNTAX OK');
} catch (e) {
    console.error('SYNTAX ERROR:', e.stderr?.toString());
}
