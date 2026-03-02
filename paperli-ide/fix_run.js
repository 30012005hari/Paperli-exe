const fs = require('fs');
let c = fs.readFileSync('renderer.js', 'utf-8');
const eol = '\r\n';

// Split on CRLF lines, fixing the mixed-EOL file
// We'll replace lines 88-119 (0-indexed: 87-118)
const lines = c.split('\n').map(l => l.replace(/\r$/, ''));

// Verify we're looking at the right block
console.log('Lines 88-119:');
for (let i = 87; i <= 118; i++) process.stdout.write((i + 1) + ': ' + lines[i] + '\n');

const before = lines.slice(0, 87);
const after = lines.slice(118);

const newBlock = [
    '    // Run Button Logic',
    "    document.getElementById('tb-run')?.addEventListener('click', async () => {",
    "        if (!state.activeFile) { console.warn('Run: no file open'); return; }",
    '        await saveActiveFile();',
    "        const termPanel = document.getElementById('terminal-panel');",
    "        if (termPanel && termPanel.classList.contains('collapsed')) { toggleTerminal(); }",
    '        await ensureTerminalReady();',
    "        const ext = state.activeFile.split('.').pop().toLowerCase();",
    "        const fileName = state.activeFile.split(/[\\/\\\\]/).pop();",
    "        const fileDir = state.activeFile.substring(0, state.activeFile.length - fileName.length - 1);",
    "        let cmd = '';",
    "        switch (ext) {",
    "            case 'py':   cmd = 'python \"' + fileName + '\"'; break;",
    "            case 'js':   cmd = 'node \"' + fileName + '\"'; break;",
    "            case 'ts':   cmd = 'npx ts-node \"' + fileName + '\"'; break;",
    "            case 'sh':   cmd = 'bash \"' + fileName + '\"'; break;",
    "            case 'bat':  cmd = '\"' + fileName + '\"'; break;",
    "            case 'ps1':  cmd = '.\\\\' + fileName; break;",
    "            case 'rb':   cmd = 'ruby \"' + fileName + '\"'; break;",
    "            case 'go':   cmd = 'go run \"' + fileName + '\"'; break;",
    "            case 'java': cmd = 'javac \"' + fileName + '\" && java \"' + fileName.replace('.java','') + '\"'; break;",
    "            case 'html': if (window.electronAPI && window.electronAPI.revealInExplorer) window.electronAPI.revealInExplorer(state.activeFile); return;",
    "            default: cmd = 'echo No built-in runner for .' + ext;",
    '        }',
    '        if (fileDir) {',
    "            window.electronAPI.sendTerminalInput('cd \"' + fileDir + '\"\\r');",
    "            setTimeout(() => window.electronAPI.sendTerminalInput(cmd + '\\r'), 400);",
    '        } else {',
    "            window.electronAPI.sendTerminalInput(cmd + '\\r');",
    '        }',
    '    });',
    '}'
];

const merged = [...before, ...newBlock, ...after];
fs.writeFileSync('renderer.js', merged.join(eol), 'utf-8');
console.log('\nDone! File rewritten with CRLF. Total lines: ' + merged.length);
