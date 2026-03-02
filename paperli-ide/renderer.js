/**
 * Paperli IDE — Renderer Process (Full Featured)
 * Monaco Editor, File Explorer, Terminal, AI Chat,
 * PDF Upload, 10-Tab Analysis, Mermaid Diagrams, Splash Screen.
 */

const API_BASE = 'http://127.0.0.1:8321';

// ═══════════════════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════════════════
const state = {
    rootPath: null,
    openFiles: new Map(),
    activeFile: null,
    editor: null,
    terminal: null,
    fitAddon: null,
    terminalReady: false,
    aiProvider: 'gemini',
    selectedModel: 'gemini-2.5-flash',
    geminiKey: '',
    backendReady: false,
    currentPaperId: null,
    currentAnalysis: null,
    lastDeployResult: null,
    activeAnalysisTab: 'explanation',
};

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


function initMermaid() {
    if (typeof mermaid !== 'undefined') {
        mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'loose' });
    }
}

function initToolbar() {
    document.getElementById('tb-undo')?.addEventListener('click', () => state.editor?.trigger('toolbar', 'undo', null));
    document.getElementById('tb-redo')?.addEventListener('click', () => state.editor?.trigger('toolbar', 'redo', null));
    document.getElementById('tb-find')?.addEventListener('click', () => state.editor?.trigger('toolbar', 'editor.action.startFindReplaceAction', null));
    document.getElementById('tb-format')?.addEventListener('click', () => state.editor?.trigger('toolbar', 'editor.action.formatDocument', null));
    document.getElementById('tb-wrap')?.addEventListener('click', () => {
        if (!state.editor) return;
        const current = state.editor.getOption(monaco.editor.EditorOption.wordWrap);
        state.editor.updateOptions({ wordWrap: current === 'off' ? 'on' : 'off' });
        document.getElementById('tb-wrap')?.classList.toggle('active', current === 'off');
    });
    document.getElementById('tb-minimap')?.addEventListener('click', () => {
        if (!state.editor) return;
        const current = state.editor.getOption(monaco.editor.EditorOption.minimap).enabled;
        state.editor.updateOptions({ minimap: { enabled: !current } });
        document.getElementById('tb-minimap')?.classList.toggle('active', !current);
    });
    document.getElementById('tb-fold')?.addEventListener('click', () => state.editor?.trigger('toolbar', 'editor.foldAll', null));
    document.getElementById('tb-unfold')?.addEventListener('click', () => state.editor?.trigger('toolbar', 'editor.unfoldAll', null));
    document.getElementById('tb-palette')?.addEventListener('click', () => state.editor?.trigger('toolbar', 'editor.action.quickCommand', null));

    // Run Button Logic
    document.getElementById('tb-run')?.addEventListener('click', async () => {
        if (!state.activeFile) { return; }
        await saveActiveFile();
        var termPanel = document.getElementById('terminal-panel');
        if (termPanel && termPanel.classList.contains('collapsed')) { toggleTerminal(); }
        await ensureTerminalReady();
        var ext = state.activeFile.split('.').pop().toLowerCase();
        var fileName = state.activeFile.split(/[\/\\]/).pop();
        var fileDir = state.activeFile.substring(0, state.activeFile.length - fileName.length - 1);
        var cmd = '';
        if (ext === 'py') cmd = 'python ' + JSON.stringify(fileName);
        else if (ext === 'js') cmd = 'node ' + JSON.stringify(fileName);
        else if (ext === 'ts') cmd = 'npx ts-node ' + JSON.stringify(fileName);
        else if (ext === 'sh') cmd = 'bash ' + JSON.stringify(fileName);
        else if (ext === 'rb') cmd = 'ruby ' + JSON.stringify(fileName);
        else if (ext === 'go') cmd = 'go run ' + JSON.stringify(fileName);
        else if (ext === 'html') { if (window.electronAPI) window.electronAPI.revealInExplorer(state.activeFile); return; }
        else cmd = 'echo No runner for .' + ext;
        if (fileDir) {
            window.electronAPI.shellInput('cd ' + JSON.stringify(fileDir) + '\n');
            setTimeout(function () { window.electronAPI.shellInput(cmd + '\n'); }, 300);
        } else {
            window.electronAPI.shellInput(cmd + '\n');
        }
    });

    // ── Go Live ────────────────────────────────────────────────────────────
    let _livePort = null;
    document.getElementById('tb-golive')?.addEventListener('click', async () => {
        const btn = document.getElementById('tb-golive');
        const label = btn && btn.querySelector('span');
        if (_livePort) {
            window.electronAPI.shellInput('\x03');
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
        if (cwd) window.electronAPI.shellInput('cd "' + cwd + '"\n');
        setTimeout(() => { window.electronAPI.shellInput('python -m http.server ' + port + '\n'); }, 400);
        setTimeout(async () => {
            try { await window.electronAPI.shellRun('start http://localhost:' + port, cwd); } catch (e) { }
            _livePort = port;
            if (btn) btn.style.color = '#6a9955';
            if (label) label.textContent = 'Live :' + port;
        }, 2000);
    });

}

// Poll until PTY is ready (max 5s)
function ensureTerminalReady() {
    return new Promise(function (resolve) {
        if (state.terminalReady) { resolve(); return; }
        var start = Date.now();
        var poll = setInterval(function () {
            if (state.terminalReady || Date.now() - start > 5000) {
                clearInterval(poll); resolve();
            }
        }, 80);
    });
}


async function checkBackendPeriodically() {
    for (let i = 0; i < 30; i++) {
        try {
            const res = await fetch(`${API_BASE}/api/health`);
            if (res.ok) {
                state.backendReady = true;
                loadPaperHistory();
                return;
            }
        } catch (e) { }
        await new Promise(r => setTimeout(r, 2000));
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// WINDOW CONTROLS
// ═══════════════════════════════════════════════════════════════════════════
function initWindowControls() {
    document.getElementById('btn-minimize').onclick = () => window.electronAPI.minimize();
    document.getElementById('btn-maximize').onclick = () => window.electronAPI.maximize();
    document.getElementById('btn-close').onclick = () => window.electronAPI.close();
}

// ═══════════════════════════════════════════════════════════════════════════
// OPEN FOLDER
// ═══════════════════════════════════════════════════════════════════════════

// initOpenFolderButtons defined below in the OPEN FOLDER section

async function openFolder() {
    try {
        const folderPath = await window.electronAPI.openFolder();
        if (!folderPath) return;
        state.rootPath = folderPath;
        state.currentFolder = folderPath;
        document.getElementById('titlebar-path').textContent = folderPath;
        // Show the explorer panel
        const sidebar = document.getElementById('sidebar');
        if (sidebar) sidebar.style.display = 'flex';
        showPanel('explorer');
        // Hide welcome screen
        const welcome = document.getElementById('welcome-screen');
        if (welcome) welcome.style.display = 'none';
        await renderFileTree(folderPath);
        // Set terminal cwd if ready
        if (state.terminalReady) {
            try { window.electronAPI.shellInput(`cd "${folderPath}"\n`); } catch (e) { }
        }
    } catch (err) {
        console.error('openFolder error:', err);
    }
}

async function renderFileTree(dirPath, parentEl, depth = 0) {
    const container = parentEl || document.getElementById('file-tree');
    if (!container) return;
    if (!parentEl) container.innerHTML = '';

    let entries;
    try {
        entries = await window.electronAPI.listDir(dirPath);
    } catch (e) { return; }
    if (!entries) return;

    // Sort: folders first, then files, both alphabetical
    entries.sort((a, b) => {
        if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
        return a.name.localeCompare(b.name);
    });

    for (const entry of entries) {
        if (entry.name.startsWith('.') && depth === 0) continue; // hide dotfiles at root level
        const item = document.createElement('div');
        item.className = 'file-item' + (entry.isDirectory ? ' folder' : '');
        item.style.paddingLeft = (12 + depth * 14) + 'px';
        item.dataset.path = entry.path;
        item.dataset.isDir = entry.isDirectory;

        const icon = document.createElement('span');
        icon.className = 'file-icon';
        icon.textContent = entry.isDirectory ? '📁' : getFileIcon(entry.name);
        const label = document.createElement('span');
        label.className = 'file-label';
        label.textContent = entry.name;
        item.appendChild(icon);
        item.appendChild(label);
        container.appendChild(item);

        if (entry.isDirectory) {
            const childContainer = document.createElement('div');
            childContainer.className = 'folder-children';
            childContainer.style.display = 'none';
            container.appendChild(childContainer);

            item.addEventListener('click', async (e) => {
                e.stopPropagation();
                const expanded = childContainer.style.display !== 'none';
                childContainer.style.display = expanded ? 'none' : 'block';
                icon.textContent = expanded ? '📁' : '📂';
                if (!expanded && childContainer.children.length === 0) {
                    await renderFileTree(entry.path, childContainer, depth + 1);
                }
            });
        } else {
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                openFile(entry.path);
            });
        }

        item.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            showFileContextMenu(e, entry);
        });
    }
}

function getFileIcon(name) {
    const ext = name.split('.').pop().toLowerCase();
    const icons = {
        py: '🐍', js: '📜', ts: '📘', html: '🌐', css: '🎨', json: '📋',
        md: '📝', txt: '📄', sh: '⚙️', yml: '⚙️', yaml: '⚙️', toml: '⚙️',
        png: '🖼️', jpg: '🖼️', jpeg: '🖼️', gif: '🖼️', svg: '🖼️',
        pdf: '📕', csv: '📊', ipynb: '📓', rs: '🦀', go: '🐹', rb: '💎',
    };
    return icons[ext] || '📄';
}

function escapeHtml(unsafe) {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

async function openFile(filePath) {
    if (!filePath) return;
    document.querySelectorAll('.file-item').forEach(el => el.classList.remove('active'));
    document.querySelector(`.file-item[data-path="${CSS.escape(filePath)}"]`)?.classList.add('active');

    state.activeFile = filePath;
    document.getElementById('titlebar-path').textContent = filePath;

    const ext = filePath.split('.').pop().toLowerCase();
    const editorContainer = document.getElementById('editor-container') || document.getElementById('monaco-editor');

    // ── Image files ───────────────────────────────────────────────────────
    const imageExts = ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg', 'ico', 'tiff'];
    if (imageExts.includes(ext)) {
        showFilePreview(`<img src="file://${filePath.replace(/\\/g, '/')}" style="max-width:100%;max-height:80vh;display:block;margin:auto;" />`);
        return;
    }

    // ── PDF ───────────────────────────────────────────────────────────────
    if (ext === 'pdf') {
        showFilePreview(`
            <div style="text-align:center;padding:40px;color:#aaa;font-family:sans-serif">
                <div style="font-size:48px">📕</div>
                <div style="font-size:18px;margin:12px 0">${filePath.split(/[\\/]/).pop()}</div>
                <button onclick="window.electronAPI.revealInExplorer('${filePath.replace(/\\/g, '/')}').catch(()=>{})"
                    style="background:#007acc;color:#fff;border:none;padding:10px 24px;border-radius:6px;cursor:pointer;font-size:14px">
                    Open in System Viewer
                </button>
            </div>`);
        return;
    }

    // ── Jupyter Notebook ─────────────────────────────────────────────────
    if (ext === 'ipynb') {
        try {
            const raw = await window.electronAPI.readFile(filePath);
            const nb = JSON.parse(raw);
            let html = `<div style="padding:16px;font-family:'JetBrains Mono',Consolas,monospace;font-size:13px;color:#d4d4d4;overflow:auto;height:100%">`;
            html += `<div style="margin-bottom:16px;color:#9cdcfe;font-size:15px;font-weight:600">📓 ${filePath.split(/[\\/]/).pop()}</div>`;
            const cells = nb.cells || [];
            for (const cell of cells) {
                const source = Array.isArray(cell.source) ? cell.source.join('') : (cell.source || '');
                if (cell.cell_type === 'code') {
                    html += `<div style="background:#1a1a2e;border-left:3px solid #569cd6;padding:10px 14px;margin-bottom:10px;border-radius:4px;white-space:pre-wrap;word-break:break-all">${escapeHtml(source)}</div>`;
                    // Show outputs
                    for (const out of (cell.outputs || [])) {
                        const text = out.text ? (Array.isArray(out.text) ? out.text.join('') : out.text)
                            : out['text/plain'] ? (Array.isArray(out['text/plain']) ? out['text/plain'].join('') : out['text/plain']) : '';
                        if (text) html += `<div style="background:#0d1117;color:#6a9955;padding:6px 14px;margin-bottom:10px;border-radius:4px;white-space:pre-wrap;font-size:12px">${escapeHtml(text)}</div>`;
                    }
                } else if (cell.cell_type === 'markdown') {
                    html += `<div style="background:#252526;padding:10px 14px;margin-bottom:10px;border-radius:4px;color:#d7ba7d;white-space:pre-wrap">${escapeHtml(source)}</div>`;
                }
            }
            html += '</div>';
            showFilePreview(html);
        } catch (e) {
            showFilePreview(`<div style="color:#f44747;padding:20px">Could not parse notebook: ${e.message}</div>`);
        }
        return;
    }

    // ── Binary / unknown ─────────────────────────────────────────────────
    const binaryExts = ['exe', 'dll', 'so', 'dylib', 'bin', 'dat', 'zip', 'tar', 'gz', 'rar', '7z', 'jar', 'class', 'pyc', 'pyd', 'whl', 'mp3', 'mp4', 'avi', 'mov', 'mkv', 'wav', 'flac'];
    if (binaryExts.includes(ext)) {
        showFilePreview(`
            <div style="text-align:center;padding:60px;color:#888;font-family:sans-serif">
                <div style="font-size:48px">📦</div>
                <div style="margin-top:12px">${filePath.split(/[\\/]/).pop()}</div>
                <div style="font-size:12px;margin-top:8px;color:#555">Binary file — cannot display as text</div>
                <button onclick="window.electronAPI.revealInExplorer('${filePath.replace(/\\/g, '/')}')"
                    style="margin-top:16px;background:#333;color:#ccc;border:none;padding:8px 20px;border-radius:6px;cursor:pointer">
                    Show in Explorer
                </button>
            </div>`);
        return;
    }

    // ── All text formats — open in Monaco ────────────────────────────────
    let content = '';
    try { content = await window.electronAPI.readFile(filePath); } catch (e) { content = ''; }
    if (content === null) content = '';
    state.openFiles.set(filePath, content);

    // Hide preview, show editor
    hideFilePreview();

    if (state.editor) {
        const langMap = {
            py: 'python', js: 'javascript', mjs: 'javascript', cjs: 'javascript',
            ts: 'typescript', tsx: 'typescript', jsx: 'javascript',
            html: 'html', css: 'css', scss: 'scss', less: 'less',
            json: 'json', jsonc: 'json', json5: 'json',
            md: 'markdown', mdx: 'markdown',
            sh: 'shell', bash: 'shell', zsh: 'shell', fish: 'shell',
            yml: 'yaml', yaml: 'yaml', toml: 'ini', ini: 'ini', cfg: 'ini',
            rs: 'rust', go: 'go', rb: 'ruby', php: 'php', java: 'java',
            c: 'c', cpp: 'cpp', cs: 'csharp', swift: 'swift', kt: 'kotlin',
            sql: 'sql', graphql: 'graphql', r: 'r', lua: 'lua',
            dockerfile: 'dockerfile', makefile: 'makefile',
            ipynb: 'json', txt: 'plaintext', csv: 'plaintext', log: 'plaintext',
            env: 'plaintext', gitignore: 'plaintext', lock: 'plaintext',
        };
        const lang = langMap[ext] || 'plaintext';
        try {
            const uri = monaco.Uri.file(filePath);
            let model = monaco.editor.getModel(uri);
            if (!model) model = monaco.editor.createModel(content, lang, uri);
            else { model.setValue(content); monaco.editor.setModelLanguage(model, lang); }
            state.editor.setModel(model);
        } catch (e) {
            state.editor.setValue(content);
        }
        updateStatusBar(filePath);
    }
}

function showFilePreview(html) {
    const welcome = document.getElementById('welcome-view');
    const monacoEl = document.getElementById('monaco-editor');
    const preview = document.getElementById('file-preview');
    if (welcome) welcome.style.display = 'none';
    if (monacoEl) monacoEl.style.display = 'none';
    if (preview) { preview.innerHTML = html; preview.style.display = 'flex'; }
}

function hideFilePreview() {
    const preview = document.getElementById('file-preview');
    const monacoEl = document.getElementById('monaco-editor');
    if (preview) preview.style.display = 'none';
    if (monacoEl) monacoEl.style.display = 'block';
}

function updateStatusBar(filePath) {
    if (!filePath) return;
    const ext = filePath.split('.').pop().toLowerCase();
    const langMap = { py: 'Python', js: 'JavaScript', ts: 'TypeScript', html: 'HTML', css: 'CSS', json: 'JSON', md: 'Markdown', sh: 'Shell Script' };
    document.getElementById('status-lang') && (document.getElementById('status-lang').textContent = langMap[ext] || 'Plain Text');
    const fileName = filePath.split(/[\\\/]/).pop();
    document.getElementById('status-file') && (document.getElementById('status-file').textContent = fileName);
}

// ═══════════════════════════════════════════════════════════════════════════
// ACTIVITY BAR — Panel Switching
// ═══════════════════════════════════════════════════════════════════════════
function showPanel(panelId) {
    var panelMap = {
        explorer: 'sidebar',
        sidebar: 'sidebar',
        research: 'research-panel',
        write: 'write-panel',
        search: 'search-panel',
        settings: 'settings-panel',
    };
    document.querySelectorAll('.sidebar-panel').forEach(function (p) { p.style.display = 'none'; });
    var targetId = panelMap[panelId];
    if (targetId) {
        var el = document.getElementById(targetId);
        if (el) el.style.display = 'flex';
    }
    document.querySelectorAll('.activity-btn[data-panel]').forEach(function (b) { b.classList.remove('active'); });
    var active = document.querySelector('.activity-btn[data-panel="' + panelId + '"]');
    if (active) active.classList.add('active');
}

function initActivityBar() {
    document.querySelectorAll('.activity-btn[data-panel]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var panel = btn.dataset.panel;
            if (panel === 'ai') { toggleAIPanel(); return; }
            showPanel(panel);
        });
    });
    document.getElementById('settings-wordwrap') && document.getElementById('settings-wordwrap').addEventListener('change', function (e) {
        if (state.editor) state.editor.updateOptions({ wordWrap: e.target.checked ? 'on' : 'off' });
    });
    document.getElementById('settings-minimap') && document.getElementById('settings-minimap').addEventListener('change', function (e) {
        if (state.editor) state.editor.updateOptions({ minimap: { enabled: e.target.checked } });
    });
    document.getElementById('settings-fontsize') && document.getElementById('settings-fontsize').addEventListener('input', function (e) {
        if (state.editor) state.editor.updateOptions({ fontSize: parseInt(e.target.value) || 14 });
    });
    document.getElementById('gemini-key-input') && document.getElementById('gemini-key-input').addEventListener('input', function (e) {
        state.geminiKey = e.target.value.trim();
    });
}

