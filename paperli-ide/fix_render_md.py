import subprocess

with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Find the exact function boundaries
start_marker = 'function renderMarkdown(text) {'
end_marker = '\nasync function renderMermaidBlocks'

start_idx = js.find(start_marker)
end_idx = js.find(end_marker, start_idx)

if start_idx == -1 or end_idx == -1:
    print(f"COULD NOT FIND: start={start_idx}, end={end_idx}")
    exit(1)

new_func = r'''function renderMarkdown(text) {
    if (!text) return '';

    // Fix common UTF-8 encoding artifacts from PDF extraction (Latin-1 misread as UTF-8)
    text = text
        .replace(/\u00e2\u0086\u0092/g, '\u2192').replace(/\u00e2\u0086\u0090/g, '\u2190')
        .replace(/\u00e2\u0086\u0091/g, '\u2191').replace(/\u00e2\u0086\u0093/g, '\u2193')
        .replace(/\u00c3\u00b7/g, '\u00f7').replace(/\u00c3\u0097/g, '\u00d7')
        .replace(/\u00e2\u008a\u0097/g, '\u2297').replace(/\u00e2\u0088\u0092/g, '\u2212')
        .replace(/\u00e2\u0089\u00a4/g, '\u2264').replace(/\u00e2\u0089\u00a5/g, '\u2265')
        .replace(/\u00e2\u008a\u0095/g, '\u2295').replace(/\u00e2\u0088\u0098/g, '\u2218')
        .replace(/\u00e2\u0080\u0099/g, '\u2019').replace(/\u00e2\u0080\u009c/g, '\u201c')
        .replace(/\u00e2\u0080\u009d/g, '\u201d').replace(/\u00e2\u0080\u0094/g, '\u2014')
        .replace(/\u00e2\u0080\u0093/g, '\u2013').replace(/\u00e2\u0080\u00a6/g, '\u2026')
        .replace(/\u00c2\u00b0/g, '\u00b0').replace(/\u00c2\u00b7/g, '\u00b7')
        .replace(/\u00c2\u00b1/g, '\u00b1').replace(/\u00c2\u00a0/g, ' ');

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
            const thead = `<thead>${makeRowHTML(tableRows[0], 'th')}</thead>`;
            const tbody = `<tbody>${tableRows.slice(2).map(r => makeRowHTML(r, 'td')).join('')}</tbody>`;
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
'''

js = js[:start_idx] + new_func + js[end_idx:]

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

# Syntax check
res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
if res.returncode == 0:
    print("SYNTAX OK - renderMarkdown successfully rewritten")
else:
    print("SYNTAX FAIL:", res.stderr[:500])
