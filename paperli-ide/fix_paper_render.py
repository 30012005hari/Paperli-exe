"""
Fix paper writer to generate formatted markdown → render as beautiful paper HTML.
1. Revert prompt from LaTeX back to structured markdown
2. Add paper-view panel to editor area (IEEE two-column look in HTML/CSS)
3. Wire Generate button to render in center and show Download PDF button
"""
import subprocess

# ── 1. Fix the prompt back to structured markdown ─────────────────────────
with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Replace the LaTeX output format rule with markdown
old_format = """OUTPUT FORMAT: Generate COMPLETE, VALID IEEE LaTeX code. Start with \\\\documentclass{IEEEtran} and end with \\\\end{document}.

CRITICAL RULES:
- Output ONLY LaTeX code — no markdown, no explanations outside comments
- Use \\\\documentclass[conference]{IEEEtran} for conference or \\\\documentclass[journal]{IEEEtran} for journal
- Include proper preamble: \\\\usepackage{amsmath,amssymb,graphicx,hyperref,booktabs,cite}
- Write equations using \\\\begin{equation}...\\\\end{equation} and inline math with $...$
- Include realistic \\\\bibliographystyle{IEEEtran} and \\\\bibliography{references}
- Use \\\\section, \\\\subsection, \\\\subsubsection properly
- ALL sections must have substantial, detailed academic prose (minimum 3 paragraphs each)
- Use \\\\cite{key} for references, \\\\label and \\\\ref for cross-references
- Include at minimum: Abstract, Introduction, Related Work, Methodology, Results, Conclusion, References
- Write mathematical formulations for all algorithms, loss functions, architectures
- Never use AI-giveaway phrases; write with authentic academic voice using "we" and "our"
- Be very detailed — this paper will be submitted for publication"""

new_format = """OUTPUT FORMAT: Generate a complete, publication-ready research paper section using rich Markdown.

CRITICAL RULES:
- Use ## for section headers, ### for subsections
- Write equations using $...$ for inline math and $$...$$ for display equations  
- Use standard citation format [Author et al., Year] or [1], [2] etc.
- Use **bold** for key terms, *italic* for emphasis
- Use proper tables with | col | col | format
- Include code blocks with ```python ... ``` when showing algorithms
- ALL sections must have substantial detailed academic prose (minimum 4 paragraphs each)
- Use first-person plural "we", "our" as researchers do in papers
- Include SPECIFIC numerical results, equations, architecture details
- Write mathematical formulations for ALL algorithms and loss functions
- Include at minimum: Abstract, Introduction, Related Work, Methodology, Results, Conclusion, References
- References section: number each ref [1] Author, Title, Venue, Year
- Avoid ALL AI-giveaway phrases
- Be extremely detailed and thorough — this paper will be published"""

if old_format in js:
    js = js.replace(old_format, new_format, 1)
    print('Prompt updated to markdown format')
elif 'Output ONLY LaTeX code' in js:
    # Try partial match
    idx = js.find('Output ONLY LaTeX code')
    # Find surrounding block
    block_start = js.rfind('OUTPUT FORMAT:', 0, idx)
    block_end = js.find('- Be very detailed', idx) + len('- Be very detailed \u2014 this paper will be submitted for publication')
    if block_start != -1 and block_end > block_start:
        js = js[:block_start] + new_format + js[block_end:]
        print('Prompt replaced via partial match')
    else:
        print('WARNING: cannot find prompt block')
else:
    print('Prompt already updated or not found - checking...')
    if 'display equations' in js:
        print('New format already present')
    else:
        print('ERROR: Cannot find old format')

# ── 2. Fix the output handler: remove LaTeX detection, always use paper render ─
# Find the isLatex detection block we added
old_output = r"""        // After generation: show LaTeX properly or render markdown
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

new_output = r"""        // Render paper directly in the center panel
        output.innerHTML = '<div style="text-align:center;padding:12px;">' +
            '<span style="font-size:12px;color:#6a9955;">✅ Paper generated!</span> ' +
            '<button id="btn-view-paper-now" style="background:var(--accent);color:#fff;border:none;border-radius:6px;padding:6px 16px;cursor:pointer;font-size:11px;margin-left:8px;">📄 View Paper</button>' +
            '<button id="btn-download-pdf-now" style="background:transparent;color:var(--accent);border:1px solid var(--accent);border-radius:6px;padding:6px 14px;cursor:pointer;font-size:11px;margin-left:6px;">⬇ PDF</button>' +
            '</div>';
        openPaperView(response);
        setTimeout(function() {
            var vb = document.getElementById('btn-view-paper-now');
            var db = document.getElementById('btn-download-pdf-now');
            if (vb) vb.addEventListener('click', function() { openPaperView(response); });
            if (db) db.addEventListener('click', function() { downloadPaperPDF(response); });
        }, 100);"""

if old_output in js:
    js = js.replace(old_output, new_output, 1)
    print('Output handler replaced')
elif 'After generation: show LaTeX' in js:
    # Find and replace via line search
    lines = js.split('\n')
    for i, l in enumerate(lines):
        if 'After generation: show LaTeX' in l:
            # Find end of this if-else block
            depth = 0
            start = i
            for j in range(i, min(i + 30, len(lines))):
                depth += lines[j].count('{') - lines[j].count('}')
                if depth <= 0 and j > start:
                    lines[start:j+1] = new_output.split('\n')
                    print(f'Output handler replaced via line search at {start}')
                    break
            break
    js = '\n'.join(lines)
else:
    # Just replace before the tab-creation code
    old_tabs = "        output.innerHTML = `<div class=\"analysis-section\">${renderMarkdown(response)}</div>`;"
    if old_tabs in js:
        js = js.replace(old_tabs, new_output, 1)
        print('Output replaced via fallback')
    else:
        print('ERROR: Cannot find output handler')

# ── 3. Add openPaperView function ──────────────────────────────────────────
paper_view_fn = r"""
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

    // Add/select tab
    var tabsScroll = document.querySelector('.tabs-scroll');
    if (tabsScroll && !tabsScroll.querySelector('.tab[data-path="paper-view"]')) {
        var tab = document.createElement('div');
        tab.className = 'tab active';
        tab.dataset.path = 'paper-view';
        tab.innerHTML = '<span class="tab-icon" style="color:#e8a838;">P</span><span class="tab-name">Paper</span><button class="tab-close" data-path="paper-view">x</button>';
        tab.addEventListener('click', function() { openPaperView(state._paperSource || ''); });
        tabsScroll.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
        tabsScroll.appendChild(tab);
    } else if (tabsScroll) {
        tabsScroll.querySelectorAll('.tab').forEach(function(t) { t.classList.remove('active'); });
        var pt = tabsScroll.querySelector('.tab[data-path="paper-view"]');
        if (pt) pt.classList.add('active');
    }
}