// ═══════════════════════════════════════════════════════════════════════════
// RESEARCH PANEL (PDF Upload + Analysis)
// ═══════════════════════════════════════════════════════════════════════════
function initResearchPanel() {
    // Upload area click
    const uploadArea = document.getElementById('pdf-upload-area');
    if (uploadArea) {
        uploadArea.addEventListener('click', uploadPDF);
        uploadArea.addEventListener('dragover', (e) => { e.preventDefault(); uploadArea.classList.add('dragover'); });
        uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));
        uploadArea.addEventListener('drop', async (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file && file.name.endsWith('.pdf')) {
                await uploadPDFFile(file);
            }
        });
    }

    // Welcome upload button
    document.getElementById('btn-upload-pdf')?.addEventListener('click', uploadPDF);

    // Provider toggle (only research ones, not write style)
    document.querySelectorAll('#research-panel .provider-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            document.querySelectorAll('#research-panel .provider-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.aiProvider = btn.dataset.provider;
            document.getElementById('gemini-key-group').style.display =
                btn.dataset.provider === 'gemini' ? 'block' : 'none';

            // Swap model dropdown options
            const select = document.getElementById('model-select');
            if (!select) return;
            select.innerHTML = '';

            if (btn.dataset.provider === 'gemini') {
                const geminiModels = [
                    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
                    { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
                    { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
                    { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash' },
                    { value: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro' },
                ];
                geminiModels.forEach(m => {
                    const opt = document.createElement('option');
                    opt.value = m.value; opt.textContent = m.label;
                    select.appendChild(opt);
                });
                state.selectedModel = 'gemini-2.5-flash';
            } else {
                // Fetch Ollama models from health endpoint
                try {
                    const res = await fetch(`${API_BASE}/api/health`);
                    const data = await res.json();
                    const models = data.ollama_models || [];
                    if (models.length === 0) {
                        const opt = document.createElement('option');
                        opt.value = 'llama3.2'; opt.textContent = 'llama3.2 (default)';
                        select.appendChild(opt);
                    } else {
                        models.forEach(m => {
                            const opt = document.createElement('option');
                            opt.value = m; opt.textContent = m;
                            select.appendChild(opt);
                        });
                    }
                } catch (e) {
                    const opt = document.createElement('option');
                    opt.value = 'llama3.2'; opt.textContent = 'llama3.2 (default)';
                    select.appendChild(opt);
                }
                state.selectedModel = select.value;
            }
        });
    });

    // Gemini key — use 'input' so it updates as user types, not just on blur
    document.getElementById('gemini-key-input')?.addEventListener('input', (e) => {
        state.geminiKey = e.target.value.trim();
    });

    // Model selector
    document.getElementById('model-select')?.addEventListener('change', (e) => {
        state.selectedModel = e.target.value;
    });

    // Analyse button
    document.getElementById('btn-analyse')?.addEventListener('click', runAnalysis);

    // Analysis tabs
    document.querySelectorAll('.analysis-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.analysis-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            state.activeAnalysisTab = tab.dataset.section;
            renderAnalysisTab();
        });
    });
}

async function uploadPDF() {
    const filePath = await window.electronAPI.openFileDialog();
    if (!filePath) return;

    const uploadArea = document.getElementById('pdf-upload-area');
    if (uploadArea) {
        uploadArea.innerHTML = '<div class="ai-typing"><span></span><span></span><span></span></div><p class="upload-text">Uploading & extracting…</p>';
    }

    try {
        const data = await window.electronAPI.uploadPdf(filePath);
        handleUploadSuccess(data, uploadArea);
    } catch (err) {
        handleUploadError(err, uploadArea);
    }
}

async function uploadPDFFile(file) {
    const formData = new FormData();
    formData.append('file', file);

    const uploadArea = document.getElementById('pdf-upload-area');
    if (uploadArea) {
        uploadArea.innerHTML = '<div class="ai-typing"><span></span><span></span><span></span></div><p class="upload-text">Uploading & extracting…</p>';
    }

    try {
        const res = await fetch(`${API_BASE}/api/upload`, { method: 'POST', body: formData });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        handleUploadSuccess(data, uploadArea);
    } catch (err) {
        handleUploadError(err, uploadArea);
    }
}

function handleUploadSuccess(data, uploadArea) {
    state.currentPaperId = data.id;

    document.getElementById('paper-info').style.display = 'block';
    document.getElementById('paper-filename').textContent = data.filename;
    document.getElementById('paper-pages').textContent = `${data.page_count} pages`;
    document.getElementById('paper-size').textContent = `${data.size_mb} MB`;

    const sectionsEl = document.getElementById('paper-sections-list');
    sectionsEl.innerHTML = data.sections_detected.map(s =>
        `<span class="section-badge">${s}</span>`
    ).join('');

    if (uploadArea) {
        uploadArea.innerHTML = `
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#6a9955" stroke-width="1.5"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        <p class="upload-text" style="color:#6a9955">✓ Uploaded successfully</p>
        <p class="upload-hint">Click to upload another</p>
      `;
    }

    // Auto-navigate: switch sidebar to research panel and show analysis view
    document.querySelectorAll('.sidebar-panel').forEach(p => p.style.display = 'none');
    document.getElementById('research-panel').style.display = 'flex';
    document.querySelectorAll('.activity-btn[data-panel]').forEach(b => b.classList.remove('active'));
    document.querySelector('.activity-btn[data-panel="research"]')?.classList.add('active');

    showAnalysisView();
    loadPaperHistory();
}

function handleUploadError(err, uploadArea) {
    if (uploadArea) {
        uploadArea.innerHTML = `
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#f44747" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
        <p class="upload-text" style="color:#f44747">Upload failed</p>
        <p class="upload-hint">${err.message}</p>
      `;
    }
}

