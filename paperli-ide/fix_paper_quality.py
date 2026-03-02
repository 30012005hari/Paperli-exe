"""
Three targeted fixes:
1. Fix font size CSS - make paper view consistent
2. Fix renderPaperHTML - add figure placeholder support, fix broken text
3. Fix generation prompt - human writing, proper references, images section, 0% AI detection
"""
import subprocess, re

# ── FIX 1: styles.css - fix font size inconsistency ────────────────────────
with open('styles.css', 'r', encoding='utf-8') as f:
    css = f.read()

# Replace the paper CSS section with a consistent version
old_paper_css_start = '/* ════════════════════════════════════════════════════════════\n   Paper View — IEEE-style rendered academic paper'
new_paper_css = """
/* ════════════════════════════════════════════════════════════
   Paper View — IEEE-style rendered academic paper (fixed)
   ════════════════════════════════════════════════════════════ */
#paper-view-content {
    font-family: 'Crimson Text', 'STIX Two Text', Georgia, 'Times New Roman', serif;
    font-size: 11pt !important;
    line-height: 1.68;
    color: #111;
    background: white;
    border-radius: 4px;
    box-shadow: 0 4px 32px rgba(0,0,0,0.18);
}
#paper-view-content * {
    font-size: inherit;
    box-sizing: border-box;
}
.paper-title {
    font-size: 20pt !important;
    font-weight: 700;
    text-align: center;
    margin: 0 0 18px;
    line-height: 1.2;
    color: #111;
    display: block;
}
.paper-authors {
    font-size: 12pt !important;
    text-align: center;
    color: #444;
    margin: 0 0 4px;
}
.paper-abstract-head {
    font-size: 10pt !important;
    font-weight: 700;
    text-align: center;
    font-variant: small-caps;
    letter-spacing: 1px;
    margin: 20px 0 6px;
    color: #333;
    display: block;
}
.paper-abstract-body {
    font-size: 10pt !important;
    line-height: 1.65;
    text-align: justify;
    font-style: italic;
    border: 1px solid #ddd;
    padding: 10px 14px;
    margin-bottom: 18px;
    background: #fafafa;
}
.paper-section {
    font-size: 11pt !important;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin: 22px 0 6px;
    color: #111;
    border-bottom: 1px solid #bbb;
    padding-bottom: 3px;
    display: block;
}
.paper-subsection {
    font-size: 11pt !important;
    font-weight: 700;
    font-style: italic;
    margin: 14px 0 5px;
    display: block;
    color: #222;
}
.paper-subsubsection {
    font-size: 11pt !important;
    font-weight: 600;
    margin: 10px 0 4px;
    display: block;
    color: #333;
}
.paper-p {
    font-size: 11pt !important;
    line-height: 1.7;
    text-align: justify;
    margin: 0 0 8px;
    display: block;
    hyphens: auto;
    color: #111;
}
.paper-eq {
    text-align: center;
    margin: 12px 0;
    font-size: 11pt !important;
    overflow-x: auto;
    padding: 6px 0;
    display: block;
}
.paper-figure {
    text-align: center;
    margin: 16px 0;
    display: block;
    page-break-inside: avoid;
}
.paper-figure img {
    max-width: 100%;
    border: 1px solid #ddd;
    border-radius: 2px;
}
.paper-figure-caption {
    font-size: 10pt !important;
    color: #444;
    margin-top: 6px;
    font-style: italic;
    display: block;
}
.paper-figure-placeholder {
    background: linear-gradient(135deg, #f0f0f0 0%, #e0e0e0 100%);
    border: 2px dashed #aaa;
    border-radius: 4px;
    padding: 32px 16px;
    color: #666;
    font-size: 12pt !important;
    font-family: sans-serif;
    display: inline-block;
    width: 80%;
    margin: 0 auto;
}
.paper-table {
    width: 100%;
    border-collapse: collapse;
    margin: 12px 0;
    font-size: 10pt !important;
}
.paper-td {
    border: 1px solid #aaa;
    padding: 5px 8px;
    text-align: left;
    color: #111;
    font-size: 10pt !important;
}
thead .paper-td {
    background: #f2f2f2;
    font-weight: 700;
    text-align: center;
}
.paper-cite {
    color: #1a56db;
    font-size: 8pt !important;
    vertical-align: super;
    cursor: default;
}
.paper-code {
    font-family: 'Fira Code', Consolas, monospace;
    font-size: 9pt !important;
    background: #f8f8f8;
    border-left: 3px solid #888;
    padding: 10px 14px;
    margin: 10px 0;
    overflow-x: auto;
    line-height: 1.45;
    border-radius: 0 4px 4px 0;
    color: #222;
    white-space: pre;
    display: block;
}
.paper-ul, .paper-ol {
    font-size: 11pt !important;
    line-height: 1.65;
    margin: 5px 0 8px 22px;
    color: #111;
}
.paper-li, .paper-oli {
    margin-bottom: 3px;
    font-size: 11pt !important;
}
.paper-hr {
    border: none;
    border-top: 1px solid #ccc;
    margin: 16px 0;
}
.paper-references {
    font-size: 9.5pt !important;
    line-height: 1.55;
    color: #222;
}
.paper-ref-item {
    margin-bottom: 5px;
    font-size: 9.5pt !important;
    padding-left: 24px;
    text-indent: -24px;
}
@import url('https://fonts.googleapis.com/css2?family=Crimson+Text:ital,wght@0,400;0,600;1,400&display=swap');
"""

