import re

with open('styles.css', 'r', encoding='utf-8') as f:
    css = f.read()

# Make the paper look more like a real IEEE paper:
# 1. Double column layout (column-count)
# 2. Fix margins and paddings
# 3. Add paper-like container with drop shadow

# Define new paper styling
paper_css_updates = """
/* Professional Academic Paper Styles */
#paper-view-container {
    background: #e5e5e5;
    padding: 30px;
    overflow-y: auto;
    width: 100%;
    height: 100%;
}

#paper-view-content {
    font-family: 'Crimson Text', 'STIX Two Text', Georgia, 'Times New Roman', serif;
    font-size: 10pt !important;
    line-height: 1.5;
    color: #000;
    background: white;
    width: 100%;
    max-width: 8.5in; /* Standard US Letter width */
    min-height: 11in;
    margin: 0 auto;
    padding: 0.75in 0.75in 1in 0.75in;
    box-shadow: 0 4px 15px rgba(0,0,0,0.15);
    border: 1px solid #d0d0d0;
    
    /* Multicolumn layout for true IEEE style */
    column-count: 2;
    column-gap: 0.25in;
    column-fill: auto;
}

#paper-view-content * {
    font-size: inherit;
    box-sizing: border-box;
}

/* Span titles and abstract across both columns */
.paper-title-container {
    column-span: all;
    text-align: center;
    margin-bottom: 25px;
}

.paper-title {
    font-size: 24pt !important; /* Standard IEEE title size */
    font-family: 'Times New Roman', Times, serif;
    font-weight: 400; /* Titles are usually not strictly bold in IEEE */
    text-align: center;
    margin: 0 0 18px;
    line-height: 1.1;
    color: #000;
    display: inline-block;
    column-span: all;
}

.paper-authors {
    font-size: 11pt !important;
    font-family: 'Times New Roman', Times, serif;
    text-align: center;
    color: #000;
    margin: 0 0 20px;
    column-span: all;
}

.paper-abstract-container {
    column-span: all;
    margin-bottom: 20px;
    display: block;
    width: 85%;
    margin-left: auto;
    margin-right: auto;
}

.paper-abstract-head {
    font-size: 9pt !important;
    font-family: 'Times New Roman', Times, serif;
    font-weight: bold;
    font-style: italic;
    margin-right: 5px;
    color: #000;
    display: inline;
}

.paper-abstract-body {
    font-size: 9pt !important;
    font-family: 'Times New Roman', Times, serif;
    line-height: 1.4;
    text-align: justify;
    font-weight: bold;
    display: inline;
}

/* Clear the multicolumn flow after abstract */
.paper-abstract-container::after {
    content: "";
    display: block;
    clear: both;
    margin-bottom: 1em;
}


/* Normal layout items */
.paper-section {
    font-size: 10pt !important;
    font-family: 'Times New Roman', Times, serif;
    font-weight: normal;
    text-align: center;
    text-transform: uppercase;
    margin: 12pt 0 6pt;
    color: #000;
    display: block;
    page-break-after: avoid;
    break-after: avoid;
}

.paper-subsection {
    font-size: 10pt !important;
    font-family: 'Times New Roman', Times, serif;
    font-style: italic;
    font-weight: normal;
    margin: 10pt 0 4pt;
    display: block;
    color: #000;
    text-align: left;
    page-break-after: avoid;
    break-after: avoid;
}

.paper-subsubsection {
    font-size: 10pt !important;
    font-family: 'Times New Roman', Times, serif;
    font-style: italic;
    margin: 10pt 0 4pt;
    display: block;
    color: #000;
    page-break-after: avoid;
    break-after: avoid;
}

.paper-p {
    font-size: 10pt !important;
    font-family: 'Times New Roman', Times, serif;
    line-height: 1.2;
    text-align: justify;
    text-indent: 1em; /* First line indent standard for IEEE */
    margin: 0;
    display: block;
    hyphens: auto;
    color: #000;
}

/* First paragraph after heading has no indent */
.paper-section + .paper-p, .paper-subsection + .paper-p, .paper-subsubsection + .paper-p {
    text-indent: 0;
}

.paper-eq {
    text-align: center;
    margin: 12px 0;
    font-size: 10pt !important;
    font-family: 'Times New Roman', Times, serif;
    display: block;
}

.paper-figure {
    text-align: center;
    margin: 14pt 0;
    display: block;
    page-break-inside: avoid;
    break-inside: avoid;
    border-top: 1px solid #000;
    border-bottom: 1px solid #000;
    padding: 10px 0;
}

.paper-figure img {
    max-width: 100%;
}

.paper-figure-caption {
    font-size: 8pt !important;
    color: #000;
    margin-top: 6px;
    display: block;
    font-family: 'Times New Roman', Times, serif;
}

.paper-figure-placeholder {
    background: #fdfdfd;
    border: 1px dotted #888;
    padding: 20px 10px;
    color: #000;
    font-size: 10pt !important;
    font-family: 'Times New Roman', Times, serif;
    display: inline-block;
    width: 90%;
    margin: 0 auto;
}

.paper-table {
    width: 100%;
    border-collapse: collapse;
    margin: 12pt 0;
    font-size: 8pt !important;
    font-family: 'Times New Roman', Times, serif;
    border-top: 1px solid solid;
    border-bottom: 1px solid solid;
}

.paper-table th, .paper-table td {
    padding: 3px 6px;
    text-align: center;
    color: #000;
    font-size: 8pt !important;
}

.paper-table thead {
    border-top: 2px solid #000;
    border-bottom: 1px solid #000;
}

.paper-table tbody {
    border-bottom: 2px solid #000;
}

.paper-cite {
    font-size: smaller !important;
    vertical-align: baseline;
    position: relative;
    top: -0.4em;
    cursor: default;
}

/* Adjust lists to look academic */
.paper-ul, .paper-ol {
    font-size: 10pt !important;
    font-family: 'Times New Roman', Times, serif;
    line-height: 1.2;
    margin: 4pt 0 4pt 1.5em;
    color: #000;
    padding-left: 0;
}

/* Professional references section */
.paper-references {
    font-size: 8pt !important;
    font-family: 'Times New Roman', Times, serif;
    line-height: 1.2;
    color: #000;
}

.paper-ref-item {
    margin-bottom: 3px;
    font-size: 8pt !important;
    padding-left: 1.5em;
    text-indent: -1.5em;
}

"""

