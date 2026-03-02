import subprocess

# Add paper view CSS to styles.css
with open('styles.css', 'r', encoding='utf-8') as f:
    css = f.read()

paper_css = """
/* ════════════════════════════════════════════════════════════
   Paper View — IEEE-style rendered academic paper
   ════════════════════════════════════════════════════════════ */
#paper-view-content {
    font-family: 'Crimson Text', 'STIX Two Text', 'Linux Libertine', Georgia, 'Times New Roman', serif;
    font-size: 13pt;
    line-height: 1.65;
    color: #111;
    background: white;
    border-radius: 4px;
    box-shadow: 0 4px 32px rgba(0,0,0,0.18);
}

.paper-title {
    font-size: 22pt;
    font-weight: 700;
    text-align: center;
    margin: 0 0 20px;
    line-height: 1.25;
    color: #111;
}

.paper-abstract-head {
    font-size: 11pt;
    font-weight: 700;
    text-align: center;
    font-variant: small-caps;
    letter-spacing: 1px;
    margin: 24px 0 8px;
    color: #333;
}

.paper-section {
    font-size: 12pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    margin: 28px 0 8px;
    color: #111;
    border-bottom: 1px solid #ccc;
    padding-bottom: 4px;
}

.paper-subsection {
    font-size: 11.5pt;
    font-weight: 700;
    font-style: italic;
    margin: 18px 0 6px;
    color: #222;
}

.paper-subsubsection {
    font-size: 11pt;
    font-weight: 600;
    margin: 12px 0 4px;
    color: #333;
}

.paper-p {
    font-size: 11pt;
    line-height: 1.72;
    text-align: justify;
    margin: 0 0 10px;
    hyphens: auto;
    color: #111;
}

.paper-eq {
    text-align: center;
    margin: 14px 0;
    font-size: 11pt;
    overflow-x: auto;
}

.paper-table {
    width: 100%;
    border-collapse: collapse;
    margin: 14px 0;
    font-size: 10pt;
    caption-side: top;
}

.paper-td {
    border: 1px solid #aaa;
    padding: 5px 8px;
    text-align: left;
    color: #111;
}

thead .paper-td {
    background: #f2f2f2;
    font-weight: 700;
    text-align: center;
}

.paper-cite {
    color: #1a56db;
    font-size: 8pt;
    vertical-align: super;
    cursor: default;
}

.paper-code {
    font-family: 'Fira Code', 'Cascadia Code', Consolas, monospace;
    font-size: 9pt;
    background: #f8f8f8;
    border-left: 3px solid #888;
    padding: 10px 14px;
    margin: 12px 0;
    overflow-x: auto;
    line-height: 1.5;
    border-radius: 0 4px 4px 0;
    color: #222;
    white-space: pre;
}

.paper-ul, .paper-ol {
    font-size: 11pt;
    line-height: 1.65;
    margin: 6px 0 10px 24px;
    color: #111;
}

.paper-li, .paper-oli {
    margin-bottom: 3px;
}

.paper-hr {
    border: none;
    border-top: 1px solid #ccc;
    margin: 18px 0;
}

/* Google Font for paper */
@import url('https://fonts.googleapis.com/css2?family=Crimson+Text:ital,wght@0,400;0,600;1,400&display=swap');
"""

if '.paper-title' not in css:
    css += paper_css
    with open('styles.css', 'w', encoding='utf-8') as f:
        f.write(css)
    print('Paper CSS added')
else:
    print('Paper CSS already present')

# Wire the edit/PDF buttons in renderer.js
with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Add button wiring inside openPaperView if not already there
wire_buttons = """
    // Wire top bar buttons
    document.getElementById('paper-view-pdf-btn') && (document.getElementById('paper-view-pdf-btn').onclick = function() { downloadPaperPDF(state._paperSource || ''); });
    document.getElementById('paper-view-edit-btn') && (document.getElementById('paper-view-edit-btn').onclick = function() {
        if (state.editor) {
            var pv = document.getElementById('paper-view-pane');
            var me = document.getElementById('monaco-editor');
            if (pv) pv.style.display = 'none';
            if (me) me.style.display = 'block';
            state.editor.setValue(state._paperSource || '');
        }
    });"""

if 'paper-view-pdf-btn' not in js:
    js = js.replace(
        "    // Add/select tab\n    var tabsScroll",
        wire_buttons + "\n    // Add/select tab\n    var tabsScroll"
    )
    with open('renderer.js', 'w', encoding='utf-8') as f:
        f.write(js)
    res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
    print('Buttons wired, syntax:', 'OK' if res.returncode == 0 else 'FAIL')
    if res.returncode != 0:
        print(res.stderr[:300])
else:
    print('Buttons already wired')