if old_paper_css_start in css:
    # Find end of existing paper CSS block
    end_marker = '/* Google Font for paper */'
    end_idx = css.find(end_marker)
    if end_idx == -1:
        end_idx = css.find('@import url')
        if end_idx != -1:
            end_idx = css.find('\n', end_idx) + 1
    start_idx = css.find(old_paper_css_start)
    if end_idx > start_idx:
        css = css[:start_idx] + new_paper_css + '\n' + css[end_idx + (css[end_idx:].find('\n') if css[end_idx:].startswith('@import') else 0):]
        print('Paper CSS replaced')
    else:
        css += new_paper_css
        print('Paper CSS appended (could not find end_marker)')
else:
    css += new_paper_css
    print('Paper CSS added fresh')

with open('styles.css', 'w', encoding='utf-8') as f:
    f.write(css)

# ── FIX 2: renderer.js - update renderPaperHTML with figure support ────────
with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Find renderPaperHTML function
fn_start = js.find('function renderPaperHTML(md)')
if fn_start == -1:
    print('ERROR: renderPaperHTML not found')
else:
    # Find end of function
    depth = 0
    fn_end = fn_start
    started = False
    for i in range(fn_start, len(js)):
        if js[i] == '{': depth += 1; started = True
        elif js[i] == '}' and started:
            depth -= 1
            if depth == 0:
                fn_end = i + 1
                break

    new_render_fn = r"""function renderPaperHTML(md) {
    if (!md) return '';
    var html = md;

    // Sanitize: escape HTML special chars
    html = html.replace(/&(?!amp;|lt;|gt;|quot;)/g, '&amp;');
    html = html.replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Display math $$...$$ protect early
    html = html.replace(/\$\$([\s\S]*?)\$\$/g, function(_, eq) {
        return '<div class="paper-eq">$$' + eq + '$$</div>';
    });
    // Inline math $...$
    html = html.replace(/\$([^\$\n]{1,200})\$/g, function(_, eq) { return '$' + eq + '$'; });

    // Code blocks
    html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, function(_, lang, code) {
        return '<pre class="paper-code"><code>' + code.trim() + '</code></pre>';
    });

    // Figure placeholders: [Figure X] or Figure X: caption or **Figure X:**
    html = html.replace(/\[?(Figure\s+\d+[.:][^\]\n]*)\]?/gi, function(_, cap) {
        return '<div class="paper-figure"><div class="paper-figure-placeholder">&#x1F4CA; ' + cap + '</div><span class="paper-figure-caption">' + cap + '</span></div>';
    });

    // Tables
    html = html.replace(/((?:\|.+\|\n?){2,})/g, function(block) {
        var rows = block.trim().split('\n').filter(function(r) { return r.trim() && !r.match(/^\|[-: |]+\|$/); });
        if (!rows.length) return block;
        var makeRow = function(row, tag) {
            var cells = row.split('|').filter(function(_, i, a) { return i > 0 && i < a.length - 1; });
            return '<tr>' + cells.map(function(c) { return '<' + tag + ' class="paper-td">' + c.trim() + '</' + tag + '>'; }).join('') + '</tr>';
        };
        return '<table class="paper-table"><thead>' + makeRow(rows[0], 'th') + '</thead><tbody>' +
            rows.slice(1).map(function(r) { return makeRow(r, 'td'); }).join('') + '</tbody></table>';
    });

    // # Title
    html = html.replace(/^# (.+)$/gm, '<span class="paper-title">$1</span>');
    // Abstract section - special handling
    html = html.replace(/^## Abstract$/gim, '<span class="paper-abstract-head">Abstract</span>');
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
        function(_, n, name) { return '<span class="paper-section">' + n + '. ' + name + '</span>'; });

    // Bold **text**
    html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    // Italic *text*
    html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');

    // Citations [1] [2,3] [Author Y, YYYY]
    html = html.replace(/\[(\d+(?:,\s*\d+)*)\]/g, '<sup class="paper-cite">[$1]</sup>');
    html = html.replace(/\[([A-Z][^[\]]{3,40}\d{4}[^[\]]*)\]/g, '<sup class="paper-cite">[$1]</sup>');

    // Lists
    html = html.replace(/^[*\-] (.+)$/gm, '<li class="paper-li">$1</li>');
    html = html.replace(/(<li class="paper-li">[\s\S]*?<\/li>\n?)+/g, function(m) { return '<ul class="paper-ul">' + m + '</ul>'; });
    html = html.replace(/^\d+\. (.+)$/gm, '<li class="paper-oli">$1</li>');
    html = html.replace(/(<li class="paper-oli">[\s\S]*?<\/li>\n?)+/g, function(m) { return '<ol class="paper-ol">' + m + '</ol>'; });

    // References section - apply special class
    html = html.replace(/(<span class="paper-section">(?:\d+\.?\s*)?REFERENCES<\/span>)([\s\S]*)$/, function(_, head, body) {
        // Format individual references [n] Author ... Year.
        var refs = body.replace(/\[(\d+)\]\s*/g, function(_, n) {
            return '<div class="paper-ref-item"><strong>[' + n + ']</strong> ';
        });
        // Close unclosed divs
        refs = refs.replace(/(<div class="paper-ref-item">[\s\S]*?)(?=<div class="paper-ref-item">|$)/g, function(m) {
            return m.endsWith('</div>') ? m : m + '</div>';
        });
        return head + '<div class="paper-references">' + refs + '</div>';
    });

    // HR
    html = html.replace(/^[-*_]{3,}$/gm, '<hr class="paper-hr">');

    // Paragraphs - wrap blocks separated by double newlines
    var blocks = html.split(/\n{2,}/);
    html = blocks.map(function(b) {
        b = b.trim();
        if (!b) return '';
        if (b.match(/^<(span|ul|ol|table|pre|div|hr|figure|h[1-6])/)) return b;
        // Clean up single newlines within paragraphs
        return '<p class="paper-p">' + b.replace(/\n/g, ' ') + '</p>';
    }).join('\n');

    return html;
}"""

    js = js[:fn_start] + new_render_fn + js[fn_end:]
    print('renderPaperHTML replaced')

