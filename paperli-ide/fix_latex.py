import re

# ══════════════════════════════════════════════════════════════════════════
# 1. Add MathJax and LaTeX split-pane view to index.html
# ══════════════════════════════════════════════════════════════════════════
with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Add MathJax CDN in <head>
mathjax = '''  <!-- MathJax for LaTeX math rendering -->
  <script>
    window.MathJax = {
      tex: { inlineMath: [['$','$'], ['\\\\(','\\\\)']], displayMath: [['$$','$$'],['\\\\[','\\\\]']], tags: 'ams' },
      options: { skipHtmlTags: ['script','noscript','style','textarea','pre'] }
    };
  </script>
  <script src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js" async></script>
'''
if 'mathjax' not in html.lower():
    html = html.replace('</head>', mathjax + '</head>', 1)
    print('MathJax added')

# Add LaTeX split-pane panel inside editor-container (after file-preview div)
latex_pane = '''
        <!-- LaTeX Paper Split View (shown when paper is generated) -->
        <div id="latex-pane" style="display:none;flex:1;flex-direction:row;overflow:hidden;">
          <!-- LaTeX Source (left) -->
          <div id="latex-source-panel" style="flex:1;display:flex;flex-direction:column;border-right:1px solid var(--border);min-width:0;">
            <div style="background:var(--titlebar);padding:6px 12px;display:flex;align-items:center;gap:8px;flex-shrink:0;border-bottom:1px solid var(--border);">
              <span style="font-size:11px;font-weight:600;color:var(--accent);font-family:var(--mono);">.TEX SOURCE</span>
              <button id="btn-copy-latex" class="toolbar-btn" title="Copy LaTeX" style="margin-left:auto;font-size:11px;">📋 Copy</button>
              <button id="btn-download-tex" class="toolbar-btn btn-primary" title="Download .tex file" style="font-size:11px;background:var(--accent);color:#fff;border-radius:4px;padding:3px 10px;">⬇ Download .tex</button>
            </div>
            <div id="latex-editor" style="flex:1;overflow:auto;"></div>
          </div>
          <!-- PDF Preview (right) -->
          <div id="latex-preview-panel" style="flex:1;display:flex;flex-direction:column;background:#f8f8f0;min-width:0;overflow:auto;">
            <div style="background:var(--titlebar);padding:6px 12px;display:flex;align-items:center;gap:8px;flex-shrink:0;border-bottom:1px solid var(--border);">
              <span style="font-size:11px;font-weight:600;color:var(--text-secondary);font-family:var(--mono);">PREVIEW</span>
              <span style="font-size:10px;color:var(--text-muted);margin-left:auto;">IEEE Two-Column</span>
            </div>
            <div id="latex-preview-content" style="flex:1;overflow:auto;padding:40px 48px;background:#fff;color:#111;font-family:\'Computer Modern\',\'STIX Two Text\',Georgia,serif;font-size:14px;line-height:1.7;column-count:2;column-gap:24px;max-width:900px;margin:0 auto;box-shadow:0 2px 20px rgba(0,0,0,0.12);"></div>
          </div>
        </div>
'''

# Insert after file-preview div
if 'id="latex-pane"' not in html:
    html = html.replace(
        '        <!-- Monaco Editor -->',
        latex_pane + '\n        <!-- Monaco Editor -->'
    )
    print('LaTeX pane added')
else:
    print('LaTeX pane already present')

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(html)

