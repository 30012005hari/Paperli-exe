const fs = require('fs');
const { execSync } = require('child_process');

let c = fs.readFileSync('renderer.js', 'utf-8');

// Fix 1: Add terminal.focus() after writing "Shell ready"
c = c.replace(
    "state.terminal.writeln('\\x1b[32m✓ Shell ready\\x1b[0m');",
    "state.terminal.writeln('\\x1b[32m✓ Shell ready\\x1b[0m');\n    state.terminal.focus();"
);

// Fix 2: When toggleTerminal opens the panel, also focus the terminal
c = c.replace(
    "if (!state.terminalReady) initTerminal(); else if (state.fitAddon) setTimeout(() => state.fitAddon.fit(), 100);",
    "if (!state.terminalReady) { initTerminal().then(() => state.terminal?.focus()); } else { if (state.fitAddon) setTimeout(() => state.fitAddon.fit(), 100); setTimeout(() => state.terminal?.focus(), 150); }"
);

// Fix 3: Add click-to-focus on terminal container (in initTerminalToggle)
const termToggleMarker = "document.getElementById('btn-toggle-terminal')?.addEventListener('click', toggleTerminal);";
const focusFix = `document.getElementById('terminal-container')?.addEventListener('click', () => state.terminal?.focus());
    document.getElementById('terminal-container')?.addEventListener('mousedown', () => state.terminal?.focus());`;
c = c.replace(termToggleMarker, termToggleMarker + '\n    ' + focusFix);

fs.writeFileSync('renderer.js', c, 'utf-8');

try {
    execSync('node --check renderer.js', { stdio: 'pipe' });
    console.log('✓ SYNTAX OK - terminal focus fix applied');
} catch (e) {
    console.error('SYNTAX ERROR:', e.stderr?.toString());
}