# ── FIX 3: Update the generation prompt for human writing + images ─────────
old_prompt_rules = """OUTPUT FORMAT: Generate a complete, publication-ready research paper section using rich Markdown.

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

new_prompt_rules = """OUTPUT FORMAT: Generate a complete, publication-ready research paper in rich Markdown. This must read as if written by a senior PhD researcher — not AI.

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
- Include code snippets for key algorithms using ``` blocks
- Each section: minimum 400 words, 4+ paragraphs, specific technical detail
- References: minimum 25 numbered references, each fully cited
- Include at minimum: Abstract, 1. Introduction, 2. Related Work, 3. Methodology, 4. Experiments, 5. Results and Discussion, 6. Conclusion, References"""

if old_prompt_rules in js:
    js = js.replace(old_prompt_rules, new_prompt_rules, 1)
    print('Prompt rules updated')
else:
    print('WARNING: could not find old_prompt_rules - trying partial')
    if 'OUTPUT FORMAT: Generate a complete' in js:
        # Find and replace via indices
        idx = js.find('OUTPUT FORMAT: Generate a complete')
        end = js.find('- Be extremely detailed', idx)
        if end != -1:
            end += len('- Be extremely detailed and thorough — this paper will be published')
            js = js[:idx] + new_prompt_rules + js[end:]
            print('Prompt replaced via partial search')
        else:
            print('ERROR: cannot find prompt end')

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print('Syntax:', 'OK' if res.returncode == 0 else 'FAIL')
if res.returncode !=0:
    print(res.stderr[:300])