# ══════════════════════════════════════════════════════════════════════════
# 2. Update renderer.js — showLatexPane, LaTeX prompt, download handler
# ══════════════════════════════════════════════════════════════════════════
with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# ── A. Add showLatexPane helper ────────────────────────────────────────────
latex_pane_fn = '''
// ═══════════════════════════════════════════════════════════════════════════
// LATEX SPLIT PANE
// ═══════════════════════════════════════════════════════════════════════════
function showLatexPane(latexSource) {
    // Store source
    state._latexSource = latexSource;

    // Show the pane, hide others
    const welcome = document.getElementById('welcome-view');
    const monacoEl = document.getElementById('monaco-editor');
    const preview = document.getElementById('file-preview');
    const latexPane = document.getElementById('latex-pane');
    if (welcome) welcome.style.display = 'none';
    if (monacoEl) monacoEl.style.display = 'none';
    if (preview) preview.style.display = 'none';
    if (latexPane) latexPane.style.display = 'flex';

    // Render source as code in Monaco-like pre
    const editorEl = document.getElementById('latex-editor');
    if (editorEl) {
        // Use Monaco editor for the .tex source
        if (state.editor && window.monaco) {
            editorEl.style.height = '100%';
            // Create a model for the latex source
            try {
                const latexModel = monaco.editor.createModel(latexSource, 'latex');
                const latexEditor = monaco.editor.create(editorEl, {
                    model: latexModel,
                    theme: 'vs-dark',
                    readOnly: false,
                    minimap: { enabled: false },
                    fontSize: 12,
                    lineNumbers: 'on',
                    wordWrap: 'on',
                    scrollBeyondLastLine: false,
                });
                state._latexEditorInstance = latexEditor;
                // Keep source in sync
                latexEditor.onDidChangeModelContent(() => {
                    state._latexSource = latexEditor.getValue();
                });
            } catch(e) {
                editorEl.innerHTML = '<pre style="font-family:var(--mono);font-size:11px;color:#cdd6f4;padding:16px;overflow:auto;height:100%;white-space:pre-wrap;">' +
                    latexSource.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') + '</pre>';
            }
        } else {
            editorEl.innerHTML = '<pre style="font-family:var(--mono);font-size:11px;color:#cdd6f4;padding:16px;overflow:auto;height:100%;white-space:pre-wrap;">' +
                latexSource.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') + '</pre>';
        }
    }

    // Render preview from LaTeX
    renderLatexPreview(latexSource);

    // Wire buttons (once)
    if (!state._latexBtnsWired) {
        state._latexBtnsWired = true;
        document.getElementById('btn-download-tex')?.addEventListener('click', () => {
            const src = (state._latexEditorInstance ? state._latexEditorInstance.getValue() : state._latexSource) || '';
            const blob = new Blob([src], { type: 'application/x-latex' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const title = (document.getElementById('write-title')?.value || 'paper').replace(/\\s+/g,'_');
            a.download = title + '.tex';
            a.click();
            URL.revokeObjectURL(url);
        });
        document.getElementById('btn-copy-latex')?.addEventListener('click', () => {
            const src = (state._latexEditorInstance ? state._latexEditorInstance.getValue() : state._latexSource) || '';
            navigator.clipboard.writeText(src).then(() => {
                const btn = document.getElementById('btn-copy-latex');
                if (btn) { btn.textContent = '✓ Copied!'; setTimeout(() => btn.textContent = '📋 Copy', 2000); }
            });
        });
    }
}

function renderLatexPreview(latex) {
    const preview = document.getElementById('latex-preview-content');
    if (!preview) return;

    // Convert LaTeX → readable HTML for preview
    let html = latex;

    // Extract title, author, abstract
    const titleMatch = html.match(/\\\\title\\{([\\s\\S]*?)\\}/);
    const authorMatch = html.match(/\\\\author\\{([\\s\\S]*?)\\}/);
    const abstractMatch = html.match(/\\\\begin\\{abstract\\}([\\s\\S]*?)\\\\end\\{abstract\\}/);

    let previewHtml = '<div style="column-span:all;text-align:center;margin-bottom:24px;">';
    if (titleMatch) previewHtml += '<h1 style="font-size:18px;font-weight:700;line-height:1.3;margin:0 0 8px;">' + cleanLatex(titleMatch[1]) + '</h1>';
    if (authorMatch) previewHtml += '<p style="font-size:13px;color:#444;margin:0 0 16px;">' + cleanLatex(authorMatch[1]) + '</p>';
    previewHtml += '</div>';

    if (abstractMatch) {
        previewHtml += '<div style="column-span:all;border-top:1px solid #ccc;padding-top:12px;margin-bottom:16px;">';
        previewHtml += '<p style="font-size:11px;font-weight:700;text-align:center;margin:0 0 6px;text-transform:uppercase;letter-spacing:1px;">Abstract</p>';
        previewHtml += '<p style="font-size:12px;line-height:1.65;text-align:justify;">' + cleanLatex(abstractMatch[1].trim()) + '</p>';
        previewHtml += '</div>';
    }

    // Process sections
    const body = latex.replace(/[\\s\\S]*?\\\\maketitle/, '').replace(/\\\\end\\{document\\}[\\s\\S]*/, '');

    // \\section{...}
    html = body.replace(/\\\\section\\*?\\{([^}]+)\\}/g, '<h2 style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;margin:16px 0 6px;border-bottom:1px solid #ddd;padding-bottom:4px;column-span:all;">$1</h2>');
    // \\subsection{...}
    html = html.replace(/\\\\subsection\\*?\\{([^}]+)\\}/g, '<h3 style="font-size:12px;font-weight:600;font-style:italic;margin:12px 0 4px;">$1</h3>');
    // \\subsubsection{...}
    html = html.replace(/\\\\subsubsection\\*?\\{([^}]+)\\}/g, '<h4 style="font-size:11px;font-weight:600;margin:8px 0 3px;">$1</h4>');
    // Remove abstract block (already handled)
    html = html.replace(/\\\\begin\\{abstract\\}[\\s\\S]*?\\\\end\\{abstract\\}/, '');
    // Equations → MathJax-ready
    html = html.replace(/\\\\begin\\{equation\\*?\\}([\\s\\S]*?)\\\\end\\{equation\\*?\\}/g, (_, eq) => '<p style="text-align:center;margin:10px 0;">$$' + eq.trim() + '$$</p>');
    html = html.replace(/\\\\begin\\{align\\*?\\}([\\s\\S]*?)\\\\end\\{align\\*?\\}/g, (_, eq) => '<p style="text-align:center;margin:10px 0;">$$\\\\begin{aligned}' + eq.trim() + '\\\\end{aligned}$$</p>');
    // Inline math $...$ 
    html = html.replace(/\\$([^$\\n]+)\\$/g, (_, m) => '$' + m + '$');
    // itemize / enumerate
    html = html.replace(/\\\\begin\\{itemize\\}([\\s\\S]*?)\\\\end\\{itemize\\}/g, (_, items) =>
        '<ul style="margin:6px 0 10px 18px;font-size:12px;">' + items.replace(/\\\\item /g, '<li>').replace(/<li>([^<]*)/g, '<li>$1</li>') + '</ul>');
    html = html.replace(/\\\\begin\\{enumerate\\}([\\s\\S]*?)\\\\end\\{enumerate\\}/g, (_, items) =>
        '<ol style="margin:6px 0 10px 18px;font-size:12px;">' + items.replace(/\\\\item /g, '<li>').replace(/<li>([^<]*)/g, '<li>$1</li>') + '</ol>');
    // Citations \\cite{...}
    html = html.replace(/\\\\cite\\{([^}]+)\\}/g, '<sup style="color:#1a73e8;">[$1]</sup>');
    // \\emph{...} and \\textbf{...}
    html = html.replace(/\\\\textbf\\{([^}]+)\\}/g, '<strong>$1</strong>');
    html = html.replace(/\\\\emph\\{([^}]+)\\}/g, '<em>$1</em>');
    html = html.replace(/\\\\textit\\{([^}]+)\\}/g, '<em>$1</em>');
    html = html.replace(/\\\\texttt\\{([^}]+)\\}/g, '<code style="font-family:monospace;font-size:11px;background:#f0f0f0;padding:1px 3px;border-radius:2px;">$1</code>');
    // Paragraph breaks
    html = html.replace(/\\n\\n+/g, '</p><p style="font-size:12px;line-height:1.7;text-align:justify;margin:0 0 8px;">');
    // Strip remaining LaTeX commands
    html = html.replace(/\\\\[a-zA-Z]+\\{[^}]*\\}/g, '').replace(/\\\\[a-zA-Z]+/g, '').replace(/[{}]/g, '');

    previewHtml += '<p style="font-size:12px;line-height:1.7;text-align:justify;margin:0 0 8px;">' + html.trim() + '</p>';

    preview.innerHTML = previewHtml;

    // Trigger MathJax
    if (window.MathJax && window.MathJax.typesetPromise) {
        window.MathJax.typesetPromise([preview]).catch(e => console.warn('MathJax:', e));
    } else if (window.MathJax && window.MathJax.typeset) {
        window.MathJax.typeset([preview]);
    }
}

function cleanLatex(s) {
    return s.replace(/\\\\textbf\\{([^}]+)\\}/g,'<strong>$1</strong>')
            .replace(/\\\\emph\\{([^}]+)\\}/g,'<em>$1</em>')
            .replace(/\\\\textit\\{([^}]+)\\}/g,'<em>$1</em>')
            .replace(/\\\\[a-zA-Z]+/g,'').replace(/[{}]/g,'').trim();
}
'''

