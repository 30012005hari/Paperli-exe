const fs = require('fs');
const { execSync } = require('child_process');

let raw = fs.readFileSync('renderer.js', 'utf-8');
let c = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
const lines = c.split('\n');

const startIdx = lines.findIndex(l => l.includes('async function initTerminal'));
let endIdx = startIdx + 1;
while (endIdx < lines.length) {
    if (lines[endIdx].match(/^(async function|function) [a-zA-Z]/) && endIdx > startIdx + 5) break;
    endIdx++;
}
console.log(`Replacing initTerminal: lines ${startIdx + 1} to ${endIdx} (${endIdx - startIdx} lines)`);

const cleanFunc = [
    'async function initTerminal() {',
    "    var container = document.getElementById('terminal-container');",
    "    if (!container) return;",
    "    if (state.terminal) { try { state.fitAddon && state.fitAddon.fit(); } catch(e){} return; }",
    "    if (typeof Terminal === 'undefined') { console.error('xterm not loaded'); return; }",
    "    if (typeof FitAddon === 'undefined') { console.error('FitAddon not loaded'); return; }",
    '    state.terminal = new Terminal({',
    "        fontFamily: \"Consolas, 'Courier New', monospace\",",
    '        fontSize: 13,',
    '        lineHeight: 1.2,',
    '        cursorBlink: true,',
    '        cursorStyle: \'block\',',
    '        scrollback: 10000,',
    '        theme: {',
    "            background: '#1e1e1e', foreground: '#d4d4d4', cursor: '#aeafad',",
    "            black: '#1e1e1e', red: '#f44747', green: '#6a9955', yellow: '#d7ba7d',",
    "            blue: '#569cd6', magenta: '#c586c0', cyan: '#4ec9b0', white: '#d4d4d4',",
    "            brightBlack: '#808080', brightRed: '#f44747', brightGreen: '#b5cea8',",
    "            brightYellow: '#dcdcaa', brightBlue: '#9cdcfe', brightMagenta: '#c586c0',",
    "            brightCyan: '#4ec9b0', brightWhite: '#ffffff',",
    '        },',
    '    });',
    '    state.fitAddon = new FitAddon.FitAddon();',
    '    state.terminal.loadAddon(state.fitAddon);',
    '    state.terminal.open(container);',
    "    state.terminal.writeln('\\x1b[33mStarting PowerShell...\\x1b[0m');",
    '    await new Promise(function(r){ setTimeout(r, 200); });',
    '    try { state.fitAddon.fit(); } catch(e) {}',
    '    var cols = Math.max(state.terminal.cols, 80);',
    '    var rows = Math.max(state.terminal.rows, 24);',
    '    var ok = false;',
    '    try { ok = await window.electronAPI.createTerminal(cols, rows); } catch(e) {',
    "        state.terminal.writeln('\\x1b[31mFailed: ' + e.message + '\\x1b[0m'); return;",
    '    }',
    '    if (!ok) {',
    "        state.terminal.writeln('\\x1b[31mShell failed to start\\x1b[0m'); return;",
    '    }',
    '    state.terminalReady = true;',
    '    state.terminal.onData(function(d) { window.electronAPI.sendTerminalInput(d); });',
    '    window.electronAPI.onTerminalData(function(d) { state.terminal.write(d); });',
    '    window.electronAPI.onTerminalExit(function(code) {',
    "        state.terminal.writeln('\\r\\n\\x1b[33mShell exited (' + code + ')\\x1b[0m');",
    '        state.terminalReady = false;',
    '    });',
    '    state.terminal.onResize(function(s) { window.electronAPI.resizeTerminal(s.cols, s.rows); });',
    '    if (state.rootPath) window.electronAPI.setCwd(state.rootPath);',
    '    new ResizeObserver(function(){ try { state.fitAddon && state.fitAddon.fit(); } catch(e){} }).observe(container);',
    '    state.terminal.focus();',
    '}',
    ''
];

const merged = [...lines.slice(0, startIdx), ...cleanFunc, ...lines.slice(endIdx)];
fs.writeFileSync('renderer.js', merged.join('\r\n'), 'utf-8');
console.log('Written. Total lines:', merged.length);

try {
    execSync('node --check renderer.js', { stdio: 'pipe' });
    console.log('SYNTAX OK');
} catch (e) { console.error('ERROR:', e.stderr?.toString()); }