async function runAnalysis() {
    if (!state.currentPaperId) return;

    // Always read key fresh from input (safety net)
    const keyInput = document.getElementById('gemini-key-input');
    if (keyInput) state.geminiKey = keyInput.value.trim();

    // Validate Gemini key if using Gemini
    if (state.aiProvider === 'gemini' && !state.geminiKey) {
        const content = document.getElementById('analysis-content');
        content.innerHTML = `<div class="analysis-loading">
            <h3 style="color:#f44747">Gemini API Key Required</h3>
            <p>Enter your Gemini API key in the Research panel sidebar, or switch to Ollama.</p>
        </div>`;
        return;
    }

    const btn = document.getElementById('btn-analyse');
    btn.disabled = true;
    btn.textContent = 'Analysing… 0/9';

    // Initialize analysis state with empty sections
    state.currentAnalysis = {
        explanation: '', architecture: '', code_raw: '', deployment: '',
        flashcards: '', equations: '', critique: '', comparison: '',
        datasets_json: '', datasets_llm: '',
    };

    // Show analysis view with "waiting" state
    showAnalysisView();
    renderAnalysisTab();

    const sectionNames = {
        explanation: 'Explanation', architecture: 'Architecture', code_raw: 'Code',
        deployment: 'Deployment', flashcards: 'Flashcards', equations: 'Equations',
        critique: 'Critique', comparison: 'Comparison', datasets_llm: 'Datasets',
    };

    try {
        const body = {
            model: state.selectedModel,
            provider: state.aiProvider,
            detail_level: 'Balanced',
        };
        if (state.aiProvider === 'gemini' && state.geminiKey) {
            body.gemini_key = state.geminiKey;
        }

        const res = await fetch(`${API_BASE}/api/analyse-stream/${state.currentPaperId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });

        if (!res.ok) {
            const errText = await res.text();
            let errMsg = `HTTP ${res.status}`;
            try { errMsg = JSON.parse(errText).detail || errText; } catch (e) { errMsg = errText || errMsg; }
            throw new Error(errMsg);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop(); // Keep incomplete line in buffer

            for (const line of lines) {
                if (!line.startsWith('data: ')) continue;
                try {
                    const event = JSON.parse(line.slice(6));

                    if (event.section === 'done') {
                        // Analysis complete
                        state.currentAnalysis.id = event.analysis_id;
                        btn.textContent = 'Analysis Complete — Run Again?';
                        btn.disabled = false;
                        loadPaperHistory();
                        continue;
                    }

                    if (event.section === 'datasets') {
                        state.currentAnalysis.datasets_json = event.content;
                        continue;
                    }

                    // Update the section content
                    state.currentAnalysis[event.section] = event.content;
                    btn.textContent = `Analysing… ${event.progress}`;

                    // AUTO-DEPLOY: When code section arrives, create files immediately
                    if (event.section === 'code_raw' && event.content) {
                        autoDeployCode(event.content);
                    }

                    // If this is the currently active tab, re-render it
                    const tabMap = {
                        explanation: 'explanation', architecture: 'architecture',
                        code_raw: 'code', deployment: 'deployment',
                        flashcards: 'flashcards', equations: 'equations',
                        critique: 'critique', comparison: 'comparison',
                        datasets_llm: 'datasets',
                    };
                    if (state.activeAnalysisTab === tabMap[event.section]) {
                        renderAnalysisTab();
                    }

                    // Mark the tab as ready (add a subtle indicator)
                    const tabEl = document.querySelector(`.analysis-tab[data-tab="${tabMap[event.section]}"]`);
                    if (tabEl) {
                        tabEl.style.opacity = '1';
                    }
                } catch (e) { /* skip parse errors */ }
            }
        }
    } catch (err) {
        const content = document.getElementById('analysis-content');
        const errMsg = err.message || 'Unknown error';
        let hint = '';
        if (errMsg.includes('API key') || errMsg.includes('key is required')) {
            hint = '<p style="font-size:12px;color:var(--text-muted)">Enter your API key in the Research panel.</p>';
        } else if (errMsg.includes('fetch') || errMsg.includes('ECONNREFUSED')) {
            hint = '<p style="font-size:12px;color:var(--text-muted)">Is the backend running? Check the terminal.</p>';
        } else if (errMsg.includes('429')) {
            hint = '<p style="font-size:12px;color:var(--text-muted)">Rate limit hit. Wait a minute and try again, or use Ollama.</p>';
        }
        content.innerHTML = `<div class="analysis-loading"><h3 style="color:#f44747">Analysis Failed</h3><p>${escapeHtml(errMsg)}</p>${hint}</div>`;
        btn.textContent = 'Retry Analysis';
        btn.disabled = false;
    }
}

function showAnalysisView() {
    // Add an Analysis tab to the editor tabs
    const tabsScroll = document.querySelector('.tabs-scroll');
    if (!tabsScroll.querySelector('.tab[data-path="analysis"]')) {
        const tab = document.createElement('div');
        tab.className = 'tab';
        tab.dataset.path = 'analysis';
        tab.innerHTML = '<span class="tab-icon">A</span><span class="tab-name">Analysis</span>';
        tab.addEventListener('click', () => switchToAnalysisView());
        tabsScroll.appendChild(tab);
    }
    switchToAnalysisView();
}

function switchToAnalysisView() {
    document.getElementById('welcome-view').style.display = 'none';
    document.getElementById('monaco-editor').style.display = 'none';
    document.getElementById('analysis-view').style.display = 'flex';
    updateActiveTabs('analysis');
}

function renderAnalysisTab() {
    const content = document.getElementById('analysis-content');
    if (!state.currentAnalysis) {
        content.innerHTML = '<div class="analysis-placeholder"><p>Upload a paper and click <strong>Analyse</strong> to see results here.</p></div>';
        return;
    }

    const a = state.currentAnalysis;
    const section = state.activeAnalysisTab;

    // Check if section is still loading (empty content during streaming)
    const sectionKeyMap = {
        explanation: 'explanation', architecture: 'architecture', code: 'code_raw',
        deployment: 'deployment', flashcards: 'flashcards', equations: 'equations',
        critique: 'critique', comparison: 'comparison', datasets: 'datasets_llm',
    };
    const sectionKey = sectionKeyMap[section];
    if (sectionKey && !a[sectionKey] && section !== 'chat' && section !== 'datasets' && section !== 'code_raw' && section !== 'code') {
        content.innerHTML = `<div class="analysis-loading">
            <div class="ai-typing"><span></span><span></span><span></span></div>
            <h3>Generating ${section}…</h3>
            <p style="color:var(--text-muted);font-size:12px;">This section is being processed. You can switch tabs while waiting.</p>
        </div>`;
        return;
    }

    let html = '';

    if (section === 'datasets') {
        html = '<div class="analysis-section">';
        try {
            const datasets = JSON.parse(a.datasets_json || '[]');
            if (datasets.length > 0) {
                html += '<h3>Extracted & Verified URLs</h3><div class="dataset-grid">';
                datasets.forEach(d => {
                    const statusColor = d.status === 'accessible' ? '#6a9955' : '#f44747';
                    const statusIcon = d.status === 'accessible' ? '✓' : '✗';
                    html += `<div class="dataset-card">
            <span class="dataset-status" style="color:${statusColor}">${statusIcon} ${d.status}</span>
            <a href="${d.url}" class="dataset-url">${d.url}</a>
            <span class="dataset-type">${d.type || 'unknown'}</span>
          </div>`;
                });
                html += '</div>';
            }
        } catch (e) { }
        html += '<h3>Dataset Analysis</h3>';
        html += renderMarkdown(a.datasets_llm || 'No dataset analysis available.');
        html += '</div>';
    } else if (section === 'chat') {
        html = renderChatTab();
    } else if (section === 'code_raw' || section === 'code') {
        // Code tab: show code + auto-deploy status
        const text = a.code_raw || 'No code generated yet.';
        const deployStatus = state.lastDeployResult
            ? `<div style="display:flex;align-items:center;gap:8px;margin-bottom:16px;padding:10px 14px;background:var(--accent-soft);border-radius:6px;border-left:3px solid #6a9955;">
                <span style="font-size:12px;color:#6a9955;font-weight:600;">✓ ${state.lastDeployResult.fileCount} files deployed</span>
                <span style="font-size:11px;color:var(--text-muted)">${state.lastDeployResult.path}</span>
                <button class="btn-pill" id="btn-open-deploy" style="font-size:10px;padding:4px 10px;margin-left:auto;">Open Folder</button>
              </div>`
            : '<div style="margin-bottom:12px;font-size:12px;color:var(--text-muted);">Code will auto-deploy to your system when generated.</div>';
        html = `<div class="analysis-section">${deployStatus}${renderMarkdown(text)}</div>`;
    } else {
        const text = a[sectionKey] || 'No content available for this section.';
        html = `<div class="analysis-section">${renderMarkdown(text)}</div>`;
    }

    content.innerHTML = html;

    // Wire up Open Folder button if deployed
    if ((section === 'code_raw' || section === 'code') && state.lastDeployResult) {
        document.getElementById('btn-open-deploy')?.addEventListener('click', () => {
            if (typeof loadFolder === 'function') loadFolder(state.lastDeployResult.path);
        });
    }

    // Render Mermaid blocks
    renderMermaidBlocks(content);
}

// Auto-deploy code to filesystem when code section arrives during analysis
async function autoDeployCode(codeRaw) {
    if (!codeRaw || !window.electronAPI?.createProjectFiles) return;
    const files = parseCodeBlocks(codeRaw);
    if (files.length === 0) return;

    try {
        const paperName = document.getElementById('paper-filename')?.textContent || 'project';
        const result = await window.electronAPI.createProjectFiles(paperName, files);
        if (result.success) {
            state.lastDeployResult = result;
            if (typeof loadFolder === 'function') loadFolder(result.path);
            if (state.activeAnalysisTab === 'code_raw' || state.activeAnalysisTab === 'code') renderAnalysisTab();
        }
    } catch (err) { console.error('Auto-deploy failed:', err); }
}

// Parse code blocks from markdown into {filename, content} array
function parseCodeBlocks(codeRaw) {
    const files = [];
    // Match: ```language  # filename.ext  OR  ```language\n
    const blockRegex = /```(\\$1+)?([^\n]*)\n([\\$1\\$1]*?)```/g;
    let match;
    let blockIndex = 0;

    while ((match = blockRegex.exec(codeRaw)) !== null) {
        const lang = match[1] || '';
        const fenceComment = (match[2] || '').trim(); // e.g., "# model.py" or "-- config.yaml"
        let content = match[3] || '';
        let filename = null;

        // 1. Try to get filename from the fence comment (```python  # model.py)
        const fenceFileMatch = fenceComment.match(/[#\/\-\\$1]*([a-zA-Z0-9_\-\/.]+\.\\$1{1,6})/);
        if (fenceFileMatch) {
            filename = fenceFileMatch[1];
        }

        // 2. Try from text before the code block (e.g., **model.py**: or `model.py`)
        if (!filename) {
            const beforeBlock = codeRaw.substring(0, match.index);
            const fnMatch = beforeBlock.match(/[`*]*([a-zA-Z0-9_\\-\\/.]+\\.\\$1{1,6})[`*]*\\$1*[:\n]?\\$1*$/);
            if (fnMatch) filename = fnMatch[1];
        }

        // 3. Try from the first line of content (# model.py or // model.py)
        if (!filename) {
            const firstLine = (content.split('\n')[0] || '').trim();
            if (firstLine.startsWith('# ') && firstLine.includes('.')) {
                filename = firstLine.slice(2).trim();
                content = content.split('\n').slice(1).join('\n'); // Remove filename line
            } else if (firstLine.startsWith('// ') && firstLine.includes('.')) {
                filename = firstLine.slice(3).trim();
                content = content.split('\n').slice(1).join('\n');
            }
        }

        // 4. Fallback to generic name
        if (!filename) {
            const ext = { python: '.py', javascript: '.js', typescript: '.ts', html: '.html', css: '.css', json: '.json', jsonl: '.jsonl', yaml: '.yaml', yml: '.yaml', bash: '.sh', shell: '.sh', sql: '.sql', text: '.txt', txt: '.txt' };
            filename = `file_${blockIndex}${ext[lang] || '.txt'}`;
        }

        const trimmed = content.trim();
        if (trimmed.length > 0) {
            files.push({ filename, content: trimmed });
        }
        blockIndex++;
    }
    return files;
}

function renderChatTab() {
    return `
    <div class="analysis-section chat-section">
      <div id="paper-chat-messages" class="paper-chat-messages"></div>
      <div class="chat-input-area">
        <textarea id="paper-chat-input" placeholder="Ask a question about this paper..." rows="2"></textarea>
        <button class="btn-send" id="btn-paper-chat-send" onclick="sendPaperChat()">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
        </button>
      </div>
    </div>
  `;
}

async function sendPaperChat() {
    if (!state.currentAnalysis) return;
    const input = document.getElementById('paper-chat-input');
    const question = input.value.trim();
    if (!question) return;

    const msgs = document.getElementById('paper-chat-messages');
    msgs.innerHTML += `<div class="ai-message user"><div class="ai-avatar">U</div><div class="ai-bubble"><p>${escapeHtml(question)}</p></div></div>`;
    input.value = '';

    const typingEl = document.createElement('div');
    typingEl.className = 'ai-message assistant';
    typingEl.innerHTML = '<div class="ai-avatar">P</div><div class="ai-bubble"><div class="ai-typing"><span></span><span></span><span></span></div></div>';
    msgs.appendChild(typingEl);
    msgs.scrollTop = msgs.scrollHeight;

    try {
        const body = {
            question,
            model: state.selectedModel,
            provider: state.aiProvider,
            detail_level: 'Balanced',
        };
        if (state.aiProvider === 'gemini' && state.geminiKey) body.gemini_key = state.geminiKey;

        const res = await fetch(`${API_BASE}/api/analyse/${state.currentAnalysis.id}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        const data = await res.json();
        typingEl.remove();
        msgs.innerHTML += `<div class="ai-message assistant"><div class="ai-avatar">P</div><div class="ai-bubble">${renderMarkdown(data.answer)}</div></div>`;
        msgs.scrollTop = msgs.scrollHeight;
    } catch (err) {
        typingEl.remove();
        msgs.innerHTML += `<div class="ai-message assistant"><div class="ai-avatar">P</div><div class="ai-bubble"><p style="color:#f44747">Error: ${err.message}</p></div></div>`;
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// PAPER HISTORY
// ═══════════════════════════════════════════════════════════════════════════
async function loadPaperHistory() {
    try {
        const res = await fetch(`${API_BASE}/api/papers`);
        const papers = await res.json();
        const container = document.getElementById('paper-history');
        if (!container) return;

        if (papers.length === 0) {
            container.innerHTML = '<p class="empty-hint">No papers uploaded yet</p>';
            return;
        }

        container.innerHTML = papers.slice(0, 20).map(p => `
      <div class="history-item" data-paper-id="${p.id}">
        <span class="history-icon">P</span>
        <div class="history-info">
          <span class="history-name">${p.filename}</span>
          <span class="history-meta">${p.page_count}p · ${p.analysis_count} analyses</span>
        </div>
      </div>
    `).join('');

        container.querySelectorAll('.history-item').forEach(item => {
            item.addEventListener('click', () => loadPaper(parseInt(item.dataset.paperId)));
        });
    } catch (e) { }
}

async function loadPaper(paperId) {
    try {
        const res = await fetch(`${API_BASE}/api/papers/${paperId}`);
        const paper = await res.json();
        state.currentPaperId = paperId;

        document.getElementById('paper-info').style.display = 'block';
        document.getElementById('paper-filename').textContent = paper.filename;
        document.getElementById('paper-pages').textContent = `${paper.page_count} pages`;
        document.getElementById('paper-size').textContent = `${paper.size_mb} MB`;

        // Load latest analysis if available
        const analysesRes = await fetch(`${API_BASE}/api/papers/${paperId}/analyses`);
        const analyses = await analysesRes.json();
        if (analyses.length > 0) {
            const latestId = analyses[0].id;
            const analysisRes = await fetch(`${API_BASE}/api/analyses/${latestId}`);
            state.currentAnalysis = await analysisRes.json();
            showAnalysisView();
            renderAnalysisTab();
        }
    } catch (e) { }
}

// ═══════════════════════════════════════════════════════════════════════════
// MARKDOWN + MERMAID RENDERING
// ═══════════════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════════════════
// MARKDOWN → HTML RENDERER (IEEE-style academic output)
// ═══════════════════════════════════════════════════════════════════════════
function renderMarkdown(text) {
    if (!text) return '';

    // Fix common UTF-8 encoding artifacts from PDF extraction (Latin-1 misread as UTF-8)
    text = text
        // Arrows and math
        .replace(/\u00e2\u0086\u0092/g, '\u2192').replace(/\u00e2\u0086\u0090/g, '\u2190')
        .replace(/\u00e2\u0086\u0091/g, '\u2191').replace(/\u00e2\u0086\u0093/g, '\u2193')
        .replace(/\u00c3\u00b7/g, '\u00f7').replace(/\u00c3\u0097/g, '\u00d7')
        .replace(/\u00e2\u008a\u0097/g, '\u2297').replace(/\u00e2\u0088\u0092/g, '\u2212')
        .replace(/\u00e2\u0089\u00a4/g, '\u2264').replace(/\u00e2\u0089\u00a5/g, '\u2265')
        .replace(/\u00e2\u008a\u0095/g, '\u2295').replace(/\u00e2\u0088\u0098/g, '\u2218')
        // Quotes and punctuation
        .replace(/\u00e2\u0080\u0099/g, '\u2019').replace(/\u00e2\u0080\u009c/g, '\u201c')
        .replace(/\u00e2\u0080\u009d/g, '\u201d').replace(/\u00e2\u0080\u0094/g, '\u2014')
        .replace(/\u00e2\u0080\u0093/g, '\u2013').replace(/\u00e2\u0080\u00a6/g, '\u2026')
        // Degree, middle dot, plus-minus, nbsp
        .replace(/\u00c2\u00b0/g, '\u00b0').replace(/\u00c2\u00b7/g, '\u00b7')
        .replace(/\u00c2\u00b1/g, '\u00b1').replace(/\u00c2\u00a0/g, ' ')
        // Common accented characters (e.g. author names: Ítalo, André, Fábio)
        .replace(/\u00c3\u008d/g, '\u00cd')  // Í
        .replace(/\u00c3\u00ad/g, '\u00ed')  // í
        .replace(/\u00c3\u00a9/g, '\u00e9')  // é
        .replace(/\u00c3\u0089/g, '\u00c9')  // É
        .replace(/\u00c3\u00a1/g, '\u00e1')  // á
        .replace(/\u00c3\u0081/g, '\u00c1')  // Á
        .replace(/\u00c3\u00a0/g, '\u00e0')  // à
        .replace(/\u00c3\u00a3/g, '\u00e3')  // ã
        .replace(/\u00c3\u0083/g, '\u00c3')  // Ã
        .replace(/\u00c3\u00b5/g, '\u00f5')  // õ
        .replace(/\u00c3\u00b3/g, '\u00f3')  // ó
        .replace(/\u00c3\u0093/g, '\u00d3')  // Ó
        .replace(/\u00c3\u00ba/g, '\u00fa')  // ú
        .replace(/\u00c3\u009a/g, '\u00da')  // Ú
        .replace(/\u00c3\u00b1/g, '\u00f1')  // ñ
        .replace(/\u00c3\u00a7/g, '\u00e7')  // ç
        .replace(/\u00c3\u0087/g, '\u00c7')  // Ç
        .replace(/\u00c3\u00bc/g, '\u00fc')  // ü
        .replace(/\u00c3\u009c/g, '\u00dc')  // Ü
        // Fix remaining Ã sequences (Ã + char where Ã is U+00C3)
        .replace(/\u00c3([\u0080-\u00bf])/g, (_, c) => String.fromCharCode(0xC0 + c.charCodeAt(0) - 0x80));

    // Step 1: Extract mermaid blocks BEFORE HTML escaping (placeholders)
    const mermaidBlocks = [];
    text = text.replace(/```mermaid\n?([\s\S]*?)```/g, (_, code) => {
        const idx = mermaidBlocks.length;
        mermaidBlocks.push(code.trim());
        return '\x00MERMAID_' + idx + '\x00';
    });

    // Step 2: Extract other code blocks BEFORE escaping
    const codeBlocks = [];
    text = text.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
        const idx = codeBlocks.length;
        codeBlocks.push({ lang: lang || 'text', code: code.trim() });
        return '\x00CODE_' + idx + '\x00';
    });

    // Step 3: HTML-escape remaining text
    let html = text
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Step 4: Inline code
    html = html.replace(/(?<!`)`([^`\n]+)`(?!`)/g, '<code class="md-code">$1</code>');

    // Step 5: Bold & Italic
    html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>');
    html = html.replace(/\b_([^_\n]+)_\b/g, '<em>$1</em>');

    // Step 6: Headings (parse longest first)
    html = html.replace(/^#### (.+)$/gm, '<h4 class="md-h4">$1</h4>');
    html = html.replace(/^### (.+)$/gm, '<h3 class="md-h3">$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2 class="md-h2">$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1 class="md-h1">$1</h1>');
    html = html.replace(/^<strong>(.+)<\/strong>$/gm, '<h2 class="md-h2">$1</h2>');

    // Step 7: Horizontal rules
    html = html.replace(/^[-*_]{3,}$/gm, '<hr class="md-hr">');

    // Step 8: Tables (line-by-line parser)
    const lines = html.split('\n');
    const newLines = [];
    let inTable = false;
    let tableRows = [];
    const isSepRow = r => /^\|[\s|:\-]+\|$/.test(r.trim());
    const makeRowHTML = (rowStr, tag) => {
        const cells = rowStr.split('|').map(s => s.trim()).filter((c, i, arr) =>
            !(i === 0 && c === '') && !(i === arr.length - 1 && c === '')
        );
        return '<tr>' + cells.map(c => `<${tag} class="md-td">${c}</${tag}>`).join('') + '</tr>';
    };
    const flushTable = () => {
        if (!tableRows.length) return;
        if (tableRows.length > 1 && isSepRow(tableRows[1])) {
            // Deduplicate rows: remove consecutive identical rows and rows with duplicate first cells
            const dataRows = tableRows.slice(2);
            const seenFirstCells = new Set();
            const deduped = dataRows.filter(row => {
                const firstCell = row.split('|').map(s => s.trim()).filter(Boolean)[0] || row;
                const key = firstCell.toLowerCase();
                if (seenFirstCells.has(key)) return false;
                seenFirstCells.add(key);
                return true;
            });
            const thead = `<thead>${makeRowHTML(tableRows[0], 'th')}</thead>`;
            const tbody = `<tbody>${deduped.map(r => makeRowHTML(r, 'td')).join('')}</tbody>`;
            newLines.push(`<table class="md-table">${thead}${tbody}</table>`);
        } else {
            newLines.push(...tableRows);
        }
        tableRows = []; inTable = false;
    };
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.startsWith('|') && line.endsWith('|') && line.length > 2) {
            inTable = true; tableRows.push(line);
        } else {
            if (inTable) flushTable();
            newLines.push(lines[i]);
        }
    }
    if (inTable) flushTable();
    html = newLines.join('\n');

    // Step 9: Lists
    html = html.replace(/^[ \t]*[-*] (.+)$/gm, '<li class="md-li">$1</li>');
    html = html.replace(/^[ \t]*\d+\. (.+)$/gm, '<li class="md-oli">$1</li>');

    // Step 10: References & blockquotes
    html = html.replace(/\[(\d+)\]/g, '<sup class="md-ref">[$1]</sup>');
    html = html.replace(/^&gt; (.+)$/gm, '<blockquote class="md-quote">$1</blockquote>');

    // Step 11: Links
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" class="md-link">$1</a>');

    // Step 12: Paragraphs
    const paraBlocks = html.split(/\n{2,}/);
    html = paraBlocks.map(b => {
        b = b.trim();
        if (!b) return '';
        if (b.match(/^<(h[1-6]|table|pre|blockquote|hr|ul|ol|li)/) ||
            b.includes('\x00MERMAID_') || b.includes('\x00CODE_')) return b;
        return '<p class="md-p">' + b.replace(/\n/g, '<br>') + '</p>';
    }).join('\n');

    // Step 13: Restore code blocks
    html = html.replace(/\x00CODE_(\d+)\x00/g, (_, idx) => {
        const { lang, code } = codeBlocks[parseInt(idx)];
        const esc = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return `<pre class="md-codeblock"><code class="lang-${lang}">${esc}</code></pre>`;
    });

    // Step 14: Restore mermaid blocks as proper divs for mermaid.js to render
    html = html.replace(/\x00MERMAID_(\d+)\x00/g, (_, idx) => {
        return `<div class="mermaid">${mermaidBlocks[parseInt(idx)]}</div>`;
    });

    return html;
}

async function renderMermaidBlocks(container) {
    // Also render any remaining KaTeX
    if (typeof renderMathInElement !== 'undefined') {
        try {
            renderMathInElement(container, {
                delimiters: [
                    { left: '$$', right: '$$', display: true },
                    { left: '$', right: '$', display: false },
                    { left: '\\(', right: '\\)', display: false },
                    { left: '\\[', right: '\\]', display: true },
                ],
                throwOnError: false,
            });
        } catch (e) { }
    }

    if (typeof mermaid === 'undefined') return;
    const codeBlocks = container.querySelectorAll('code.language-mermaid, pre code');
    for (const block of codeBlocks) {
        const text = block.textContent.trim();
        if (text.startsWith('graph') || text.startsWith('flowchart') || text.startsWith('sequenceDiagram') || text.startsWith('classDiagram')) {
            try {
                const id = 'mermaid-' + Math.random().toString(36).substr(2, 9);
                const { svg } = await mermaid.render(id, text);
                const wrapper = document.createElement('div');
                wrapper.className = 'mermaid-diagram';
                wrapper.innerHTML = svg;
                block.parentElement.replaceWith(wrapper);
            } catch (e) { }
        }
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ═══════════════════════════════════════════════════════════════════════════
// OPEN FOLDER
// ═══════════════════════════════════════════════════════════════════════════
function initOpenFolderButtons() {
    ['btn-open-folder', 'btn-open-folder-2', 'btn-open-folder-3', 'btn-open-folder-empty', 'btn-open-folder-welcome'].forEach(id => {
        document.getElementById(id)?.addEventListener('click', openFolder);
    });
}

// NOTE: openFolder is already defined above (line ~215). This duplicate is removed.
// The primary openFolder uses renderFileTree and showPanel('explorer').

// Load a specific folder path into the file explorer (no dialog)
async function loadFolder(folderPath) {
    if (!folderPath) return;
    state.rootPath = folderPath;
    document.getElementById('titlebar-path').textContent = folderPath;
    if (state.terminalReady) window.electronAPI.setCwd(folderPath);
    await buildFileTree(folderPath);
    // Switch to explorer panel
    document.querySelectorAll('.sidebar-panel').forEach(p => p.style.display = 'none');
    document.getElementById('sidebar').style.display = 'flex';
    document.querySelectorAll('.activity-btn[data-panel]').forEach(b => b.classList.remove('active'));
    document.querySelector('.activity-btn[data-panel="sidebar"]')?.classList.add('active');
}

// File type icon SVGs
function getFileIconSVG(filename, isDir = false, isOpen = false) {
    if (isDir) {
        return isOpen
            ? `<span class="file-icon icon-folder-open"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20 19H4a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h6a2 2 0 012 2v1H8.5L6 14v3h14l2-6h-2v8z"/></svg></span>`
            : `<span class="file-icon icon-folder"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M10 4H4a2 2 0 00-2 2v12a2 2 0 002 2h16a2 2 0 002-2V8a2 2 0 00-2-2h-8l-2-2z"/></svg></span>`;
    }
    const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';
    const base = filename.toLowerCase();
    const iconMap = {
        py: { cls: 'icon-py', label: 'PY' }, js: { cls: 'icon-js', label: 'JS' }, jsx: { cls: 'icon-js', label: 'JX' },
        ts: { cls: 'icon-ts', label: 'TS' }, tsx: { cls: 'icon-ts', label: 'TX' },
        html: { cls: 'icon-html', label: '⟨⟩' }, htm: { cls: 'icon-html', label: '⟨⟩' },
        css: { cls: 'icon-css', label: '#' }, scss: { cls: 'icon-css', label: 'S#' }, less: { cls: 'icon-css', label: 'L#' },
        json: { cls: 'icon-json', label: '{}' }, jsonl: { cls: 'icon-json', label: '{}' },
        md: { cls: 'icon-md', label: 'M↓' }, markdown: { cls: 'icon-md', label: 'M↓' },
        yaml: { cls: 'icon-yaml', label: 'YA' }, yml: { cls: 'icon-yml', label: 'YA' },
        xml: { cls: 'icon-xml', label: 'XM' }, svg: { cls: 'icon-svg', label: 'SV' },
        sh: { cls: 'icon-sh', label: '$_' }, bash: { cls: 'icon-bash', label: '$_' }, bat: { cls: 'icon-bat', label: '>_' }, cmd: { cls: 'icon-bat', label: '>_' }, ps1: { cls: 'icon-bat', label: 'PS' },
        txt: { cls: 'icon-txt', label: 'Tx' }, log: { cls: 'icon-txt', label: 'Lo' }, csv: { cls: 'icon-txt', label: 'Cv' },
        pdf: { cls: 'icon-pdf', label: 'Pd' },
        jpg: { cls: 'icon-jpg', label: '🖼' }, jpeg: { cls: 'icon-jpg', label: '🖼' },
        png: { cls: 'icon-png', label: '🖼' }, gif: { cls: 'icon-gif', label: '🖼' }, webp: { cls: 'icon-webp', label: '🖼' }, ico: { cls: 'icon-png', label: '🖼' },
        zip: { cls: 'icon-zip', label: '📦' }, tar: { cls: 'icon-tar', label: '📦' }, gz: { cls: 'icon-gz', label: '📦' }, rar: { cls: 'icon-zip', label: '📦' },
        c: { cls: 'icon-c', label: 'C' }, cpp: { cls: 'icon-cpp', label: 'C+' }, h: { cls: 'icon-h', label: 'H' }, hpp: { cls: 'icon-h', label: 'H+' },
        java: { cls: 'icon-java', label: 'Ja' }, kt: { cls: 'icon-java', label: 'Kt' },
        rs: { cls: 'icon-rs', label: 'Rs' }, go: { cls: 'icon-go', label: 'Go' },
        rb: { cls: 'icon-rb', label: 'Rb' }, php: { cls: 'icon-php', label: 'Ph' },
        r: { cls: 'icon-r', label: 'R' }, R: { cls: 'icon-r', label: 'R' },
        toml: { cls: 'icon-toml', label: 'To' }, ini: { cls: 'icon-toml', label: 'In' }, cfg: { cls: 'icon-toml', label: 'Cf' }, conf: { cls: 'icon-toml', label: 'Cf' },
        lock: { cls: 'icon-lock', label: '🔒' },
        ipynb: { cls: 'icon-py', label: 'Nb' },
        sql: { cls: 'icon-json', label: 'SQ' },
        tex: { cls: 'icon-md', label: 'TeX' }, bib: { cls: 'icon-md', label: 'Bi' },
    };
    // Special filenames
    const specialFiles = {
        'dockerfile': { cls: 'icon-dockerfile', label: '🐳' },
        '.gitignore': { cls: 'icon-gitignore', label: 'G' },
        '.dockerignore': { cls: 'icon-dockerfile', label: '🐳' },
        'makefile': { cls: 'icon-sh', label: 'Mk' },
        'requirements.txt': { cls: 'icon-py', label: 'Rq' },
        'package.json': { cls: 'icon-json', label: 'Pk' },
        'tsconfig.json': { cls: 'icon-ts', label: 'Ts' },
        '.env': { cls: 'icon-toml', label: '.E' },
    };
    const special = specialFiles[base];
    if (special) return `<span class="file-icon ${special.cls}">${special.label}</span>`;
    const info = iconMap[ext];
    if (info) return `<span class="file-icon ${info.cls}">${info.label}</span>`;
    return `<span class="file-icon icon-default">📄</span>`;
}

async function buildFileTree(rootPath) {
    const container = document.getElementById('file-tree');
    container.innerHTML = '';
    const rootName = rootPath.split(/[\\/]/).pop();
    const rootEl = document.createElement('div');
    rootEl.className = 'file-item directory';
    rootEl.innerHTML = `<span class="dir-arrow open">▶</span>${getFileIconSVG(rootName, true, true)}<span class="file-name">${rootName}</span>`;
    container.appendChild(rootEl);
    const childContainer = document.createElement('div');
    container.appendChild(childContainer);
    await loadDirectoryChildren(rootPath, childContainer, 1);
}

async function loadDirectoryChildren(dirPath, container, depth) {
    const entries = await window.electronAPI.listDir(dirPath);
    for (const entry of entries) {
        const el = document.createElement('div');
        el.className = `file-item ${entry.isDirectory ? 'directory' : ''}`;
        const indent = '<span class="file-indent"></span>'.repeat(depth);
        if (entry.isDirectory) {
            el.innerHTML = `${indent}<span class="dir-arrow">▶</span>${getFileIconSVG(entry.name, true, false)}<span class="file-name">${entry.name}</span>`;
            const childContainer = document.createElement('div');
            childContainer.style.display = 'none';
            el.addEventListener('click', async (e) => {
                e.stopPropagation();
                const arrow = el.querySelector('.dir-arrow');
                const isOpen = arrow.classList.contains('open');
                if (isOpen) {
                    childContainer.style.display = 'none'; arrow.classList.remove('open');
                    el.querySelector('.file-icon').outerHTML = getFileIconSVG(entry.name, true, false);
                } else {
                    if (!childContainer.children.length) await loadDirectoryChildren(entry.path, childContainer, depth + 1);
                    childContainer.style.display = 'block'; arrow.classList.add('open');
                    el.querySelector('.file-icon').outerHTML = getFileIconSVG(entry.name, true, true);
                }
            });
            // Right-click context menu for directories
            el.addEventListener('contextmenu', (e) => {
                e.preventDefault(); e.stopPropagation();
                showContextMenu(e.clientX, e.clientY, 'directory', entry);
            });
            container.appendChild(el);
            container.appendChild(childContainer);
        } else {
            el.innerHTML = `${indent}<span class="file-indent"></span>${getFileIconSVG(entry.name)}<span class="file-name">${entry.name}</span>`;
            el.addEventListener('click', () => openFile(entry.path, entry.name, getFileIconSVG(entry.name)));
            // Right-click context menu for files
            el.addEventListener('contextmenu', (e) => {
                e.preventDefault(); e.stopPropagation();
                showContextMenu(e.clientX, e.clientY, 'file', entry);
            });
            container.appendChild(el);
        }
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// MONACO EDITOR
// ═══════════════════════════════════════════════════════════════════════════
function initMonaco() {
    require.config({ paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.44.0/min/vs' } });
    require(['vs/editor/editor.main'], function () {
        monaco.editor.defineTheme('paperli', {
            base: 'vs', inherit: true,
            rules: [
                { token: 'comment', foreground: '888888', fontStyle: 'italic' },
                { token: 'keyword', foreground: '111111', fontStyle: 'bold' },
                { token: 'string', foreground: '3a7d44' },
                { token: 'number', foreground: '9c5700' },
                { token: 'type', foreground: '1a6b8a' },
            ],
            colors: {
                'editor.background': '#fafafa', 'editor.foreground': '#111111',
                'editor.lineHighlightBackground': '#f0f0f2',
                'editorLineNumber.foreground': '#cccccc',
                'editorLineNumber.activeForeground': '#888888',
                'editor.selectionBackground': '#d4e8ff',
                'editorCursor.foreground': '#111111',
            },
        });
        state.editor = monaco.editor.create(document.getElementById('monaco-editor'), {
            value: '', language: 'plaintext', theme: 'paperli',
            fontFamily: "'JetBrains Mono', 'Fira Code', monospace", fontSize: 13.5, lineHeight: 22,
            // Core
            automaticLayout: true, scrollBeyondLastLine: false, roundedSelection: true,
            padding: { top: 12, bottom: 12 },
            // Cursor
            cursorSmoothCaretAnimation: 'on', cursorBlinking: 'smooth', cursorStyle: 'line',
            smoothScrolling: true,
            // Display
            renderLineHighlight: 'all',
            minimap: { enabled: true, scale: 2, showSlider: 'mouseover' },
            stickyScroll: { enabled: true },    // VSCode sticky scroll
            // Brackets & Guides
            bracketPairColorization: { enabled: true },
            guides: { bracketPairs: true, indentation: true, highlightActiveIndentation: true },
            // Folding
            folding: true, foldingStrategy: 'indentation', showFoldingControls: 'mouseover',
            foldingHighlight: true,
            // Linked Editing (auto-rename HTML tags)
            linkedEditing: true,
            // Suggestions & Completion
            suggest: {
                showMethods: true, showFunctions: true, showConstructors: true,
                showFields: true, showVariables: true, showClasses: true,
                showStructs: true, showInterfaces: true, showModules: true,
                showProperties: true, showEvents: true, showOperators: true,
                showUnits: true, showValues: true, showConstants: true,
                showEnums: true, showEnumMembers: true, showKeywords: true,
                showWords: true, showColors: true, showFiles: true,
                showReferences: true, showSnippets: true,
                insertMode: 'replace', filterGraceful: true, localityBonus: true,
                sharpenDetails: true, preview: true,
            },
            suggestOnTriggerCharacters: true,
            tabCompletion: 'on',
            acceptSuggestionOnEnter: 'on',
            wordBasedSuggestions: 'currentDocument',
            // Multi-cursor
            multiCursorModifier: 'ctrlCmd',
            // Formatting
            formatOnPaste: true, formatOnType: true,
            // Word wrap (off by default, toggle with Alt+Z)
            wordWrap: 'off',
            // Drag-and-drop
            dragAndDrop: true,
            // Inline hints
            inlayHints: { enabled: 'on' },
            // Find widget
            find: { addExtraSpaceOnTop: false, autoFindInSelection: 'multiline', seedSearchStringFromSelection: 'selection' },
            // Misc
            colorDecorators: true, dropIntoEditor: { enabled: true },
            showUnused: true, showDeprecated: true,
        });
        state.editor.onDidChangeCursorPosition((e) => {
            document.getElementById('status-position').textContent = `Ln ${e.position.lineNumber}, Col ${e.position.column}`;
            updateStatusBar();
        });
        state.editor.onDidChangeModelContent(() => { updateStatusBar(); });
        state.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, saveActiveFile);

        // ── VSCode-style keyboard shortcuts ──────────────────────────────
        // Alt+Z: Toggle word wrap
        state.editor.addCommand(monaco.KeyMod.Alt | monaco.KeyCode.KeyZ, () => {
            const current = state.editor.getOption(monaco.editor.EditorOption.wordWrap);
            state.editor.updateOptions({ wordWrap: current === 'off' ? 'on' : 'off' });
        });
        // Ctrl+Shift+P: Command palette (quick open)
        state.editor.addAction({
            id: 'quick-command',
            label: 'Command Palette',
            keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyP],
            run: (ed) => ed.trigger('keyboard', 'editor.action.quickCommand', null),
        });
        // Ctrl+G: Go to line
        state.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyG, () => {
            state.editor.trigger('keyboard', 'editor.action.gotoLine', null);
        });
        // Ctrl+Shift+K: Delete line
        state.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyK, () => {
            state.editor.trigger('keyboard', 'editor.action.deleteLines', null);
        });
        // Alt+Up/Down: Move line up/down
        state.editor.addCommand(monaco.KeyMod.Alt | monaco.KeyCode.UpArrow, () => {
            state.editor.trigger('keyboard', 'editor.action.moveLinesUpAction', null);
        });
        state.editor.addCommand(monaco.KeyMod.Alt | monaco.KeyCode.DownArrow, () => {
            state.editor.trigger('keyboard', 'editor.action.moveLinesDownAction', null);
        });
        // Alt+Shift+Up/Down: Copy line up/down
        state.editor.addCommand(monaco.KeyMod.Alt | monaco.KeyMod.Shift | monaco.KeyCode.UpArrow, () => {
            state.editor.trigger('keyboard', 'editor.action.copyLinesUpAction', null);
        });
        state.editor.addCommand(monaco.KeyMod.Alt | monaco.KeyMod.Shift | monaco.KeyCode.DownArrow, () => {
            state.editor.trigger('keyboard', 'editor.action.copyLinesDownAction', null);
        });
        // Ctrl+/: Toggle line comment
        state.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Slash, () => {
            state.editor.trigger('keyboard', 'editor.action.commentLine', null);
        });

        // ── AI Inline Completion (Copilot-style) ─────────────────────────
        let completionTimeout = null;
        monaco.languages.registerInlineCompletionsProvider('*', {
            provideInlineCompletions: async (model, position, context, token) => {
                // Only trigger on explicit invoke or after idle
                const textUntilPosition = model.getValueInRange({
                    startLineNumber: Math.max(1, position.lineNumber - 30),
                    startColumn: 1,
                    endLineNumber: position.lineNumber,
                    endColumn: position.column,
                });
                if (textUntilPosition.trim().length < 10) return { items: [] };

                try {
                    const lang = model.getLanguageId();
                    const suggestion = await getAICompletion(textUntilPosition, lang);
                    if (!suggestion || token.isCancellationRequested) return { items: [] };
                    return {
                        items: [{
                            insertText: suggestion,
                            range: {
                                startLineNumber: position.lineNumber,
                                startColumn: position.column,
                                endLineNumber: position.lineNumber,
                                endColumn: position.column,
                            },
                        }],
                    };
                } catch (e) { return { items: [] }; }
            },
            freeInlineCompletions: () => { },
        });

        // ── AI Context Menu Actions ──────────────────────────────────────
        state.editor.addAction({
            id: 'ai-explain',
            label: 'AI: Explain Code',
            contextMenuGroupId: '9_ai',
            contextMenuOrder: 1,
            keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyE],
            run: (editor) => {
                const selection = editor.getModel().getValueInRange(editor.getSelection());
                if (selection) sendToAIPanel('Explain this code in detail:\n```\n' + selection + '\n```');
            },
        });
        state.editor.addAction({
            id: 'ai-refactor',
            label: 'AI: Refactor Code',
            contextMenuGroupId: '9_ai',
            contextMenuOrder: 2,
            keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyR],
            run: (editor) => {
                const selection = editor.getModel().getValueInRange(editor.getSelection());
                if (selection) sendToAIPanel('Refactor and improve this code. Make it cleaner, more efficient, and well-documented:\n```\n' + selection + '\n```');
            },
        });
        state.editor.addAction({
            id: 'ai-fix',
            label: 'AI: Fix Bugs',
            contextMenuGroupId: '9_ai',
            contextMenuOrder: 3,
            run: (editor) => {
                const selection = editor.getModel().getValueInRange(editor.getSelection());
                if (selection) sendToAIPanel('Find and fix any bugs in this code. Explain what was wrong:\n```\n' + selection + '\n```');
            },
        });
        state.editor.addAction({
            id: 'ai-docs',
            label: 'AI: Generate Docs',
            contextMenuGroupId: '9_ai',
            contextMenuOrder: 4,
            run: (editor) => {
                const selection = editor.getModel().getValueInRange(editor.getSelection());
                if (selection) sendToAIPanel('Generate comprehensive documentation and docstrings for this code:\n```\n' + selection + '\n```');
            },
        });
    });
}

