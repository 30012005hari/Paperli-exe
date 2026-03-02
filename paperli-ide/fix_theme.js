const fs = require('fs');
const { execSync } = require('child_process');

let c = fs.readFileSync('renderer.js', 'utf-8');

// Replace the Terminal constructor options to match VS Code's terminal exactly
const oldTheme = `state.terminal = new Terminal({
        fontFamily: "'Consolas', 'Courier New', monospace",
        fontSize: 13, lineHeight: 1.4, cursorBlink: true, cursorStyle: 'bar',
        scrollback: 5000,
        allowProposedApi: true,
        theme: {
            background: '#1e1e1e', foreground: '#cccccc', cursor: '#ffffff',
            selectionBackground: '#264f78',
        },
    });`;

const newTheme = `state.terminal = new Terminal({
        fontFamily: "'Cascadia Code', 'Cascadia Mono', Menlo, 'Courier New', monospace",
        fontSize: 13, lineHeight: 1.2, cursorBlink: true, cursorStyle: 'block',
        scrollback: 10000,
        allowProposedApi: true,
        windowsMode: true,
        convertEol: true,
        theme: {
            background: '#0c0c0c',
            foreground: '#cccccc',
            cursor: '#ffffff',
            cursorAccent: '#000000',
            selectionBackground: '#264f78',
            selectionForeground: '#ffffff',
            black: '#0c0c0c',
            brightBlack: '#767676',
            red: '#c50f1f',
            brightRed: '#e74856',
            green: '#13a10e',
            brightGreen: '#16c60c',
            yellow: '#c19c00',
            brightYellow: '#f9f1a5',
            blue: '#0037da',
            brightBlue: '#3b78ff',
            magenta: '#881798',
            brightMagenta: '#b4009e',
            cyan: '#3a96dd',
            brightCyan: '#61d6d6',
            white: '#cccccc',
            brightWhite: '#f2f2f2',
        },
    });`;

if (c.includes(oldTheme)) {
    c = c.replace(oldTheme, newTheme);
    console.log('✓ Updated xterm theme to VS Code style');
} else {
    console.log('Theme block not found exactly, trying partial match...');
    // Find Terminal constructor and replace just the theme portion
    const termStart = c.indexOf("state.terminal = new Terminal({");
    const termEnd = c.indexOf("});", termStart) + 3;
    if (termStart !== -1) {
        const oldBlock = c.slice(termStart, termEnd);
        console.log('Found block:', oldBlock.substring(0, 100));
        c = c.slice(0, termStart) + newTheme + c.slice(termEnd);
        console.log('✓ Replaced Terminal constructor');
    }
}

// Also update the terminal panel CSS style directly in renderer.js if there's inline styling
// and ensure the terminal container has proper height

fs.writeFileSync('renderer.js', c, 'utf-8');

try {
    execSync('node --check renderer.js', { stdio: 'pipe' });
    console.log('✓ SYNTAX OK');
} catch (e) { console.error('ERROR:', e.stderr?.toString()); }
