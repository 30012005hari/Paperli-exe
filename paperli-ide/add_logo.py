import re

with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

# 1. Add logo to title bar
if '<div class=\"titlebar-title\">Paperli</div>' in html:
    html = html.replace(
        '<div class=\"titlebar-title\">Paperli</div>',
        '<div class=\"titlebar-title\"><img src=\"assets/logo.svg\" style=\"height:16px; margin-right:8px; vertical-align:middle; filter: brightness(1.2);\"/>Paperli</div>'
    )
    print("Added to titlebar")

# 2. Add logo to activity bar
if '<!-- Top Icons -->' in html and 'nav-logo' not in html:
    html = html.replace(
        '<!-- Top Icons -->',
        '<!-- Top Icons -->\n                <div class=\"nav-item nav-logo\" style=\"margin-top:4px; margin-bottom:8px;\"><img src=\"assets/logo.svg\" style=\"width:32px; height:32px; filter: drop-shadow(0 0 8px rgba(100,200,255,0.3));\" title=\"Paperli IDE\"/></div>'
    )
    print("Added to activity bar")

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(html)

with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# 3. Add to paper generation (if missing)
if 'var html = md;' in js:
    # We will inject the logo into the generated HTML directly by replacing 'var html = md;'
    logo_inject = """var html = md;
    
    // Add Logo to top
    if (!html.includes('id=\"paper-logo\"')) {
        html = '<div id=\"paper-logo\" style=\"text-align:center; margin-bottom: 20px;\"><img src=\"assets/logo.svg\" style=\"height:60px; filter: drop-shadow(0 2px 10px rgba(0,0,0,0.1));\"/></div>' + html;
    }"""
    if 'id="paper-logo"' not in js:
        js = js.replace('var html = md;', logo_inject)
        print("Added to paper preview")

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)
