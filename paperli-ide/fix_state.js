const fs = require('fs');
let code = fs.readFileSync('renderer.js', 'utf-8');

// Fix 1: The state object has garbage on lines 27-29 - replace from lastDeployResult to closing };
// Current bad: "    lastDeployResult: null,\n    setTimeout(() => { splash.style.display = 'none'; }, 2500);\n    }\n}"
// Should be: "    lastDeployResult: null,\n    activeAnalysisTab: 'explanation',\n};"
code = code.replace(
    "    lastDeployResult: null,\r\n    setTimeout(() => { splash.style.display = 'none'; }, 2500);\r\n    }\r\n}",
    "    lastDeployResult: null,\n    activeAnalysisTab: 'explanation',\n};"
);
// Also try LF only version
code = code.replace(
    "    lastDeployResult: null,\n    setTimeout(() => { splash.style.display = 'none'; }, 2500);\n    }\n}",
    "    lastDeployResult: null,\n    activeAnalysisTab: 'explanation',\n};"
);

// Fix 2: Add back the INITIALIZATION section - it should come right after the state object closing };
const initBlock = `

// ═══════════════════════════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
    initSplash();
    initWindowControls();
    initActivityBar();
    initOpenFolderButtons();
    initTerminalToggle();
    initAIPanel();
    initResizeHandles();
    initKeyboardShortcuts();
    initMonaco();
    initResearchPanel();
    initWritePanel();
    initMermaid();
    initToolbar();
    initMenuBar();
    initContextMenu();
    initSearchPanel();
    checkBackendPeriodically();

    // Settings toggle
    document.getElementById('settings-toggle')?.addEventListener('click', () => {
        const content = document.getElementById('settings-content');
        const chevron = document.getElementById('settings-chevron');
        if (!content) return;
        const open = content.style.display !== 'none';
        content.style.display = open ? 'none' : 'block';
        if (chevron) chevron.style.transform = open ? '' : 'rotate(180deg)';
    });
    // Sync API key to state
    document.getElementById('gemini-key-input')?.addEventListener('input', (e) => {
        state.geminiKey = e.target.value.trim();
    });
});

function initSplash() {
    const splash = document.getElementById('splash-overlay');
    if (splash) {
        setTimeout(() => { splash.style.opacity = '0'; }, 2000);
        setTimeout(() => { splash.style.display = 'none'; }, 2500);
    }
}
`;

// Check if DOMContentLoaded is already in the file
if (!code.includes('DOMContentLoaded')) {
    // Insert after state object closing
    code = code.replace(
        "    activeAnalysisTab: 'explanation',\n};",
        "    activeAnalysisTab: 'explanation',\n};" + initBlock
    );
    console.log('Added DOMContentLoaded block');
} else {
    console.log('DOMContentLoaded already present');
}

fs.writeFileSync('renderer.js', code, 'utf-8');
console.log('Fix applied. Line count:', code.split('\n').length);

// Verify
const fixed = fs.readFileSync('renderer.js', 'utf-8');
const lines = fixed.split('\n');
lines.slice(24, 35).forEach((l, i) => console.log((i + 25) + ': ' + l));