# Regex substitute to replace existing `.paper-*` CSS in styles.css with the new one
# Find all the paper specific CSS from previous edits and replace it
# Safe approach: we will append the new CSS and add a marker, while commenting out old

if '#paper-view-content {' in css:
    
    # We will just append the new styles to override the old ones entirely using increased specificity
    # We can write a specific id wrapper class or just let it override via appending
    pass

with open('styles.css', 'w', encoding='utf-8') as f:
    f.write(css + "\n\n/* OVERRIDING FOR PROFESSIONALIEEE STYLE */\n" + paper_css_updates)

# Update renderer.js logic to support the new column-span requirements
with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Update the renderPaperHTML function to wrap title/abstract in their container for col-span
new_parse_logic = """
    // # Title
    html = html.replace(/^# (.+)$/gm, '<div class=\"paper-title-container\"><span class=\"paper-title\">$1</span></div>');
    // Abstract section - special handling (requires spanning)
    html = html.replace(/^## Abstract\\s*\\n+([\\s\\S]*?)(?=^## |$)/gim, function(_, body) {
        // Strip out p tags added earlier or just format it cleanly
        // Wait, paragraphs are formed later, so let's just make it a raw div that won't be p-wrapped
        let cleanBody = body.replace(/\\n/g, ' ').replace(/<[^>]+>/g, '').trim();
        return '<div class=\"paper-abstract-container\"><span class=\"paper-abstract-head\">Abstract—</span><span class=\"paper-abstract-body\">' + cleanBody + '</span></div>\\n\\n';
    });
"""

# We'll use a simpler search and replace string to modify renderer.js to span correctly
# We can just run a python modification on the source
import re
js = re.sub(
    r"// # Title.*?// ## sections",
    r"// # Title\n    html = html.replace(/^# (.+)$/gm, '<span class=\"paper-title\">$1</span>');\n    // Abstract section - special handling\n    html = html.replace(/^(?:## )?Abstract$/gim, '<span class=\"paper-abstract-head\">Abstract—</span>');\n    html = html.replace(/<span class=\"paper-abstract-head\">Abstract—<\\/span>[\\s\\n]*(<p class=\"paper-p\">)?(.*?)(<\\/p>)?(?=^[\\s\\S]*<span class=\"paper-section\")/gim, '<div class=\"paper-abstract-container\"><span class=\"paper-abstract-head\">Abstract—</span><span class=\"paper-abstract-body\">$2</span></div>');\n    // ## sections",
    js,
    flags=re.DOTALL
)

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

print("Updated formatting")