function renderPaperHTML(md) {
    // Render markdown as professional academic paper HTML
    var html = md || '';

    // Display math $$...$$ - protect before other processing
    html = html.replace(/\$\$([\s\S]*?)\$\$/g, function(_, eq) {
        return '<div class="paper-eq">$$' + eq + '$$</div>';
    });
    // Inline math $...$
    html = html.replace(/\$([^\$\n]+)\$/g, function(_, eq) { return '$' + eq + '$'; });

    // Code blocks
    html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, function(_, lang, code) {
        return '<pre class="paper-code"><code>' + code.replace(/</g,'&lt;').replace(/>/g,'&gt;') + '</code></pre>';
    });

    // Tables
    html = html.replace(/((?:\|.+\|\n?)+)/g, function(block) {
        var rows = block.trim().split('\n').filter(function(r) { return r.trim() && !r.match(/^\|[-: |]+\|$/); });
        if (!rows.length) return block;
        var makeRow = function(row, tag) {
            var cells = row.split('|').filter(function(_, i, a) { return i > 0 && i < a.length - 1; });
            return '<tr>' + cells.map(function(c) { return '<' + tag + ' class="paper-td">' + c.trim() + '</' + tag + '>'; }).join('') + '</tr>';
        };
        return '<table class="paper-table"><thead>' + makeRow(rows[0],'th') + '</thead><tbody>' + rows.slice(1).map(function(r){ return makeRow(r,'td'); }).join('') + '</tbody></table>';
    });

    // H1 # Title — centered, full-span
    html = html.replace(/^# (.+)$/gm, '<h1 class="paper-title">$1</h1>');
    // Abstract
    html = html.replace(/^## Abstract$/gim, '<h2 class="paper-abstract-head">Abstract</h2>');
    // H2 sections
    html = html.replace(/^## (.+)$/gm, '<h2 class="paper-section">$1</h2>');
    // H3 subsections
    html = html.replace(/^### (.+)$/gm, '<h3 class="paper-subsection">$1</h3>');
    // H4
    html = html.replace(/^#### (.+)$/gm, '<h4 class="paper-subsubsection">$1</h4>');

    // Bold / italic
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');

    // Citations [n] — superscript
    html = html.replace(/\[(\d+)\]/g, '<sup class="paper-cite">[$1]</sup>');
    // Author citations [Author et al., YYYY]
    html = html.replace(/\[([A-Z][^[\]]+\d{4}[^[\]]*)\]/g, '<sup class="paper-cite">[$1]</sup>');

    // Lists
    html = html.replace(/^[*-] (.+)$/gm, '<li class="paper-li">$1</li>');
    html = html.replace(/(<li class="paper-li">[\s\S]*?<\/li>\n?)+/g, function(m){ return '<ul class="paper-ul">' + m + '</ul>'; });
    html = html.replace(/^\d+\. (.+)$/gm, '<li class="paper-oli">$1</li>');
    html = html.replace(/(<li class="paper-oli">[\s\S]*?<\/li>\n?)+/g, function(m){ return '<ol class="paper-ol">' + m + '</ol>'; });

    // HR
    html = html.replace(/^[-*_]{3,}$/gm, '<hr class="paper-hr">');

    // Paragraphs
    var blocks = html.split(/\n{2,}/);
    html = blocks.map(function(b) {
        b = b.trim();
        if (!b) return '';
        if (b.match(/^<(h[1-6]|ul|ol|table|pre|div|hr|figure)/)) return b;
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
    setTimeout(function() { win.print(); }, 1500);
}
"""

if 'function openPaperView' not in js:
    marker = '// LATEX EDITOR HELPERS'
    if marker in js:
        js = js.replace(marker, paper_view_fn + '\n// LATEX EDITOR HELPERS', 1)
    else:
        marker2 = '// ═══════════════════════════════════════════════════════════════════════════\n// MENU BAR'
        if marker2 in js:
            js = js.replace(marker2, paper_view_fn + '\n' + marker2, 1)
        else:
            js = js + paper_view_fn
    print('openPaperView added')

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print('Syntax:', 'OK' if res.returncode == 0 else 'FAIL')
if res.returncode != 0:
    print(res.stderr[:400])