function getLanguageFromPath(filePath) {
    const ext = filePath.split('.').pop().toLowerCase();
    const name = filePath.split(/[\\/]/).pop().toLowerCase();
    // Special filenames
    const nameMap = { dockerfile: 'dockerfile', makefile: 'makefile', 'docker-compose.yml': 'yaml', '.gitignore': 'plaintext', '.env': 'plaintext', 'readme': 'markdown' };
    if (nameMap[name]) return nameMap[name];
    const map = {
        // Web
        py: 'python', js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript',
        html: 'html', htm: 'html', css: 'css', scss: 'scss', less: 'less', sass: 'scss',
        json: 'json', jsonc: 'json', xml: 'xml', svg: 'xml',
        // Config
        yaml: 'yaml', yml: 'yaml', toml: 'ini', ini: 'ini', cfg: 'ini', conf: 'ini',
        // Shell
        sh: 'shell', bash: 'shell', zsh: 'shell', fish: 'shell', bat: 'bat', cmd: 'bat', ps1: 'powershell',
        // Systems
        c: 'c', h: 'c', cpp: 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp',
        cs: 'csharp', java: 'java', go: 'go', rs: 'rust', swift: 'swift',
        kt: 'kotlin', kts: 'kotlin', dart: 'dart', lua: 'lua', r: 'r', R: 'r',
        rb: 'ruby', php: 'php', pl: 'perl', pm: 'perl', scala: 'scala',
        m: 'objective-c', mm: 'objective-c',
        // Data
        sql: 'sql', graphql: 'graphql', gql: 'graphql', proto: 'protobuf',
        // Docs
        md: 'markdown', rst: 'plaintext', tex: 'latex', txt: 'plaintext',
        log: 'plaintext', csv: 'plaintext', tsv: 'plaintext',
        // DevOps
        tf: 'hcl', hcl: 'hcl', dockerfile: 'dockerfile',
        // Misc
        spec: 'python', gitignore: 'plaintext', env: 'plaintext',
        requirements: 'plaintext',
    };
    return map[ext] || 'plaintext';
}

