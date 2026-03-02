import re

# ══════════════════════════════════════════════════════
# 1. Add renderMarkdown to renderer.js
# ══════════════════════════════════════════════════════
with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

render_fn = '''
// ═══════════════════════════════════════════════════════════════════════════
// MARKDOWN → HTML RENDERER (IEEE-style academic output)
// ═══════════════════════════════════════════════════════════════════════════
function renderMarkdown(text) {
    if (!text) return '';
    // Escape dangerous tags but keep structure
    let html = text
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Code blocks ```lang ... ```
    html = html.replace(/```(\\w*)\\n?([\\s\\S]*?)```/g, (_, lang, code) =>
        `<pre class="md-codeblock"><code class="lang-${lang || 'text'}">${code.trim()}</code></pre>`);

    // Inline code `code`
    html = html.replace(/`([^`]+)`/g, '<code class="md-code">$1</code>');

    // Bold **text**
    html = html.replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>');

    // Italic *text* or _text_
    html = html.replace(/\\*([^*]+)\\*/g, '<em>$1</em>');
    html = html.replace(/_([^_]+)_/g, '<em>$1</em>');

    // H1 # heading
    html = html.replace(/^# (.+)$/gm, '<h1 class="md-h1">$1</h1>');
    // H2 ## heading
    html = html.replace(/^## (.+)$/gm, '<h2 class="md-h2">$1</h2>');
    // H3 ### heading
    html = html.replace(/^### (.+)$/gm, '<h3 class="md-h3">$1</h3>');
    // H4
    html = html.replace(/^#### (.+)$/gm, '<h4 class="md-h4">$1</h4>');

    // Bold-style section headers (**Title** on its own line)
    html = html.replace(/^<strong>(.+)<\\/strong>$/gm, '<h2 class="md-h2">$1</h2>');

    // Horizontal rules ---
    html = html.replace(/^[-*_]{3,}$/gm, '<hr class="md-hr">');

    // Tables |col|col|  (simple)
    html = html.replace(/((?:\\|.+\\|\\n?)+)/g, (block) => {
        const rows = block.trim().split('\\n').filter(r => r.trim() && !r.match(/^\\|[-: |]+\\|$/));
        if (rows.length < 1) return block;
        const makeRow = (row, tag) => {
            const cells = row.split('|').filter((_, i, a) => i > 0 && i < a.length - 1);
            return '<tr>' + cells.map(c => `<${tag} class="md-td">${c.trim()}</${tag}>`).join('') + '</tr>';
        };
        return '<table class="md-table"><thead>' + makeRow(rows[0], 'th') + '</thead><tbody>' +
            rows.slice(1).map(r => makeRow(r, 'td')).join('') + '</tbody></table>';
    });

    // Unordered lists  * item or - item
    html = html.replace(/^[*-] (.+)$/gm, '<li class="md-li">$1</li>');
    html = html.replace(/(<li[^>]*>.*<\\/li>\\n?)+/g, m => `<ul class="md-ul">${m}</ul>`);

    // Ordered lists  1. item
    html = html.replace(/^\\d+\\. (.+)$/gm, '<li class="md-oli">$1</li>');
    html = html.replace(/(<li class="md-oli">[\\s\\S]*?<\\/li>\\n?)+/g, m => `<ol class="md-ol">${m}</ol>`);

    // References [n] pattern → superscript
    html = html.replace(/\\[(\\d+)\\]/g, '<sup class="md-ref">[$1]</sup>');

    // Blockquotes > text
    html = html.replace(/^&gt; (.+)$/gm, '<blockquote class="md-quote">$1</blockquote>');

    // Links [text](url)
    html = html.replace(/\\[([^\\]]+)\\]\\(([^)]+)\\)/g, '<a href="$2" class="md-link" target="_blank">$1</a>');

    // Double newlines → paragraphs
    const blocks = html.split(/\\n{2,}/);
    html = blocks.map(b => {
        b = b.trim();
        if (!b) return '';
        if (b.match(/^<(h[1-6]|ul|ol|li|table|pre|blockquote|hr)/)) return b;
        return '<p class="md-p">' + b.replace(/\\n/g, '<br>') + '</p>';
    }).join('\\n');

    return html;
}
'''

