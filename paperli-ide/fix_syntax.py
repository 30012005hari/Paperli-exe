import re

with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Remove the broken showLatexPane and renderLatexPreview and cleanLatex functions
# Find start of this section
start_marker = '// ═══════════════════════════════════════════════════════════════════════════\n// LATEX SPLIT PANE'
end_marker_candidates = [
    '// ═══════════════════════════════════════════════════════════════════════════\n// STATUS BAR',
    '// STATUS BAR',
    '// ═══════════════════════════════════════════════════════════════════════════\n// MARKDOWN',
]

start_idx = js.find(start_marker)
end_idx = -1
for em in end_marker_candidates:
    idx = js.find(em)
    if idx != -1 and idx > start_idx:
        end_idx = idx
        break

if start_idx != -1 and end_idx != -1:
    removed = js[start_idx:end_idx]
    print(f'Removing {len(removed)} chars of broken LaTeX code from pos {start_idx} to {end_idx}')
    js = js[:start_idx] + js[end_idx:]
else:
    print(f'WARNING: start={start_idx}, end={end_idx}')
    # Try simpler removal
    if 'function showLatexPane' in js:
        # Remove from function showLatexPane to function cleanLatex end
        s = js.find('function showLatexPane')
        # Find the end of cleanLatex function
        e = js.find('function cleanLatex')
        if e != -1:
            # Skip past the function
            depth = 0
            i = e
            found_start = False
            for i in range(e, len(js)):
                if js[i] == '{': depth += 1; found_start = True
                elif js[i] == '}' and found_start:
                    depth -= 1
                    if depth == 0:
                        e = i + 1
                        break
            js = js[:s] + js[e:]
            print(f'Removed showLatexPane..cleanLatex block')

print('Syntax check...')
import subprocess
result = subprocess.run(['node', '-e', 
    "const v=require('vm');try{new v.Script(require('fs').readFileSync('renderer_test.js','utf-8'));console.log('OK')}catch(e){console.log('ERR:',e.message)}"],
    capture_output=True, text=True, cwd='.')