// ── AI Code Completion ───────────────────────────────────────────────────
let _completionDebounce = null;

async function getAICompletion(codeContext, language) {
    // Debounce: wait 1.5s after last keystroke
    if (_completionDebounce) clearTimeout(_completionDebounce);
    return new Promise((resolve) => {
        _completionDebounce = setTimeout(async () => {
            try {
                const prompt = `You are an expert ${language} programmer. Complete the following code. Output ONLY the completion (the next 1-3 lines of code), nothing else. No explanations, no markdown, no code fences. Just the raw code that comes next.\n\n${codeContext}`;
                const controller = new AbortController();
                const timeout = setTimeout(() => controller.abort(), 5000);

                if (state.aiProvider === 'ollama') {
                    const res = await fetch('http://localhost:11434/api/generate', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ model: state.selectedModel, prompt, stream: false }),
                        signal: controller.signal,
                    });
                    clearTimeout(timeout);
                    const data = await res.json();
                    resolve((data.response || '').trim());
                } else {
                    const res = await fetch(`${API_BASE}/api/complete`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            prompt, model: state.selectedModel,
                            provider: 'gemini', gemini_key: state.geminiKey,
                        }),
                        signal: controller.signal,
                    });
                    clearTimeout(timeout);
                    const data = await res.json();
                    resolve((data.completion || '').trim());
                }
            } catch (e) { resolve(''); }
        }, 1500);
    });
}

// ── Send to AI Panel (for context menu actions) ──────────────────────────
function sendToAIPanel(message) {
    // Show AI assistant panel
    document.querySelectorAll('.sidebar-panel').forEach(p => p.style.display = 'none');
    document.getElementById('ai-panel').style.display = 'flex';
    document.querySelectorAll('.activity-btn[data-panel]').forEach(b => b.classList.remove('active'));
    document.querySelector('.activity-btn[data-panel="ai"]')?.classList.add('active');

    // Set the message and auto-send
    const input = document.getElementById('ai-input');
    if (input) {
        input.value = message;
        // Trigger send after brief delay
        setTimeout(() => {
            document.getElementById('btn-ai-send')?.click();
        }, 100);
    }
}

async function openFile(filePath, fileName, icon) {
    const content = await window.electronAPI.readFile(filePath);
    if (content === null) return;
    const lang = getLanguageFromPath(filePath);
    document.getElementById('welcome-view').style.display = 'none';
    document.getElementById('analysis-view').style.display = 'none';
    document.getElementById('monaco-editor').style.display = 'block';
    if (!state.openFiles.has(filePath)) {
        const uri = monaco.Uri.parse(`file:///${filePath.replace(/\\/g, '/')}`);
        const model = monaco.editor.createModel(content, lang, uri);
        state.openFiles.set(filePath, { model, name: fileName, icon, lang });
        addTab(filePath, fileName, icon);
    }
    state.activeFile = filePath;
    state.editor.setModel(state.openFiles.get(filePath).model);
    updateActiveTabs(filePath);
    document.getElementById('status-lang').textContent = lang;
    state.editor.focus();
}

async function saveActiveFile() {
    if (!state.activeFile) return;
    const content = state.editor.getValue();
    const ok = await window.electronAPI.writeFile(state.activeFile, content);
    if (ok) { const el = document.getElementById('status-lang'); const orig = el.textContent; el.textContent = '✓ Saved'; setTimeout(() => el.textContent = orig, 1500); }
}

// ═══════════════════════════════════════════════════════════════════════════
// TABS
// ═══════════════════════════════════════════════════════════════════════════
function addTab(filePath, fileName, icon) {
    const tabsScroll = document.querySelector('.tabs-scroll');
    const welcomeTab = tabsScroll.querySelector('.tab[data-path="welcome"]');
    if (welcomeTab) welcomeTab.remove();
    const tab = document.createElement('div');
    tab.className = 'tab'; tab.dataset.path = filePath;
    tab.innerHTML = `<span class="tab-icon">${icon}</span><span class="tab-name">${fileName}</span><button class="tab-close">×</button>`;
    tab.addEventListener('click', (e) => { if (!e.target.classList.contains('tab-close')) openFile(filePath, fileName, icon); });
    tab.querySelector('.tab-close').addEventListener('click', (e) => { e.stopPropagation(); closeTab(filePath); });
    tabsScroll.appendChild(tab);
}

function closeTab(filePath) {
    document.querySelector(`.tab[data-path="${CSS.escape(filePath)}"]`)?.remove();
    const fd = state.openFiles.get(filePath);
    if (fd) { fd.model.dispose(); state.openFiles.delete(filePath); }
    if (state.activeFile === filePath) {
        const remaining = [...state.openFiles.keys()];
        if (remaining.length > 0) { const n = remaining[remaining.length - 1]; openFile(n, state.openFiles.get(n).name, state.openFiles.get(n).icon); }
        else { state.activeFile = null; document.getElementById('welcome-view').style.display = 'flex'; document.getElementById('monaco-editor').style.display = 'none'; }
    }
}

function updateActiveTabs(activePath) {
    document.querySelectorAll('.tab').forEach(tab => tab.classList.toggle('active', tab.dataset.path === activePath));
}

// ═══════════════════════════════════════════════════════════════════════════
// TERMINAL
// ═══════════════════════════════════════════════════════════════════════════
function initTerminalToggle() {
    document.getElementById('btn-toggle-terminal')?.addEventListener('click', toggleTerminal);
    document.getElementById('terminal-container')?.addEventListener('click', () => state.terminal?.focus());
    document.getElementById('terminal-container')?.addEventListener('mousedown', () => state.terminal?.focus());
    document.getElementById('btn-terminal-toggle')?.addEventListener('click', toggleTerminal);
}

function toggleTerminal() {
    const panel = document.getElementById('terminal-panel');
    if (panel.classList.contains('collapsed')) {
        panel.classList.remove('collapsed');
        if (!state.terminalReady) { initTerminal().then(() => state.terminal?.focus()); } else { if (state.fitAddon) setTimeout(() => state.fitAddon.fit(), 100); setTimeout(() => state.terminal?.focus(), 150); }
    } else { panel.classList.add('collapsed'); }
}

async function initTerminal() {
    const body = document.getElementById('terminal-body');
    const output = document.getElementById('terminal-output');
    const inputEl = document.getElementById('terminal-input');
    const promptEl = document.getElementById('terminal-prompt');
    if (!body || !output || !inputEl) return;
    if (state.terminalReady) { inputEl.focus(); return; }

    // ─── Utility: parse ANSI escape codes into colored spans ───────────────
    function ansiToHtml(text) {
        const ansiColors = {
            '30': '#1e1e1e', '31': '#f44747', '32': '#6a9955', '33': '#d7ba7d',
            '34': '#569cd6', '35': '#c586c0', '36': '#4ec9b0', '37': '#d4d4d4',
            '90': '#808080', '91': '#f44747', '92': '#b5cea8', '93': '#dcdcaa',
            '94': '#9cdcfe', '95': '#c586c0', '96': '#4ec9b0', '97': '#ffffff',
        };
        let result = '';
        let currentColor = '';
        // Split on ANSI codes
        const parts = text.split(/\x1b\[([0-9;]*)m/);
        for (let i = 0; i < parts.length; i++) {
            if (i % 2 === 0) {
                // Text
                const safe = parts[i]
                    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                    .replace(/\r\n/g, '\n').replace(/\r/g, '\n');
                if (currentColor) {
                    result += `<span style="color:${currentColor}">${safe}</span>`;
                } else {
                    result += safe;
                }
            } else {
                // ANSI code
                const code = parts[i];
                if (code === '0' || code === '') { currentColor = ''; }
                else { currentColor = ansiColors[code] || ''; }
            }
        }
        return result;
    }

    // ─── Append output to terminal ──────────────────────────────────────────
    function appendOutput(text) {
        const html = ansiToHtml(text);
        // Split by newlines, add <br> for each
        const lines = html.split('\n');
        for (let i = 0; i < lines.length; i++) {
            if (i > 0) output.innerHTML += '<br>';
            output.innerHTML += lines[i];
        }
        // Auto-scroll
        body.scrollTop = body.scrollHeight;
    }

    // ─── Start shell ────────────────────────────────────────────────────────
    appendOutput('\x1b[33mStarting PowerShell...\x1b[0m\n');
    const result = await window.electronAPI.shellStart(state.rootPath || null);
    if (!result || !result.ok) {
        appendOutput(`\x1b[31mFailed to start shell: ${result?.error || 'unknown error'}\x1b[0m\n`);
        return;
    }
    appendOutput(`\x1b[32mShell started in ${result.cwd}\x1b[0m\n`);

    // ─── Listen for output ──────────────────────────────────────────────────
    window.electronAPI.onShellOut((data) => { appendOutput(data); });
    window.electronAPI.onShellExit((code) => {
        appendOutput(`\x1b[33m\nShell exited (code ${code})\x1b[0m\n`);
        state.terminalReady = false;
        if (promptEl) promptEl.textContent = '$';
    });

    state.terminalReady = true;

    // ─── Command history ────────────────────────────────────────────────────
    const history = [];
    let historyIdx = -1;

    // ─── Input handling ─────────────────────────────────────────────────────
    inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const cmd = inputEl.value;
            if (!cmd.trim()) return;
            history.unshift(cmd);
            historyIdx = -1;
            appendOutput(`\x1b[36mPS> ${cmd}\x1b[0m\n`);
            window.electronAPI.shellInput(cmd + '\n');
            inputEl.value = '';
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (historyIdx < history.length - 1) {
                historyIdx++;
                inputEl.value = history[historyIdx];
            }
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (historyIdx > 0) {
                historyIdx--;
                inputEl.value = history[historyIdx];
            } else {
                historyIdx = -1;
                inputEl.value = '';
            }
        } else if (e.key === 'c' && e.ctrlKey) {
            window.electronAPI.shellInput('\x03');
            appendOutput('^C\n');
            inputEl.value = '';
        }
    });

    inputEl.focus();
}

function initAIPanel() {
    document.getElementById('btn-ai-send').addEventListener('click', sendAIMessage);
    document.getElementById('btn-ai-stop').addEventListener('click', () => {
        if (_aiAbortController) { _aiAbortController.abort(); }
    });
    document.getElementById('ai-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendAIMessage(); }
    });

    const providerSelect = document.getElementById('ai-provider-select');
    const modelSelect = document.getElementById('ai-model-select');

    async function populateAIModels(provider) {
        modelSelect.innerHTML = '';
        if (provider === 'ollama') {
            try {
                const res = await fetch('http://localhost:11434/api/tags');
                const data = await res.json();
                const models = (data.models || []).map(m => m.name);
                if (models.length === 0) {
                    modelSelect.innerHTML = '<option value="llama3:8b">llama3:8b</option>';
                } else {
                    models.forEach(m => {
                        const opt = document.createElement('option');
                        opt.value = m; opt.textContent = m;
                        modelSelect.appendChild(opt);
                    });
                }
            } catch (e) {
                modelSelect.innerHTML = '<option value="llama3:8b">llama3:8b</option>';
            }
        } else {
            const geminiModels = [
                { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
                { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
                { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
            ];
            geminiModels.forEach(m => {
                const opt = document.createElement('option');
                opt.value = m.value; opt.textContent = m.label;
                modelSelect.appendChild(opt);
            });
        }
        state.aiChatModel = modelSelect.value;
    }

    providerSelect.addEventListener('change', (e) => {
        state.aiProvider = e.target.value;
        populateAIModels(e.target.value);
    });

    modelSelect.addEventListener('change', (e) => {
        state.aiChatModel = e.target.value;
    });

    // Initialize with default provider
    populateAIModels(providerSelect.value);
}

function toggleAIPanel() { document.getElementById('ai-panel').classList.toggle('collapsed'); }


// ── AI App Commands ────────────────────────────────────────────────────────
function tryHandleAppCommand(msg) {
    const m = msg.toLowerCase().trim();
    if (m.includes('open settings') || m.includes('show settings') || m === 'settings') {
        showPanel('settings'); addAIChatMessage('Opened Settings panel.', 'assistant'); return true;
    }
    if (m.includes('open folder') || m.includes('open project')) {
        openFolder(); addAIChatMessage('Opening folder picker...', 'assistant'); return true;
    }
    if ((m.includes('open') || m.includes('show')) && m.includes('terminal')) {
        const tp = document.getElementById('terminal-panel');
        if (tp && tp.classList.contains('collapsed')) toggleTerminal();
        addAIChatMessage('Terminal is open.', 'assistant'); return true;
    }
    if ((m.includes('open') || m.includes('show')) && m.includes('explorer')) {
        showPanel('explorer'); addAIChatMessage('Opened Explorer.', 'assistant'); return true;
    }
    if ((m.includes('open') || m.includes('show')) && m.includes('research')) {
        showPanel('research'); addAIChatMessage('Opened Research panel.', 'assistant'); return true;
    }
    if ((m.includes('close') || m.includes('hide')) && m.includes('terminal')) {
        const tp = document.getElementById('terminal-panel');
        if (tp && !tp.classList.contains('collapsed')) toggleTerminal();
        addAIChatMessage('Terminal closed.', 'assistant'); return true;
    }
    if (m.includes('go live') || m.includes('start server') || m.includes('live server')) {
        document.getElementById('tb-golive')?.click();
        addAIChatMessage('Starting Go Live server...', 'assistant'); return true;
    }
    if (m.includes('run file') || m.includes('run code') || m === 'run') {
        document.getElementById('tb-run')?.click();
        addAIChatMessage('Running current file...', 'assistant'); return true;
    }
    return false;
}

let _aiAbortController = null;

function setAIGenerating(on) {
    const sendBtn = document.getElementById('btn-ai-send');
    const stopBtn = document.getElementById('btn-ai-stop');
    const input = document.getElementById('ai-input');
    if (sendBtn) sendBtn.style.display = on ? 'none' : '';
    if (stopBtn) stopBtn.style.display = on ? '' : 'none';
    if (input) input.disabled = on;
}

async function sendAIMessage() {
    const input = document.getElementById('ai-input');
    const msg = input.value.trim(); if (!msg) return;
    addAIChatMessage(msg, 'user'); input.value = '';

    // Abort any previous request
    if (_aiAbortController) { _aiAbortController.abort(); }
    _aiAbortController = new AbortController();
    const signal = _aiAbortController.signal;

    setAIGenerating(true);
    const typingEl = addAITypingIndicator();

    // Build context from current paper if available
    // ── Build rich system prompt for Paperli IDE ─────────────────────────────
    const appContext = `You are the AI assistant built into Paperli IDE — an AI-powered research IDE.
Paperli IDE features:
- File Explorer (left bar, folder icon): open and browse project files
- Research Panel (document icon): upload and analyse research papers (PDF)
- Paper Writer (pencil icon): AI-assisted academic paper writing
- Settings (gear icon): configure Gemini API key, editor options
- Integrated terminal (bottom): runs PowerShell, execute code
- Monaco code editor: VS Code-like editor with syntax highlighting
- Go Live button (toolbar): starts a local HTTP server and opens browser
- Run button (toolbar): runs the active file (Python, JS, etc.)

Current app state:
- Active file: ${state.activeFile || 'none'}
- Root folder: ${state.rootPath || 'none'}
- Terminal ready: ${state.terminalReady}
- AI provider: ${state.aiProvider || 'gemini'}

App commands you can suggest or execute:
- "open settings" → opens Settings panel
- "open folder" → shows folder picker
- "show terminal" / "close terminal"
- "open explorer" / "open research"
- "go live" → starts http server
- "run" → runs current file

IMPORTANT: When the user asks about the app (panels, settings, how to do something in the IDE), answer specifically about Paperli IDE features above. When they ask about code or research topics, answer those directly.
`.trim();

    let systemContext = appContext + '\n\n';
    if (state.currentAnalysis) {
        const a = state.currentAnalysis;
        systemContext += `The user also has a research paper loaded.\nExplanation: ${(a.explanation || '').slice(0, 1500)}\nArchitecture: ${(a.architecture || '').slice(0, 1000)}\n\n`;
    }
    const fullPrompt = systemContext + 'User: ' + msg;

    try {
        let response = '';
        const chatModel = state.aiChatModel || 'gemini-2.5-flash';

        if (state.aiProvider === 'ollama') {
            const res = await fetch('http://localhost:11434/api/generate', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ model: chatModel, prompt: msg, system: systemContext, stream: true }),
                signal,
            });

            if (!res.ok) throw new Error(`Ollama returned ${res.status}: ${await res.text()}`);

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            // Replace typing dots with live text
            typingEl.querySelector('.ai-bubble').innerHTML = '';
            while (true) {
                const { done, value } = await reader.read(); if (done) break;
                const lines = decoder.decode(value, { stream: true }).split('\n').filter(l => l.trim());
                for (const line of lines) {
                    try {
                        const j = JSON.parse(line);
                        if (j.response) {
                            response += j.response;
                            typingEl.querySelector('.ai-bubble').innerHTML = renderMarkdown(response);
                            typingEl.parentElement.scrollTop = typingEl.parentElement.scrollHeight;
                        }
                        if (j.error) throw new Error(j.error);
                    } catch (e) { if (e.name === 'AbortError') throw e; }
                }
            }
        } else {
            // Gemini via backend
            const res = await fetch(`${API_BASE}/api/complete`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt: fullPrompt, model: chatModel, provider: 'gemini', gemini_key: state.geminiKey, system: systemContext }),
                signal,
            });
            const data = await res.json();
            response = data.completion || data.error || 'No response.';
        }

        typingEl.remove();
        if (response) addAIChatMessage(response, 'assistant');
    } catch (err) {
        if (err.name === 'AbortError') {
            // User stopped — keep whatever was streamed so far
            const partial = typingEl.querySelector('.ai-bubble')?.innerHTML;
            typingEl.remove();
            if (partial && partial.trim()) {
                // Show what was generated + stopped indicator
                const container = document.getElementById('ai-messages');
                const msg = document.createElement('div');
                msg.className = 'ai-message assistant';
                msg.innerHTML = `<div class="ai-avatar">P</div><div class="ai-bubble">${partial}<span class="ai-stopped"> ⏹ Stopped</span></div>`;
                container.appendChild(msg);
                container.scrollTop = container.scrollHeight;
            }
        } else {
            typingEl.remove();
            addAIChatMessage(`⚠ Error: ${err.message}\n\nMake sure Ollama is running (\`ollama serve\`) and has models available (\`ollama list\`).`, 'assistant');
        }
    } finally {
        _aiAbortController = null;
        setAIGenerating(false);
    }
}