if 'function showLatexPane' not in js:
    # Insert before STATUS BAR section
    if '// STATUS BAR' in js:
        js = js.replace('// STATUS BAR', latex_pane_fn + '\n// STATUS BAR', 1)
    else:
        js = js + latex_pane_fn
    print('showLatexPane added')

# ── B. Update LaTeX generation prompt ─────────────────────────────────────
# Find initWritePanel section and update the prompts to generate LaTeX
old_prompt_fragment = "You are a seasoned academic researcher writing"
new_latex_prompt_start = "You are an expert academic researcher and LaTeX expert writing"

if old_prompt_fragment in js and new_latex_prompt_start not in js:
    js = js.replace(old_prompt_fragment, new_latex_prompt_start, 1)
    print('Prompt preamble updated')

# Find the specific part that determines the output format and replace with LaTeX version
old_rules = """CRITICAL WRITING RULES (follow strictly):
- NEVER use these AI-giveaway phrases: \"delve into\", \"it is important to note\", \"in the realm of\", \"it's worth noting\", \"landscape\", \"paradigm shift\", \"holistic\", \"multifaceted\", \"comprehensive overview\", \"plays a crucial role\", \"in conclusion it can be said\"
- Vary sentence length naturally — mix short punchy sentences with longer complex ones
- Use first-person plural (\"we\", \"our\") naturally as researchers do in papers
- Include occasional hedging language like \"it appears that\", \"this suggests\", \"arguably\"
- Make transitions between paragraphs feel organic, not formulaic
- Use field-specific jargon and terminology that a real domain expert would use
- Occasionally reference specific limitations honestly
- Write with slight stylistic imperfections that humans have
- Include specific numerical claims or technical details where possible
- Avoid excessive bullet points — use flowing prose paragraphs like actual journal papers
- Do NOT be overly enthusiastic or use superlatives excessively
- Cite references naturally as [1], [2] etc."""