# Write clean replacements as raw JS (no Python string escaping issues)
clean_latex_js = r"""
// ═══════════════════════════════════════════════════════════════════════════
// LATEX SPLIT PANE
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
                state._latexEditorInstance.onDidChangeModelContent(function() {
                    state._latexSource = state._latexEditorInstance.getValue();
                    renderLatexPreview(state._latexSource);
                });
            } catch(e) {
                editorEl.innerHTML = '<pre style="font:11px/1.6 monospace;color:#cdd6f4;padding:16px;overflow:auto;height:100%;white-space:pre;">' +
                    latexSource.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') + '</pre>';
            }
        } else {
            editorEl.innerHTML = '<pre style="font:11px/1.6 monospace;color:#cdd6f4;padding:16px;overflow:auto;height:100%;white-space:pre;">' +
                latexSource.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') + '</pre>';
        }
    }
    renderLatexPreview(latexSource);

    if (!state._latexBtnsWired) {
        state._latexBtnsWired = true;
        document.getElementById('btn-download-tex') && document.getElementById('btn-download-tex').addEventListener('click', function() {
            var src = state._latexEditorInstance ? state._latexEditorInstance.getValue() : state._latexSource || '';
            var blob = new Blob([src], { type: 'application/x-latex' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            var t = (document.getElementById('write-title') ? document.getElementById('write-title').value : 'paper').replace(/\s+/g,'_') || 'paper';
            a.download = t + '.tex';
            a.click();
            URL.revokeObjectURL(url);
        });
        document.getElementById('btn-copy-latex') && document.getElementById('btn-copy-latex').addEventListener('click', function() {
            var src = state._latexEditorInstance ? state._latexEditorInstance.getValue() : state._latexSource || '';
            navigator.clipboard.writeText(src).then(function() {
                var btn = document.getElementById('btn-copy-latex');
                if (btn) { btn.textContent = '✓ Copied!'; setTimeout(function(){ btn.textContent = '📋 Copy'; }, 2000); }
            });
        });
    }
}

function renderLatexPreview(latex) {
    var preview = document.getElementById('latex-preview-content');
    if (!preview) return;

    // Extract title/author/abstract
    var titleM = latex.match(/\\title\{([\s\S]*?)\}/);
    var authorM = latex.match(/\\author\{([\s\S]*?)\}/);
    var abstractM = latex.match(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/);

    var out = '<div style="column-span:all;text-align:center;margin-bottom:24px;">';
    if (titleM) out += '<h1 style="font-size:18px;font-weight:700;line-height:1.3;margin:0 0 8px;">' + cleanTex(titleM[1]) + '</h1>';
    if (authorM) out += '<p style="font-size:13px;color:#444;margin:0 0 4px;">' + cleanTex(authorM[1]) + '</p>';
    out += '</div>';

    if (abstractM) {
        out += '<div style="column-span:all;border-top:1px solid #ccc;padding-top:12px;margin-bottom:16px;"><p style="font-size:11px;font-weight:700;text-align:center;margin:0 0 6px;text-transform:uppercase;letter-spacing:1px;">Abstract</p>';
        out += '<p style="font-size:12px;line-height:1.65;text-align:justify;">' + cleanTex(abstractM[1].trim()) + '</p></div>';
    }

    // Get body (after \maketitle or after \begin{document})
    var body = latex.replace(/[\s\S]*?\\begin\{document\}/, '').replace(/\\maketitle/, '').replace(/\\end\{document\}[\s\S]*/, '');
    body = body.replace(/\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/, '');

    // Sections
    body = body.replace(/\\section\*?\{([^}]+)\}/g, '<h2 style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;margin:18px 0 6px;border-bottom:1px solid #ddd;padding-bottom:4px;column-span:all;">$1</h2>');
    body = body.replace(/\\subsection\*?\{([^}]+)\}/g, '<h3 style="font-size:12px;font-weight:600;font-style:italic;margin:12px 0 4px;">$1</h3>');
    body = body.replace(/\\subsubsection\*?\{([^}]+)\}/g, '<h4 style="font-size:11px;font-weight:600;margin:8px 0 3px;">$1</h4>');

    // Equations → MathJax
    body = body.replace(/\\begin\{equation\*?\}([\s\S]*?)\\end\{equation\*?\}/g, function(_,eq){ return '<p style="text-align:center;margin:10px 0;">$$' + eq.trim() + '$$</p>'; });
    body = body.replace(/\\begin\{align\*?\}([\s\S]*?)\\end\{align\*?\}/g, function(_,eq){ return '<p style="text-align:center;margin:10px 0;">$$\\begin{aligned}' + eq.trim() + '\\end{aligned}$$</p>'; });

    // Lists
    body = body.replace(/\\begin\{itemize\}([\s\S]*?)\\end\{itemize\}/g, function(_,items){
        return '<ul style="margin:6px 0 10px 18px;font-size:12px;">' + items.replace(/\\item\s/g,'<li>').replace(/<li>([^<]*)/g,'<li>$1</li>') + '</ul>';
    });
    body = body.replace(/\\begin\{enumerate\}([\s\S]*?)\\end\{enumerate\}/g, function(_,items){
        return '<ol style="margin:6px 0 10px 18px;font-size:12px;">' + items.replace(/\\item\s/g,'<li>').replace(/<li>([^<]*)/g,'<li>$1</li>') + '</ol>';
    });

    // Citations, formatting
    body = body.replace(/\\cite\{([^}]+)\}/g,'<sup style="color:#1a73e8;">[$1]</sup>');
    body = body.replace(/\\textbf\{([^}]+)\}/g,'<strong>$1</strong>');
    body = body.replace(/\\emph\{([^}]+)\}/g,'<em>$1</em>');
    body = body.replace(/\\textit\{([^}]+)\}/g,'<em>$1</em>');
    body = body.replace(/\\texttt\{([^}]+)\}/g,'<code style="font-family:monospace;font-size:11px;background:#f0f0f0;padding:1px 3px;">$1</code>');

    // Paragraphs
    body = body.replace(/\n{2,}/g, '</p><p style="font-size:12px;line-height:1.72;text-align:justify;margin:0 0 8px;">');

    // Strip remaining commands
    body = body.replace(/\\[a-zA-Z]+\*?\{[^}]*\}/g,'').replace(/\\[a-zA-Z]+\*/g,'').replace(/\\[a-zA-Z]+/g,'').replace(/[{}]/g,'');

    out += '<p style="font-size:12px;line-height:1.72;text-align:justify;margin:0 0 8px;">' + body.trim() + '</p>';
    preview.innerHTML = out;

    // Typeset MathJax
    if (window.MathJax) {
        if (window.MathJax.typesetPromise) window.MathJax.typesetPromise([preview]);
        else if (window.MathJax.typeset) window.MathJax.typeset([preview]);
    }
}

function cleanTex(s) {
    return s.replace(/\\textbf\{([^}]+)\}/g,'<strong>$1</strong>').replace(/\\emph\{([^}]+)\}/g,'<em>$1</em>')
            .replace(/\\textit\{([^}]+)\}/g,'<em>$1</em>').replace(/\\[a-zA-Z]+\{[^}]*\}/g,'').replace(/\\[a-zA-Z]+/g,'').replace(/[{}]/g,'').trim();
}

"""

# Insert the clean JS where the broken one was removed
if start_idx != -1 and end_idx != -1:
    insert_pos = start_idx
else:
    # Find STATUS BAR section and insert before it
    insert_pos = js.find('// STATUS BAR')
    if insert_pos == -1:
        insert_pos = len(js)

js = js[:insert_pos] + clean_latex_js + '\n' + js[insert_pos:]
print('Clean JS inserted at pos', insert_pos)

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

# Verify
result = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True, cwd='.')
print('Syntax check stdout:', result.stdout)
print('Syntax check stderr:', result.stderr[:200] if result.stderr else 'none')
print('Return code:', result.returncode)
if result.returncode == 0:
    print('✅ Syntax OK!')
else:
    print('❌ Still has syntax error')