function addAIChatMessage(text, role) {
    const container = document.getElementById('ai-messages');
    const msg = document.createElement('div'); msg.className = `ai-message ${role}`;
    const content = role === 'assistant' ? renderMarkdown(text) : `<p>${escapeHtml(text)}</p>`;
    msg.innerHTML = `<div class="ai-avatar">${role === 'user' ? 'U' : 'P'}</div><div class="ai-bubble">${content}</div>`;
    container.appendChild(msg); container.scrollTop = container.scrollHeight;
}

function addAITypingIndicator() {
    const container = document.getElementById('ai-messages');
    const msg = document.createElement('div'); msg.className = 'ai-message assistant';
    msg.innerHTML = '<div class="ai-avatar">P</div><div class="ai-bubble"><div class="ai-typing"><span></span><span></span><span></span></div></div>';
    container.appendChild(msg); container.scrollTop = container.scrollHeight; return msg;
}

// ═══════════════════════════════════════════════════════════════════════════
// RESIZE HANDLES
// ═══════════════════════════════════════════════════════════════════════════
function initResizeHandles() {
    makeResizable(document.getElementById('sidebar-resize'), document.querySelector('.sidebar-panel[style*="flex"], .sidebar-panel:not([style*="none"]), #sidebar'), 'horizontal', 'width', 180, 400);
    makeResizable(document.getElementById('terminal-resize'), document.getElementById('terminal-panel'), 'vertical-reverse', 'height', 100, 500);
}

function makeResizable(handle, target, direction, prop, min, max) {
    if (!handle || !target) return;
    let rafId = null;
    handle.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const startPos = direction.includes('horizontal') ? e.clientX : e.clientY;
        const startSize = target.getBoundingClientRect()[prop === 'width' ? 'width' : 'height'];
        handle.classList.add('active');
        const onMove = (e) => {
            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                const cur = direction.includes('horizontal') ? e.clientX : e.clientY;
                const delta = direction.includes('reverse') ? startPos - cur : cur - startPos;
                target.style[prop] = Math.min(max, Math.max(min, startSize + delta)) + 'px';
                state.fitAddon?.fit(); state.editor?.layout();
            });
        };
        const onUp = () => { handle.classList.remove('active'); document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); if (rafId) cancelAnimationFrame(rafId); };
        document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp);
    });
}

// ═══════════════════════════════════════════════════════════════════════════
// KEYBOARD SHORTCUTS
// ═══════════════════════════════════════════════════════════════════════════
function initKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        // Ctrl shortcuts
        if (e.ctrlKey && !e.shiftKey) {
            switch (e.key) {
                case 'o': e.preventDefault(); openFolder(); break;
                case '`': e.preventDefault(); toggleTerminal(); break;
                case 'b': e.preventDefault(); executeMenuAction('toggle-sidebar'); break;
                case 'j': e.preventDefault(); toggleAIPanel(); break;
                case 'u': e.preventDefault(); uploadPDF(); break;
                case 's': e.preventDefault(); saveCurrentFile(); break;
                case 'w': e.preventDefault(); closeActiveTab(); break;
                case 'g': e.preventDefault(); state.editor?.trigger('kb', 'editor.action.gotoLine', null); break;
                case 'p': e.preventDefault(); state.editor?.trigger('kb', 'editor.action.quickCommand', null); break;
            }
        }
        // Ctrl+Shift shortcuts
        if (e.ctrlKey && e.shiftKey) {
            switch (e.key) {
                case 'P': e.preventDefault(); state.editor?.trigger('kb', 'editor.action.quickCommand', null); break;
                case 'F': e.preventDefault(); executeMenuAction('find-in-files'); break;
                case 'O': e.preventDefault(); state.editor?.trigger('kb', 'editor.action.quickOutline', null); break;
                case 'S': e.preventDefault(); saveCurrentFile(); break;
            }
        }
        // Alt shortcuts
        if (e.altKey) {
            switch (e.key) {
                case 'z': case 'Z': e.preventDefault(); executeMenuAction('toggle-wordwrap'); break;
            }
        }
    });
}

// ═══════════════════════════════════════════════════════════════════════════
// PAPER WRITING ASSISTANT
// ═══════════════════════════════════════════════════════════════════════════
let writeStyle = 'ieee';

function initWritePanel() {
    // Style toggle
    document.querySelectorAll('.write-style-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.write-style-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            writeStyle = btn.dataset.style;
        });
    });

    // Generate button
    document.getElementById('btn-generate-section')?.addEventListener('click', generatePaperSection);
}

