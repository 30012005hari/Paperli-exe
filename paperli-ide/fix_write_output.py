"""
Fix write panel output: 
1. Remove showLatexPane mid-stream call inside Ollama loop
2. After response complete, open LaTeX in Monaco editor as proper .tex file
3. Show output in sidebar as clean "View tab" with copy/download buttons
"""
import subprocess

with open('renderer.js', 'r', encoding='utf-8') as f:
    src = f.read()

lines = src.split('\n')

# --- Fix 1: Remove broken mid-stream showLatexPane in Ollama loop ---
# Lines 2261-2266 (0-indexed: 2260-2265)
# Find: response += j.response;  then the bad if block
for i, line in enumerate(lines):
    if 'response += j.response;' in line and i < 2300:
        # Check next few lines for the bad if block
        block_start = None
        block_end = None
        for j in range(i+1, min(i+15, len(lines))):
            if 'Show in LaTeX split pane' in lines[j] or ('showLatexPane' in lines[j] and block_start is None):
                block_start = j
            if block_start and lines[j].strip() == '}' and j > block_start + 3:
                block_end = j + 1
                break
        if block_start and block_end:
            print(f'Removing mid-stream block lines {block_start+1}-{block_end}')
            print('Content:', '\n'.join(lines[block_start:block_end]))
            # Remove the block, leaving just the streaming update
            lines[block_start:block_end] = ['                            output.innerHTML = \'<div style="padding:12px;font-size:12px;color:var(--text-muted);">Generating...</div>\';']
            print('Replaced with simple progress indicator')
            break

# --- Fix 2: Replace the final output line (output.innerHTML = renderMarkdown...) ---
# This is the line AFTER the ollama/gemini blocks complete at the top level
for i, line in enumerate(lines):
    if "output.innerHTML = `<div class=\"analysis-section\">${renderMarkdown(response)}</div>`;" in line and i > 2200:
        print(f'Found final output line {i+1}: {line[:80]}')
        lines[i] = r"""
        // After generation: show LaTeX properly or render markdown
        var isLatex = response.includes('\\documentclass') || response.includes('\\begin{document}');
        if (isLatex) {
            // Open in Monaco editor as a .tex file
            output.innerHTML = '<div style="padding:12px;text-align:center;">' +
                '<div style="font-size:13px;color:#6a9955;margin-bottom:8px;">✅ LaTeX paper generated!</div>' +
                '<button id="btn-view-latex-now" style="background:var(--accent);color:#fff;border:none;border-radius:6px;padding:8px 20px;cursor:pointer;font-size:12px;">📄 Open in Editor</button>' +
                '<button id="btn-download-latex-now" style="background:transparent;color:var(--accent);border:1px solid var(--accent);border-radius:6px;padding:8px 20px;cursor:pointer;font-size:12px;margin-left:8px;">⬇ Download .tex</button>' +
                '</div>';
            // Open in Monaco immediately
            openLatexInEditor(response);
            // Wire buttons
            setTimeout(function() {
                document.getElementById('btn-view-latex-now') && document.getElementById('btn-view-latex-now').addEventListener('click', function() { openLatexInEditor(response); });
                document.getElementById('btn-download-latex-now') && document.getElementById('btn-download-latex-now').addEventListener('click', function() { downloadTex(response); });
            }, 100);
        } else {
            output.innerHTML = '<div class="analysis-section">' + renderMarkdown(response) + '</div>';
        }"""
        print(f'Replaced final output block at line {i+1}')
        break

src = '\n'.join(lines)

# --- Fix 3: Add openLatexInEditor and downloadTex helpers ---
helpers = r"""
// ═══════════════════════════════════════════════════════════════════════════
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
        tab.addEventListener('click', function() { openLatexInEditor(state._latexSource || latexSrc); });
        tabsScroll.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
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
"""

if 'function openLatexInEditor' not in src:
    # Insert before MENU BAR section
    marker = '// ═══════════════════════════════════════════════════════════════════════════\n// MENU BAR'
    if marker in src:
        src = src.replace(marker, helpers + '\n' + marker, 1)
        print('openLatexInEditor added')
    else:
        src = src + helpers
        print('openLatexInEditor added at end')

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(src)

res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print('Syntax:', 'OK' if res.returncode == 0 else 'FAIL')
if res.returncode != 0:
    print(res.stderr[:400])