new_rules = """OUTPUT FORMAT: Generate COMPLETE, VALID IEEE LaTeX code. Start with \\documentclass{IEEEtran} and end with \\end{document}.

CRITICAL RULES:
- Output ONLY LaTeX code — no markdown, no explanations outside comments
- Use \\documentclass[conference]{IEEEtran} for conference or \\documentclass[journal]{IEEEtran} for journal
- Include proper preamble: \\usepackage{amsmath,amssymb,graphicx,hyperref,booktabs,cite}
- Write equations using \\begin{equation}...\\end{equation} and inline math with $...$
- Include realistic \\bibliographystyle{IEEEtran} and \\bibliography{references}
- Use \\section, \\subsection, \\subsubsection properly
- ALL sections must have substantial, detailed academic prose (minimum 3 paragraphs each)
- Use \\cite{key} for references, \\label and \\ref for cross-references
- Include at minimum: Abstract, Introduction, Related Work, Methodology, Results, Conclusion, References
- Write mathematical formulations for all algorithms, loss functions, architectures
- Never use AI-giveaway phrases; write with authentic academic voice using "we" and "our"
- Be very detailed — this paper will be submitted for publication"""

if old_rules in js:
    js = js.replace(old_rules, new_rules, 1)
    print('LaTeX prompt rules injected')
else:
    print('WARNING: Could not find old_rules to replace - trying partial match')

# ── C. Show latex pane when paper is generated ─────────────────────────────
# Find where the write panel output is displayed in Monaco and replace with showLatexPane
old_write_output = "const tabsScroll = document.querySelector('.tabs-scroll');"
if old_write_output in js:
    # Replace the entire "open in editor" block with showLatexPane
    # Find the block
    idx = js.find(old_write_output)
    # Find the end (next closing }) - look for end of if block
    # Actually let's just add showLatexPane call before the Monaco open
    old_show = "output.innerHTML = `<div class=\"analysis-section\">${renderMarkdown(response)}</div>`;"
    new_show = """        // Show in LaTeX split pane if it looks like LaTeX source
        if (response.includes('\\\\documentclass') || response.includes('\\\\begin{document}')) {
            showLatexPane(response);
        } else {
            output.innerHTML = '<div class=\"analysis-section\">' + renderMarkdown(response) + '</div>';
        }"""
    if old_show in js and 'showLatexPane(response)' not in js:
        js = js.replace(old_show, new_show, 1)
        print('LaTeX pane trigger added')
    else:
        print('LaTeX pane trigger already present or target not found')

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

print('All done!')
print('showLatexPane:', 'function showLatexPane' in js)
print('LaTeX pane trigger:', 'showLatexPane(response)' in js)
print('New rules:', '\\\\documentclass' in js)