async function generatePaperSection() {
    const title = document.getElementById('write-title')?.value.trim();
    const sectionType = document.getElementById('write-section-type')?.value;
    const context = document.getElementById('write-context')?.value.trim();
    const output = document.getElementById('write-output');
    const btn = document.getElementById('btn-generate-section');

    if (!title && !context) {
        output.innerHTML = '<p style="color:#f44747;font-size:12px;">Please provide a title or context.</p>';
        return;
    }

    btn.disabled = true;
    btn.textContent = '⏳ Generating…';
    output.innerHTML = '<div class="ai-typing"><span></span><span></span><span></span></div>';

    const sectionLabels = {
        code_to_paper: 'a COMPLETE research paper based on the provided source code. Include: Abstract, Introduction, Related Work, Methodology (analyzing the code architecture), Implementation Details, Results/Evaluation, Conclusion, and References. The paper should explain the code\'s purpose, algorithms, design decisions, and potential applications.',
        outline: 'a complete research paper outline with all sections',
        abstract: 'an academic abstract (200-300 words)',
        introduction: 'an introduction section with background, motivation, and contributions',
        literature_review: 'a literature review section covering related work and current gaps',
        methodology: 'a methodology section with detailed approach description',
        results: 'a results and discussion section analyzing findings',
        conclusion: 'a conclusion section summarizing contributions and future directions',
        related_work: 'a related work section positioning the paper against prior research',
        future_work: 'a future work section with concrete research directions',
        research_gaps: 'a comprehensive analysis identifying key research gaps in the field. Analyze what has NOT been studied, where current methods fail, what assumptions remain untested, which datasets are missing, and what open problems remain. Structure it as a critical review that highlights opportunities for novel contributions.',
    };

    const isCodeToPaper = sectionType === 'code_to_paper';
    const contextLabel = isCodeToPaper ? 'Source Code' : 'Key Points / Context';

    const prompt = `You are an expert academic researcher and LaTeX expert writing ${isCodeToPaper ? 'a full research paper based on source code' : 'a section of your own research paper'}. You must write EXACTLY like a real human researcher would — naturally, with genuine scholarly voice.

OUTPUT FORMAT: Generate a complete, publication-ready research paper in rich Markdown. This must read as if written by a senior PhD researcher — not AI.

WRITING STYLE (CRITICAL — 0% AI detector score):
- Mix SHORT punchy sentences with longer complex ones. Never use the same sentence pattern twice in a row.
- Use SPECIFIC numbers, percentages, and formulas. Never say "significantly improved" — say "improved by 4.3 percentage points (p<0.01)".
- Include occasional hedging: "arguably", "our results suggest", "one likely explanation is", "it is worth noting that".
- Write like a HUMAN researcher: vary your vocabulary, use field-specific slang lightly, occasionally reference tangential details.
- NEVER use: "delve", "it is worth noting", "in the realm of", "paradigm", "holistic", "multifaceted", "showcase", "it's crucial", "groundbreaking", "state-of-the-art" (use "competitive" or specific ranks instead), "comprehensive", "robust" overused.
- Vary paragraph length. Some 2 sentences, some 8 sentences.
- Use first-person plural naturally ("we observe", "our intuition here is", "interestingly, we found").
- Occasional imperfect transition: "Moving on," or "That said," or "Worth emphasizing here—".
- Include domain-specific citations with plausible author names and conferences.
- For EVERY reference entry, write the FULL citation: [n] A. Author, B. Author, "Full Paper Title," in Proc. Conference Name (CONFNAME), City, Year, pp. XX-XX.
- NEVER generate references that are just repeated letters like "P. L. T. S. T. R. W..." — these are bugs.

CONTENT RULES:
- Use ## for section headers, ### for subsections, #### for sub-subsections
- Use $...$ for inline math, $$...$$ for display equations with equation numbers
- Write equations for ALL key algorithms, loss functions, attention mechanisms
- Include Figure placeholders: write "Figure 1: [Description of what this figure shows]" on its own line
- Use tables with | col | col | format for results
- Include code snippets for key algorithms using \`\`\` blocks
- Each section: minimum 400 words, 4+ paragraphs, specific technical detail
- References: minimum 25 numbered references, each fully cited
- Include at minimum: Abstract, 1. Introduction, 2. Related Work, 3. Methodology, 4. Experiments, 5. Results and Discussion, 6. Conclusion, References
${isCodeToPaper ? '- Thoroughly analyze the code structure, algorithms, design patterns, and implementation choices\n- Explain the code as if YOU wrote it for a research contribution\n- Include code snippets inline where they support the explanation' : ''}

SECTION TO WRITE: ${sectionLabels[sectionType]}

Paper Title: ${title || 'Untitled'}
Citation Style: ${writeStyle.toUpperCase()} format
${contextLabel}: ${context || 'No specific context provided.'}

Write ${isCodeToPaper ? 'the complete paper' : 'the section'} now. Make it read as if a real researcher spent hours drafting it. No AI patterns.`;

    try {
        let response = '';

        if (state.aiProvider === 'ollama') {
            const res = await fetch('http://localhost:11434/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ model: state.selectedModel, prompt, stream: true }),
            });
            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                const lines = decoder.decode(value, { stream: true }).split('\n').filter(l => l.trim());
                for (const line of lines) {
                    try {
                        const j = JSON.parse(line);
                        if (j.response) {
                            response += j.response;
                            output.innerHTML = '<div style="padding:12px;font-size:12px;color:var(--text-muted);">Generating...</div>';
                        }
                    } catch (e) { }
                }
            }
        } else {
            // Call Gemini directly from renderer — no backend needed
            // Read key from DOM at call time so Settings panel changes are picked up
            const apiKey = (document.getElementById('gemini-key-input') || {}).value?.trim()
                || state.geminiKey || '';
            if (!apiKey) {
                response = '⚠ Please enter your Gemini API key in the ⚙ Settings panel (left sidebar).';
            } else {
                try {
                    const model = state.aiChatModel || 'gemini-2.0-flash';
                    const geminiRes = await fetch(
                        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
                        {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
                        }
                    );
                    if (geminiRes.ok) {
                        const gData = await geminiRes.json();
                        response = gData?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response.';
                    } else {
                        const errData = await geminiRes.json().catch(() => ({}));
                        response = `⚠ Gemini error: ${errData?.error?.message || geminiRes.status}. Check your API key in ⚙ Settings.`;
                    }
                } catch (e) {
                    response = `⚠ Network error: ${e.message}`;
                }
            }
        }


        // Render paper directly in the center panel
        output.innerHTML = '<div style="text-align:center;padding:12px;">' +
            '<span style="font-size:12px;color:#6a9955;">✅ Paper generated!</span> ' +
            '<button id="btn-view-paper-now" style="background:var(--accent);color:#fff;border:none;border-radius:6px;padding:6px 16px;cursor:pointer;font-size:11px;margin-left:8px;">📄 View Paper</button>' +
            '<button id="btn-download-pdf-now" style="background:transparent;color:var(--accent);border:1px solid var(--accent);border-radius:6px;padding:6px 14px;cursor:pointer;font-size:11px;margin-left:6px;">⬇ PDF</button>' +
            '</div>';
        openPaperView(response);
        setTimeout(function () {
            var vb = document.getElementById('btn-view-paper-now');
            var db = document.getElementById('btn-download-pdf-now');
            if (vb) vb.addEventListener('click', function () { openPaperView(response); });
            if (db) db.addEventListener('click', function () { downloadPaperPDF(response); });
        }, 100);

        // Also open the generated content in the editor
        const tabsScroll = document.querySelector('.tabs-scroll');
        if (!tabsScroll.querySelector('.tab[data-path="paper-draft"]')) {
            const tab = document.createElement('div');
            tab.className = 'tab';
            tab.dataset.path = 'paper-draft';
            tab.innerHTML = '<span class="tab-icon">D</span><span class="tab-name">Paper Draft</span>';
            tab.addEventListener('click', () => {
                document.getElementById('welcome-view').style.display = 'none';
                document.getElementById('analysis-view').style.display = 'none';
                document.getElementById('monaco-editor').style.display = 'block';
                updateActiveTabs('paper-draft');
            });
            tabsScroll.appendChild(tab);
        }

        // Set content in Monaco
        if (state.editor) {
            document.getElementById('welcome-view').style.display = 'none';
            document.getElementById('analysis-view').style.display = 'none';
            document.getElementById('monaco-editor').style.display = 'block';
            const existing = state.editor.getModel()?.getValue() || '';
            const newContent = existing ? existing + '\n\n' + response : response;
            state.editor.getModel()?.setValue(newContent);
            updateActiveTabs('paper-draft');
        }
    } catch (err) {
        output.innerHTML = `<p style="color:#f44747;font-size:12px;">Error: ${err.message}</p>`;
    }

    btn.disabled = false;
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.828 2.828 0 114 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg> Generate Section`;
}


// ═══════════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════════
// PAPER VIEW - renders markdown as a formatted IEEE-like research paper
// ═══════════════════════════════════════════════════════════════════════════
function openPaperView(markdown) {
    state._paperSource = markdown;

    var welcome = document.getElementById('welcome-view');
    var analysisView = document.getElementById('analysis-view');
    var monacoEl = document.getElementById('monaco-editor');
    var paperView = document.getElementById('paper-view-pane');

    if (welcome) welcome.style.display = 'none';
    if (analysisView) analysisView.style.display = 'none';
    if (monacoEl) monacoEl.style.display = 'none';
    if (paperView) paperView.style.display = 'flex';

    // Render into the paper view
    var content = document.getElementById('paper-view-content');
    if (content) {
        content.innerHTML = renderPaperHTML(markdown);
        // Typeset math
        if (window.MathJax) {
            if (window.MathJax.typesetPromise) window.MathJax.typesetPromise([content]);
            else if (window.MathJax.typeset) window.MathJax.typeset([content]);
        }
    }


    // Wire top bar buttons
    document.getElementById('paper-view-pdf-btn') && (document.getElementById('paper-view-pdf-btn').onclick = function () { downloadPaperPDF(state._paperSource || ''); });
    document.getElementById('paper-view-edit-btn') && (document.getElementById('paper-view-edit-btn').onclick = function () {
        if (state.editor) {
            var pv = document.getElementById('paper-view-pane');
            var me = document.getElementById('monaco-editor');
            if (pv) pv.style.display = 'none';
            if (me) me.style.display = 'block';
            state.editor.setValue(state._paperSource || '');
        }
    });
    // Add/select tab
    var tabsScroll = document.querySelector('.tabs-scroll');
    if (tabsScroll && !tabsScroll.querySelector('.tab[data-path="paper-view"]')) {
        var tab = document.createElement('div');
        tab.className = 'tab active';
        tab.dataset.path = 'paper-view';
        tab.innerHTML = '<span class="tab-icon" style="color:#e8a838;">P</span><span class="tab-name">Paper</span><button class="tab-close" data-path="paper-view">x</button>';
        tab.addEventListener('click', function () { openPaperView(state._paperSource || ''); });
        tabsScroll.querySelectorAll('.tab').forEach(function (t) { t.classList.remove('active'); });
        tabsScroll.appendChild(tab);
    } else if (tabsScroll) {
        tabsScroll.querySelectorAll('.tab').forEach(function (t) { t.classList.remove('active'); });
        var pt = tabsScroll.querySelector('.tab[data-path="paper-view"]');
        if (pt) pt.classList.add('active');
    }
}

function renderPaperHTML(md) {
    if (!md) return '';
    var html = md;



    // Sanitize: escape HTML special chars
    html = html.replace(/&(?!amp;|lt;|gt;|quot;)/g, '&amp;');
    html = html.replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Display math $$...$$ protect early
    html = html.replace(/\$\$([\s\S]*?)\$\$/g, function (_, eq) {
        return '<div class="paper-eq">$$' + eq + '$$</div>';
    });
    // Inline math $...$
    html = html.replace(/\$([^\$\n]{1,200})\$/g, function (_, eq) { return '$' + eq + '$'; });

    // Code blocks
    html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, function (_, lang, code) {
        return '<pre class="paper-code"><code>' + code.trim() + '</code></pre>';
    });

    // Figure placeholders: [Figure X] or Figure X: caption or **Figure X:**
    html = html.replace(/\[?(Figure\s+\d+[.:][^\]\n]*)\]?/gi, function (_, cap) {
        return '<div class="paper-figure"><div class="paper-figure-placeholder">&#x1F4CA; ' + cap + '</div><span class="paper-figure-caption">' + cap + '</span></div>';
    });

    // Tables
    html = html.replace(/((?:\|.+\|\n?){2,})/g, function (block) {
        var rows = block.trim().split('\n').filter(function (r) { return r.trim() && !r.match(/^\|[-: |]+\|$/); });
        if (!rows.length) return block;
        var makeRow = function (row, tag) {
            var cells = row.split('|').filter(function (_, i, a) { return i > 0 && i < a.length - 1; });
            return '<tr>' + cells.map(function (c) { return '<' + tag + ' class="paper-td">' + c.trim() + '</' + tag + '>'; }).join('') + '</tr>';
        };
        return '<table class="paper-table"><thead>' + makeRow(rows[0], 'th') + '</thead><tbody>' +
            rows.slice(1).map(function (r) { return makeRow(r, 'td'); }).join('') + '</tbody></table>';
    });

    // # Title
    html = html.replace(/^# (.+)$/gm, '<span class=\"paper-title\">$1</span>');
    // Abstract section - special handling
    html = html.replace(/^(?:## )?Abstract$/gim, '<span class=\"paper-abstract-head\">Abstract—</span>');
    html = html.replace(/<span class=\"paper-abstract-head\">Abstract—<\/span>[\s\n]*(<p class=\"paper-p\">)?(.*?)(<\/p>)?(?=^[\s\S]*<span class=\"paper-section\")/gim, '<div class=\"paper-abstract-container\"><span class=\"paper-abstract-head\">Abstract—</span><span class=\"paper-abstract-body\">$2</span></div>');
    // ## sections
    html = html.replace(/^## (.+)$/gm, '<span class="paper-section">$1</span>');
    // ### subsections
    html = html.replace(/^### (.+)$/gm, '<span class="paper-subsection">$1</span>');
    // #### sub-subsections
    html = html.replace(/^#### (.+)$/gm, '<span class="paper-subsubsection">$1</span>');
    // **Authors:** line
    html = html.replace(/^\*\*Authors?\*\*:\s*(.+)$/gim, '<span class="paper-authors">$1</span>');
    // Numbered sections like "1. Introduction" or "1 Introduction"
    html = html.replace(/^(\d+\.?\d*)\s+(INTRODUCTION|RELATED WORK|METHODOLOGY|RESULTS|CONCLUSION|REFERENCES|DISCUSSION|BACKGROUND|EXPERIMENTS?|EVALUATION)(\s|$)/gim,
        function (_, n, name) { return '<span class="paper-section">' + n + '. ' + name + '</span>'; });

    // Bold **text**
    html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    // Italic *text*
    html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');

    // Citations [1] [2,3] [Author Y, YYYY]
    html = html.replace(/\[(\d+(?:,\s*\d+)*)\]/g, '<sup class="paper-cite">[$1]</sup>');
    html = html.replace(/\[([A-Z][^[\]]{3,40}\d{4}[^[\]]*)\]/g, '<sup class="paper-cite">[$1]</sup>');

    // Lists
    html = html.replace(/^[*\-] (.+)$/gm, '<li class="paper-li">$1</li>');
    html = html.replace(/(<li class="paper-li">[\s\S]*?<\/li>\n?)+/g, function (m) { return '<ul class="paper-ul">' + m + '</ul>'; });
    html = html.replace(/^\d+\. (.+)$/gm, '<li class="paper-oli">$1</li>');
    html = html.replace(/(<li class="paper-oli">[\s\S]*?<\/li>\n?)+/g, function (m) { return '<ol class="paper-ol">' + m + '</ol>'; });

    // References section - apply special class
    html = html.replace(/(<span class="paper-section">(?:\d+\.?\s*)?REFERENCES<\/span>)([\s\S]*)$/, function (_, head, body) {
        // Format individual references [n] Author ... Year.
        var refs = body.replace(/\[(\d+)\]\s*/g, function (_, n) {
            return '<div class="paper-ref-item"><strong>[' + n + ']</strong> ';
        });
        // Close unclosed divs
        refs = refs.replace(/(<div class="paper-ref-item">[\s\S]*?)(?=<div class="paper-ref-item">|$)/g, function (m) {
            return m.endsWith('</div>') ? m : m + '</div>';
        });
        return head + '<div class="paper-references">' + refs + '</div>';
    });

    // HR
    html = html.replace(/^[-*_]{3,}$/gm, '<hr class="paper-hr">');

    // Paragraphs - wrap blocks separated by double newlines
    var blocks = html.split(/\n{2,}/);
    html = blocks.map(function (b) {
        b = b.trim();
        if (!b) return '';
        if (b.match(/^<(span|ul|ol|table|pre|div|hr|figure|h[1-6])/)) return b;
        // Clean up single newlines within paragraphs
        return '<p class="paper-p">' + b.replace(/\n/g, ' ') + '</p>';
    }).join('\n');

    return html;
}

function downloadPaperPDF(markdown) {
    // Open print dialog to save as PDF
    var win = window.open('', '_blank');
    if (!win) return;
    win.document.write('<html><head><title>Research Paper</title>');
    win.document.write('<link href="https://fonts.googleapis.com/css2?family=Crimson+Text:ital,wght@0,400;0,600;1,400&display=swap" rel="stylesheet">');
    win.document.write('<style>');
    win.document.write('body{font-family:"Crimson Text",Georgia,serif;font-size:12pt;line-height:1.6;color:#000;max-width:7in;margin:0.75in auto;columns:2;column-gap:0.3in;}');
    win.document.write('.paper-title{font-size:18pt;font-weight:700;text-align:center;column-span:all;margin-bottom:6pt;}');
    win.document.write('.paper-abstract-head{font-size:10pt;font-weight:700;text-align:center;font-style:italic;text-transform:none;column-span:all;}');
    win.document.write('.paper-section{font-size:11pt;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin:16pt 0 6pt;border:none;column-span:all;}');
    win.document.write('.paper-subsection{font-size:11pt;font-weight:600;font-style:italic;margin:10pt 0 4pt;}');
    win.document.write('.paper-p{margin:0 0 6pt;text-align:justify;font-size:10pt;}');
    win.document.write('.paper-eq{text-align:center;margin:8pt 0;}');
    win.document.write('.paper-table{width:100%;border-collapse:collapse;font-size:9pt;margin:8pt 0;}');
    win.document.write('.paper-td{border:1px solid #aaa;padding:4pt 6pt;}');
    win.document.write('.paper-cite{font-size:8pt;color:#1a73e8;vertical-align:super;}');
    win.document.write('.paper-code{font-family:monospace;font-size:8pt;background:#f5f5f5;padding:6pt;border-left:2pt solid #888;margin:6pt 0;overflow:auto;}');
    win.document.write('.paper-ul,.paper-ol{font-size:10pt;margin:4pt 0 6pt 16pt;}');
    win.document.write('</style>');
    win.document.write('<script src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js" async></' + 'script></head><body>');
    win.document.write(renderPaperHTML(markdown));
    win.document.write('</body></html>');
    win.document.close();
    setTimeout(function () { win.print(); }, 1500);
}

// LATEX EDITOR HELPERS
// ═══════════════════════════════════════════════════════════════════════════
function openLatexInEditor(latexSrc) {
    if (!state.editor) { return; }
    var tabsScroll = document.querySelector('.tabs-scroll');
    // Add/select tab
    var existingTab = tabsScroll ? tabsScroll.querySelector('.tab[data-path="draft.tex"]') : null;
    if (!existingTab && tabsScroll) {
        var tab = document.createElement('div');
        tab.className = 'tab active';
        tab.dataset.path = 'draft.tex';
        tab.innerHTML = '<span class="tab-icon" style="color:#f4bf42;">T</span><span class="tab-name">draft.tex</span><button class="tab-close" data-path="draft.tex">×</button>';
        tab.addEventListener('click', function () { openLatexInEditor(state._latexSource || latexSrc); });
        tabsScroll.querySelectorAll('.tab').forEach(function (t) { t.classList.remove('active'); });
        tabsScroll.appendChild(tab);
    }
    state._latexSource = latexSrc;
    // Show Monaco, hide others
    var welcome = document.getElementById('welcome-view');
    var analysisView = document.getElementById('analysis-view');
    var monacoEl = document.getElementById('monaco-editor');
    if (welcome) welcome.style.display = 'none';
    if (analysisView) analysisView.style.display = 'none';
    if (monacoEl) monacoEl.style.display = 'block';
    // Set content in Monaco with latex language
    state.editor.setValue(latexSrc);
    // Update active tabs
    if (typeof updateActiveTabs === 'function') updateActiveTabs('draft.tex');
}

function downloadTex(src) {
    var blob = new Blob([src || state._latexSource || ''], { type: 'application/x-latex' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    var titleEl = document.getElementById('write-title');
    var name = (titleEl ? titleEl.value : 'paper').trim().replace(/\s+/g, '_') || 'draft';
    a.download = name + '.tex';
    a.click();
    URL.revokeObjectURL(url);
}

// ═══════════════════════════════════════════════════════════════════════════
// MENU BAR
// ═══════════════════════════════════════════════════════════════════════════
function initMenuBar() {
    let openMenu = null;

    document.querySelectorAll('.menu-item').forEach(item => {
        const label = item.querySelector('.menu-label');

        label.addEventListener('click', (e) => {
            e.stopPropagation();
            if (item.classList.contains('open')) {
                closeAllMenus();
            } else {
                closeAllMenus();
                item.classList.add('open');
                openMenu = item;
            }
        });

        // Hover to switch when already open
        item.addEventListener('mouseenter', () => {
            if (openMenu && openMenu !== item) {
                closeAllMenus();
                item.classList.add('open');
                openMenu = item;
            }
        });
    });

    // Close menus on outside click
    document.addEventListener('click', () => closeAllMenus());

    function closeAllMenus() {
        document.querySelectorAll('.menu-item.open').forEach(m => m.classList.remove('open'));
        openMenu = null;
    }

    // Menu actions
    document.querySelectorAll('.menu-action').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeAllMenus();
            executeMenuAction(btn.dataset.action);
        });
    });
}

function executeMenuAction(action) {
    switch (action) {
        case 'open-folder': openFolder(); break;
        case 'save': saveCurrentFile(); break;
        case 'save-all': saveCurrentFile(); break;
        case 'upload-pdf': uploadPDF(); break;
        case 'close-tab': closeActiveTab(); break;
        case 'undo': state.editor?.trigger('menu', 'undo', null); break;
        case 'redo': state.editor?.trigger('menu', 'redo', null); break;
        case 'cut': state.editor?.trigger('menu', 'editor.action.clipboardCutAction', null); break;
        case 'copy': state.editor?.trigger('menu', 'editor.action.clipboardCopyAction', null); break;
        case 'paste': state.editor?.trigger('menu', 'editor.action.clipboardPasteAction', null); break;
        case 'find': state.editor?.trigger('menu', 'actions.find', null); break;
        case 'replace': state.editor?.trigger('menu', 'editor.action.startFindReplaceAction', null); break;
        case 'find-in-files':
            const searchPanel = document.querySelector('.activity-btn[data-panel="search"]');
            searchPanel?.click();
            setTimeout(() => document.getElementById('search-input')?.focus(), 100);
            break;
        case 'toggle-sidebar':
            const s = document.getElementById('sidebar');
            s.style.display = s.style.display === 'none' ? 'flex' : 'none';
            break;
        case 'toggle-terminal': toggleTerminal(); break;
        case 'toggle-ai': toggleAIPanel(); break;
        case 'toggle-minimap':
            if (state.editor) {
                const mmOpts = state.editor.getOptions();
                const enabled = state.editor.getRawOptions().minimap?.enabled !== false;
                state.editor.updateOptions({ minimap: { enabled: !enabled } });
            }
            break;
        case 'toggle-wordwrap':
            if (state.editor) {
                const cur = state.editor.getRawOptions().wordWrap;
                state.editor.updateOptions({ wordWrap: cur === 'on' ? 'off' : 'on' });
            }
            break;
        case 'zoom-in': document.body.style.zoom = (parseFloat(document.body.style.zoom || 1) + 0.1).toString(); break;
        case 'zoom-out': document.body.style.zoom = (parseFloat(document.body.style.zoom || 1) - 0.1).toString(); break;
        case 'zoom-reset': document.body.style.zoom = '1'; break;
        case 'goto-line': state.editor?.trigger('menu', 'editor.action.gotoLine', null); break;
        case 'goto-file': /* quick open placeholder */ break;
        case 'goto-symbol': state.editor?.trigger('menu', 'editor.action.quickOutline', null); break;
        case 'command-palette': state.editor?.trigger('menu', 'editor.action.quickCommand', null); break;
        case 'new-terminal': toggleTerminal(); break;
        case 'show-shortcuts': showKeyboardShortcutsDialog(); break;
        case 'about': showAboutDialog(); break;
    }
}

function closeActiveTab() {
    const activeTab = document.querySelector('.tabs-scroll .tab.active');
    if (!activeTab) return;
    const closeBtn = activeTab.querySelector('.tab-close');
    if (closeBtn) closeBtn.click();
}

async function saveCurrentFile() {
    if (state.editor && state.activeFile) {
        const content = state.editor.getValue();
        try {
            await window.electronAPI.saveFile(state.activeFile, content);
            const tab = document.querySelector(`.tab.active`);
            if (tab) tab.classList.remove('modified');
        } catch (e) { console.error('Save failed:', e); }
    }
}

function showAboutDialog() {
    const msgs = document.getElementById('ai-messages');
    if (msgs) {
        const aiBtn = document.querySelector('.activity-btn[data-panel="ai"]');
        aiBtn?.click();
        addAIChatMessage('**Paperli IDE v1.0** — AI-Powered Research IDE.\n\nBuilt with Electron, Monaco Editor, and love. 🧪📜', 'assistant');
    }
}

function showKeyboardShortcutsDialog() {
    const shortcuts = [
        ['Ctrl+O', 'Open Folder'], ['Ctrl+S', 'Save File'], ['Ctrl+U', 'Upload PDF'],
        ['Ctrl+`', 'Toggle Terminal'], ['Ctrl+B', 'Toggle Sidebar'], ['Ctrl+J', 'Toggle AI Panel'],
        ['Ctrl+F', 'Find'], ['Ctrl+H', 'Find & Replace'], ['Ctrl+Shift+F', 'Find in Files'],
        ['Ctrl+G', 'Go to Line'], ['Ctrl+P', 'Quick Open'], ['Ctrl+Shift+P', 'Command Palette'],
        ['Ctrl+W', 'Close Tab'], ['Alt+Z', 'Toggle Word Wrap'],
        ['Ctrl+Shift+O', 'Go to Symbol'], ['Ctrl+Z', 'Undo'], ['Ctrl+Y', 'Redo'],
    ];
    const html = `<div style="font-size:12px;line-height:2;">
        <strong>Keyboard Shortcuts</strong><br>
        <table style="width:100%;border-collapse:collapse;">
        ${shortcuts.map(([k, d]) => `<tr><td><kbd style="background:var(--accent-soft);padding:2px 8px;border-radius:4px;border:1px solid var(--border);font-family:var(--mono);font-size:10px;">${k}</kbd></td><td style="padding-left:12px;">${d}</td></tr>`).join('')}
        </table></div>`;
    addAIChatMessage(html, 'assistant');
    const aiBtn = document.querySelector('.activity-btn[data-panel="ai"]');
    aiBtn?.click();
}