if 'function renderMarkdown' not in js:
    # Add before the first use of renderMarkdown
    idx = js.find('renderMarkdown(')
    if idx != -1:
        # Find start of the function that contains this call
        # Insert right before the STATUS BAR section or at a logical point
        insert_marker = '// STATUS BAR'
        if insert_marker in js:
            js = js.replace('// STATUS BAR', render_fn + '\n// STATUS BAR', 1)
        else:
            # Add at end
            js += render_fn
        print('renderMarkdown added')
    else:
        print('WARNING: renderMarkdown not called anywhere')
else:
    print('renderMarkdown already exists - updating it')
    # Replace existing function
    start = js.find('function renderMarkdown(')
    if start != -1:
        depth = 0
        end = start
        for i in range(start, len(js)):
            if js[i] == '{': depth += 1
            elif js[i] == '}':
                depth -= 1
                if depth == 0:
                    end = i + 1
                    break
        js = js[:start] + render_fn.strip() + js[end:]
        print('renderMarkdown replaced')

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

print('renderer.js done, renderMarkdown present:', 'function renderMarkdown' in js)

# ══════════════════════════════════════════════════════
# 2. Add IEEE paper CSS to styles.css
# ══════════════════════════════════════════════════════
with open('styles.css', 'r', encoding='utf-8') as f:
    css = f.read()

paper_css = """
/* ════════════════════════════════════════
   IEEE-style Markdown / Paper Rendering
   ════════════════════════════════════════ */
.md-h1 {
    font-size: 18px;
    font-weight: 700;
    color: var(--text-primary);
    margin: 24px 0 8px;
    padding-bottom: 6px;
    border-bottom: 1px solid var(--border);
    text-align: center;
    letter-spacing: 0.5px;
}
.md-h2 {
    font-size: 14px;
    font-weight: 700;
    color: var(--text-primary);
    margin: 20px 0 6px;
    text-transform: uppercase;
    letter-spacing: 0.8px;
}
.md-h3 {
    font-size: 13px;
    font-weight: 600;
    color: var(--accent);
    margin: 14px 0 4px;
    font-style: italic;
}
.md-h4 {
    font-size: 12px;
    font-weight: 600;
    color: var(--text-secondary);
    margin: 10px 0 4px;
}
.md-p {
    font-size: 13px;
    line-height: 1.75;
    color: var(--text-primary);
    margin: 0 0 10px;
    text-align: justify;
}
.md-codeblock {
    background: #1a1a2e;
    border: 1px solid var(--border);
    border-left: 3px solid var(--accent);
    border-radius: 4px;
    padding: 12px 16px;
    overflow-x: auto;
    margin: 12px 0;
    font-family: var(--mono);
    font-size: 11px;
    line-height: 1.6;
    color: #cdd6f4;
    white-space: pre;
}
.md-code {
    background: rgba(100,110,130,0.2);
    border-radius: 3px;
    padding: 1px 5px;
    font-family: var(--mono);
    font-size: 12px;
    color: #89dceb;
}
.md-ul, .md-ol {
    margin: 6px 0 10px 20px;
    padding: 0;
}
.md-li, .md-oli {
    font-size: 13px;
    line-height: 1.65;
    color: var(--text-primary);
    margin-bottom: 3px;
}
.md-table {
    width: 100%;
    border-collapse: collapse;
    margin: 12px 0;
    font-size: 12px;
}
.md-td {
    border: 1px solid var(--border);
    padding: 6px 10px;
    text-align: left;
    color: var(--text-primary);
}
thead .md-td {
    background: var(--accent-soft);
    font-weight: 600;
    color: var(--accent);
}
.md-ref {
    color: var(--accent);
    font-size: 10px;
    cursor: default;
}
.md-link {
    color: var(--accent);
    text-decoration: none;
}
.md-link:hover { text-decoration: underline; }
.md-hr {
    border: none;
    border-top: 1px solid var(--border);
    margin: 16px 0;
}
.md-quote {
    border-left: 3px solid var(--accent);
    margin: 0 0 10px 0;
    padding: 6px 12px;
    background: var(--accent-soft);
    color: var(--text-secondary);
    font-style: italic;
    font-size: 12px;
}
.analysis-section {
    max-width: 860px;
    margin: 0 auto;
    padding: 24px 32px;
    font-family: 'Georgia', 'Times New Roman', serif;
}
"""

if '.md-h1' not in css:
    css += paper_css
    with open('styles.css', 'w', encoding='utf-8') as f:
        f.write(css)
    print('Paper CSS added to styles.css')
else:
    print('Paper CSS already present')
