const fs = require('fs');
const { execSync } = require('child_process');

let raw = fs.readFileSync('renderer.js', 'utf-8');

// Normalize all line endings first
let c = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
const lines = c.split('\n');

// Find and replace the entire initTerminal function
const startIdx = lines.findIndex(l => l.trim() === 'async function initTerminal() {');
const endIdx = lines.findIndex((l, i) => i > startIdx + 5 && l.trim() === '}' &&
    lines[i - 1] && lines[i - 1].includes('observe(container)'));

console.log(`initTerminal: lines ${startIdx + 1} to ${endIdx + 1}`);

if (startIdx === -1 || endIdx === -1) {
    console.error('Could not find initTerminal!');
    // Try alternate end marker
    const alt = lines.findIndex((l, i) => i > startIdx && l.includes('setup complete'));
    console.log('Alt end:', alt);
    process.exit(1);
}

const before = lines.slice(0, startIdx);
const after = lines.slice(endIdx + 1);

// Clean, minimal initTerminal with only VALID xterm 5.3.0 options
const newFunc = `async function initTerminal() {
    console.log('[Terminal] initTerminal called');
    const container = document.getElementById('terminal-container');
    if (!container) { console.error('[Terminal] container not found'); return; }
    if (state.terminal) { try { state.fitAddon?.fit(); } catch(e) {} return; }
    if (typeof Terminal === 'undefined') { 
        console.error('[Terminal] xterm.js not loaded');
        return; 
    }

    // VS Code-identical colors (only VALID xterm 5.3.0 options)
    state.terminal = new Terminal({
        fontFamily: "'Cascadia Code', Consolas, 'Courier New', monospace",
        fontSize: 13,
        lineHeight: 1.2,
        cursorBlink: true,
        cursorStyle: 'block',
        scrollback: 10000,
        theme: {
            background: '#1e1e1e',
            foreground: '#d4d4d4',
            cursor: '#aeafad',
            black: '#1e1e1e',
            red: '#f44747',
            green: '#6a9955',
            yellow: '#d7ba7d',
            blue: '#569cd6',
            magenta: '#c586c0',
            cyan: '#4ec9b0',
            white: '#d4d4d4',
            brightBlack: '#808080',
            brightRed: '#f44747',
            brightGreen: '#b5cea8',
            brightYellow: '#dcdcaa',
            brightBlue: '#9cdcfe',
            brightMagenta: '#c586c0',
            brightCyan: '#4ec9b0',
            brightWhite: '#ffffff',
        },
    });

    state.fitAddon = new FitAddon.FitAddon();
    state.terminal.loadAddon(state.fitAddon);
    state.terminal.open(container);
    state.terminal.writeln('\\x1b[33mStarting PowerShell...\\x1b[0m');

    await new Promise(function(r) { setTimeout(r, 200); });
    try { state.fitAddon.fit(); } catch(e) { console.warn('fit error:', e); }

    var cols = Math.max(state.terminal.cols || 0, 80);
    var rows = Math.max(state.terminal.rows || 0, 24);
    console.log('[Terminal] Spawning PTY cols=' + cols + ' rows=' + rows);

    var ok = false;
    try { ok = await window.electronAPI.createTerminal(cols, rows); }
    catch(e) { state.terminal.writeln('\\x1b[31mError: ' + e.message + '\\x1b[0m'); return; }

    if (!ok) {
        state.terminal.writeln('\\x1b[31m? shell failed to start\\x1b[0m');
        return;
    }

    state.terminalReady = true;
    state.terminal.onData(function(data) { window.electronAPI.sendTerminalInput(data); });
    window.electronAPI.onTerminalData(function(data) { state.terminal.write(data); });
    window.electronAPI.onTerminalExit(function(code) {
        state.terminal.writeln('\\r\\n\\x1b[33mProcess exited (' + code + ')\\x1b[0m');
        state.terminalReady = false;
    });
    state.terminal.onResize(function(s) { window.electronAPI.resizeTerminal(s.cols, s.rows); });
    if (state.rootPath) window.electronAPI.setCwd(state.rootPath);
    new ResizeObserver(function() { try { state.fitAddon && state.fitAddon.fit(); } catch(e) {} }).observe(container);
    state.terminal.focus();
    console.log('[Terminal] ready!');
}`;

const merged = [...before, ...newFunc.split('\n'), ...after];
const result = merged.join('\r\n');
fs.writeFileSync('renderer.js', result, 'utf-8');
console.log('Written. Lines:', merged.length);

try {
    execSync('node --check renderer.js', { stdio: 'pipe' });
    console.log('✓ SYNTAX OK');
} catch (e) {
    console.error('SYNTAX ERROR:', e.stderr?.toString());
}