// ═══════════════════════════════════════════════════════════════════════════
// CONTEXT MENU (Right-Click)
// ═══════════════════════════════════════════════════════════════════════════
function initContextMenu() {
    // Create context menu element
    const menu = document.createElement('div');
    menu.id = 'context-menu';
    document.body.appendChild(menu);

    // Close on click outside
    document.addEventListener('click', () => { menu.classList.remove('visible'); });
    document.addEventListener('contextmenu', (e) => { menu.classList.remove('visible'); });

    // Editor right-click
    document.getElementById('monaco-editor')?.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        showContextMenu(e.clientX, e.clientY, 'editor', null);
    });
}

function showContextMenu(x, y, type, entry) {
    const menu = document.getElementById('context-menu');
    menu.innerHTML = '';

    let actions = [];
    if (type === 'editor') {
        actions = [
            { label: 'Cut', kbd: 'Ctrl+X', action: () => state.editor?.trigger('ctx', 'editor.action.clipboardCutAction', null) },
            { label: 'Copy', kbd: 'Ctrl+C', action: () => state.editor?.trigger('ctx', 'editor.action.clipboardCopyAction', null) },
            { label: 'Paste', kbd: 'Ctrl+V', action: () => state.editor?.trigger('ctx', 'editor.action.clipboardPasteAction', null) },
            { sep: true },
            { label: 'Find', kbd: 'Ctrl+F', action: () => state.editor?.trigger('ctx', 'actions.find', null) },
            { label: 'Replace', kbd: 'Ctrl+H', action: () => state.editor?.trigger('ctx', 'editor.action.startFindReplaceAction', null) },
            { sep: true },
            { label: 'Go to Definition', kbd: 'F12', action: () => state.editor?.trigger('ctx', 'editor.action.revealDefinition', null) },
            { label: 'Go to Line', kbd: 'Ctrl+G', action: () => state.editor?.trigger('ctx', 'editor.action.gotoLine', null) },
            { sep: true },
            { label: 'Fold All', action: () => state.editor?.trigger('ctx', 'editor.foldAll', null) },
            { label: 'Unfold All', action: () => state.editor?.trigger('ctx', 'editor.unfoldAll', null) },
            { sep: true },
            { label: 'Command Palette', kbd: 'Ctrl+Shift+P', action: () => state.editor?.trigger('ctx', 'editor.action.quickCommand', null) },
        ];
    } else if (type === 'file') {
        actions = [
            { label: 'Open File', action: () => openFile(entry.path, entry.name, getFileIconSVG(entry.name)) },
            { sep: true },
            { label: 'Copy Path', action: () => navigator.clipboard.writeText(entry.path) },
            { label: 'Copy Name', action: () => navigator.clipboard.writeText(entry.name) },
            { sep: true },
            { label: 'Reveal in File Explorer', action: () => { if (window.electronAPI?.revealInExplorer) window.electronAPI.revealInExplorer(entry.path); } },
            { sep: true },
            { label: 'Delete', action: () => { if (confirm(`Delete "${entry.name}"?`)) { if (window.electronAPI?.deleteFile) window.electronAPI.deleteFile(entry.path); } } },
        ];
    } else if (type === 'directory') {
        actions = [
            { label: 'New File', action: () => { /* placeholder */ } },
            { label: 'New Folder', action: () => { /* placeholder */ } },
            { sep: true },
            { label: 'Copy Path', action: () => navigator.clipboard.writeText(entry.path) },
            { label: 'Copy Name', action: () => navigator.clipboard.writeText(entry.name) },
            { sep: true },
            { label: 'Reveal in File Explorer', action: () => { if (window.electronAPI?.revealInExplorer) window.electronAPI.revealInExplorer(entry.path); } },
        ];
    }

    for (const item of actions) {
        if (item.sep) {
            menu.insertAdjacentHTML('beforeend', '<div class="ctx-sep"></div>');
        } else {
            const btn = document.createElement('button');
            btn.className = 'ctx-action';
            btn.innerHTML = `<span>${item.label}</span>${item.kbd ? `<kbd>${item.kbd}</kbd>` : ''}`;
            btn.addEventListener('click', () => { menu.classList.remove('visible'); item.action(); });
            menu.appendChild(btn);
        }
    }

    // Position
    const menuW = 220, menuH = actions.length * 30;
    menu.style.left = (x + menuW > window.innerWidth ? x - menuW : x) + 'px';
    menu.style.top = (y + menuH > window.innerHeight ? y - menuH : y) + 'px';
    menu.classList.add('visible');
}

// ═══════════════════════════════════════════════════════════════════════════
// SEARCH PANEL
// ═══════════════════════════════════════════════════════════════════════════
function initSearchPanel() {
    const input = document.getElementById('search-input');
    if (!input) return;

    let debounceTimer;
    input.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => searchInCurrentFile(input.value), 300);
    });

    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') searchInCurrentFile(input.value);
    });
}

function searchInCurrentFile(query) {
    const results = document.getElementById('search-results');
    if (!results) return;
    if (!query || query.length < 2) { results.innerHTML = '<p style="font-size:11px;color:var(--text-muted);padding:8px;">Type at least 2 characters to search</p>'; return; }

    if (!state.editor) { results.innerHTML = '<p style="font-size:11px;color:var(--text-muted);padding:8px;">No file open</p>'; return; }

    const model = state.editor.getModel();
    if (!model) return;

    const caseSensitive = document.getElementById('search-case')?.checked || false;
    const isRegex = document.getElementById('search-regex')?.checked || false;

    const matches = model.findMatches(query, false, isRegex, caseSensitive, null, true, 100);

    if (matches.length === 0) {
        results.innerHTML = '<p style="font-size:11px;color:var(--text-muted);padding:8px;">No results found</p>';
        return;
    }

    const fileName = state.currentFile ? state.currentFile.split(/[\\/]/).pop() : 'Current File';

    let html = `<div class="search-result-file">${getFileIconSVG(fileName)} ${escapeHtml(fileName)} <span class="search-result-count">${matches.length}</span></div>`;

    for (const m of matches.slice(0, 50)) {
        const lineContent = model.getLineContent(m.range.startLineNumber);
        const before = lineContent.substring(0, m.range.startColumn - 1);
        const match = lineContent.substring(m.range.startColumn - 1, m.range.endColumn - 1);
        const after = lineContent.substring(m.range.endColumn - 1);
        html += `<div class="search-result-match" data-line="${m.range.startLineNumber}" data-col="${m.range.startColumn}">
            <span style="color:var(--text-muted);min-width:30px;display:inline-block;">${m.range.startLineNumber}</span>
            ${escapeHtml(before.slice(-30))}<span class="highlight">${escapeHtml(match)}</span>${escapeHtml(after.slice(0, 30))}
        </div>`;
    }

    results.innerHTML = html;

    // Click to go to line
    results.querySelectorAll('.search-result-match').forEach(el => {
        el.addEventListener('click', () => {
            const line = parseInt(el.dataset.line);
            const col = parseInt(el.dataset.col);
            state.editor?.revealLineInCenter(line);
            state.editor?.setPosition({ lineNumber: line, column: col });
            state.editor?.focus();
        });
    });
}

// ═══════════════════════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════════════════════
function showLatexPane(latexSource) {
    state._latexSource = latexSource;
    var welcome = document.getElementById('welcome-view');
    var monacoEl = document.getElementById('monaco-editor');
    var preview = document.getElementById('file-preview');
    var latexPane = document.getElementById('latex-pane');
    if (welcome) welcome.style.display = 'none';
    if (monacoEl) monacoEl.style.display = 'none';
    if (preview) preview.style.display = 'none';
    if (latexPane) latexPane.style.display = 'flex';

    var editorEl = document.getElementById('latex-editor');
    if (editorEl) {
        if (window.monaco) {
            try {
                if (state._latexEditorInstance) { state._latexEditorInstance.dispose(); }
                var latexModel = monaco.editor.createModel(latexSource, 'text/plain');
                state._latexEditorInstance = monaco.editor.create(editorEl, {
                    model: latexModel, theme: 'vs-dark', readOnly: false,
                    minimap: { enabled: false }, fontSize: 12, lineNumbers: 'on',
                    wordWrap: 'off', scrollBeyondLastLine: false,
                });
                state._latexEditorInstance.onDidChangeModelContent(function () {
                    state._latexSource = state._latexEditorInstance.getValue();
                    renderLatexPreview(state._latexSource);
                });
            } catch (e) {
                editorEl.innerHTML = '<pre style="font:11px/1.6 monospace;color:#cdd6f4;padding:16px;overflow:auto;height:100%;white-space:pre;">' +
                    latexSource.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</pre>';
            }
        } else {
            editorEl.innerHTML = '<pre style="font:11px/1.6 monospace;color:#cdd6f4;padding:16px;overflow:auto;height:100%;white-space:pre;">' +
                latexSource.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</pre>';
        }
    }
    renderLatexPreview(latexSource);

    if (!state._latexBtnsWired) {
        state._latexBtnsWired = true;
        document.getElementById('btn-download-tex') && document.getElementById('btn-download-tex').addEventListener('click', function () {
            var src = state._latexEditorInstance ? state._latexEditorInstance.getValue() : state._latexSource || '';
            var blob = new Blob([src], { type: 'application/x-latex' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            var t = (document.getElementById('write-title') ? document.getElementById('write-title').value : 'paper').replace(/\\$1+/g, '_') || 'paper';
            a.download = t + '.tex';
            a.click();
            URL.revokeObjectURL(url);
        });
        document.getElementById('btn-copy-latex') && document.getElementById('btn-copy-latex').addEventListener('click', function () {
            var src = state._latexEditorInstance ? state._latexEditorInstance.getValue() : state._latexSource || '';
            navigator.clipboard.writeText(src).then(function () {
                var btn = document.getElementById('btn-copy-latex');
                if (btn) { btn.textContent = '✓ Copied!'; setTimeout(function () { btn.textContent = '📋 Copy'; }, 2000); }
            });
        });
    }
}

function renderLatexPreview(latex) {
    var preview = document.getElementById('latex-preview-content');
    if (!preview) return;

    // Extract title/author/abstract
    var titleM = latex.match(/\\title\{([\\$1\\$1]*?)\}/);
    var authorM = latex.match(/\author\{([\\$1\\$1]*?)\}/);
    var abstractM = latex.match(/\begin\{abstract\}([\\$1\\$1]*?)\\end\{abstract\}/);

    var out = '<div style="column-span:all;text-align:center;margin-bottom:24px;">';
    if (titleM) out += '<h1 style="font-size:18px;font-weight:700;line-height:1.3;margin:0 0 8px;">' + cleanTex(titleM[1]) + '</h1>';
    if (authorM) out += '<p style="font-size:13px;color:#444;margin:0 0 4px;">' + cleanTex(authorM[1]) + '</p>';
    out += '</div>';

    if (abstractM) {
        out += '<div style="column-span:all;border-top:1px solid #ccc;padding-top:12px;margin-bottom:16px;"><p style="font-size:11px;font-weight:700;text-align:center;margin:0 0 6px;text-transform:uppercase;letter-spacing:1px;">Abstract</p>';
        out += '<p style="font-size:12px;line-height:1.65;text-align:justify;">' + cleanTex(abstractM[1].trim()) + '</p></div>';
    }

    // Get body (after \\$1aketitle or after \begin{document})
    var body = latex.replace(/[\\$1\\$1]*?\begin\{document\}/, '').replace(/\\maketitle/, '').replace(/\\end\{document\}[\\$1\\$1]*/, '');
    body = body.replace(/\begin\{abstract\}[\\$1\\$1]*?\\end\{abstract\}/, '');

    // Sections
    body = body.replace(/\section\*?\{([^}]+)\}/g, '<h2 style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;margin:18px 0 6px;border-bottom:1px solid #ddd;padding-bottom:4px;column-span:all;">$1</h2>');
    body = body.replace(/\subsection\*?\{([^}]+)\}/g, '<h3 style="font-size:12px;font-weight:600;font-style:italic;margin:12px 0 4px;">$1</h3>');
    body = body.replace(/\subsubsection\*?\{([^}]+)\}/g, '<h4 style="font-size:11px;font-weight:600;margin:8px 0 3px;">$1</h4>');

    // Equations → MathJax
    body = body.replace(/\begin\{equation\*?\}([\\$1\\$1]*?)\\end\{equation\*?\}/g, function (_, eq) { return '<p style="text-align:center;margin:10px 0;">$$' + eq.trim() + '$$</p>'; });
    body = body.replace(/\begin\{align\*?\}([\\$1\\$1]*?)\\end\{align\*?\}/g, function (_, eq) { return '<p style="text-align:center;margin:10px 0;">$$\begin{aligned}' + eq.trim() + '\\end{aligned}$$</p>'; });

    // Lists
    body = body.replace(/\begin\{itemize\}([\\$1\\$1]*?)\\end\{itemize\}/g, function (_, items) {
        return '<ul style="margin:6px 0 10px 18px;font-size:12px;">' + items.replace(/\\item\\$1/g, '<li>').replace(/<li>([^<]*)/g, '<li>$1</li>') + '</ul>';
    });
    body = body.replace(/\begin\{enumerate\}([\\$1\\$1]*?)\\end\{enumerate\}/g, function (_, items) {
        return '<ol style="margin:6px 0 10px 18px;font-size:12px;">' + items.replace(/\\item\\$1/g, '<li>').replace(/<li>([^<]*)/g, '<li>$1</li>') + '</ol>';
    });

    // Citations, formatting
    body = body.replace(/\cite\{([^}]+)\}/g, '<sup style="color:#1a73e8;">[$1]</sup>');
    body = body.replace(/\\textbf\{([^}]+)\}/g, '<strong>$1</strong>');
    body = body.replace(/\\emph\{([^}]+)\}/g, '<em>$1</em>');
    body = body.replace(/\\textit\{([^}]+)\}/g, '<em>$1</em>');
    body = body.replace(/\\texttt\{([^}]+)\}/g, '<code style="font-family:monospace;font-size:11px;background:#f0f0f0;padding:1px 3px;">$1</code>');

    // Paragraphs
    body = body.replace(/\n{2,}/g, '</p><p style="font-size:12px;line-height:1.72;text-align:justify;margin:0 0 8px;">');

    // Strip remaining commands
    body = body.replace(/\\[a-zA-Z]+\*?\{[^}]*\}/g, '').replace(/\\[a-zA-Z]+\*/g, '').replace(/\\[a-zA-Z]+/g, '').replace(/[{}]/g, '');

    out += '<p style="font-size:12px;line-height:1.72;text-align:justify;margin:0 0 8px;">' + body.trim() + '</p>';
    preview.innerHTML = out;

    // Typeset MathJax
    if (window.MathJax) {
        if (window.MathJax.typesetPromise) window.MathJax.typesetPromise([preview]);
        else if (window.MathJax.typeset) window.MathJax.typeset([preview]);
    }
}

function cleanTex(s) {
    return s.replace(/\\textbf\{([^}]+)\}/g, '<strong>$1</strong>').replace(/\\emph\{([^}]+)\}/g, '<em>$1</em>')
        .replace(/\\textit\{([^}]+)\}/g, '<em>$1</em>').replace(/\\[a-zA-Z]+\{[^}]*\}/g, '').replace(/\\[a-zA-Z]+/g, '').replace(/[{}]/g, '').trim();
}


// STATUS BAR UPDATES
// ═══════════════════════════════════════════════════════════════════════════
function updateStatusBar() {
    if (!state.editor) return;
    const pos = state.editor.getPosition();
    if (pos) {
        document.getElementById('status-position').textContent = `Ln ${pos.lineNumber}, Col ${pos.column}`;
    }

    const model = state.editor.getModel();
    if (model) {
        // Word count
        const text = model.getValue();
        const wordCount = text.trim() ? text.trim().split(/\\$1+/).length : 0;
        const el = document.getElementById('status-wordcount');
        if (el) el.textContent = `${wordCount} words`;

        // Line ending
        const eolEl = document.getElementById('status-eol');
        if (eolEl) eolEl.textContent = model.getEOL() === '\r\n' ? 'CRLF' : 'LF';

        // Language
        const langEl = document.getElementById('status-lang');
        if (langEl) langEl.textContent = model.getLanguageId() || 'Plain Text';
    }
}

