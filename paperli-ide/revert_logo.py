import re

# 1. Update index.html
with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

html = re.sub(r'<div class="titlebar-title">.*?Paperli</div>', '<div class="titlebar-title">Paperli</div>', html)

# Remove the logo nav-item completely
html = re.sub(r'<!-- Top Icons -->\s*<div class="nav-item nav-logo"[\s\S]*?</div>', '<!-- Top Icons -->', html)

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(html)

# 2. Update renderer.js to remove logo injection
with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Pattern to find and remove the logo injection block
logo_block = """    // Add Logo to top
    if (!html.includes('id="paper-logo"')) {
        html = '<div id="paper-logo" style="text-align:center; margin-bottom: 20px;"><img src="assets/logo.svg" style="height:60px; filter: drop-shadow(0 2px 10px rgba(0,0,0,0.1));"/></div>' + html;
    }"""

if logo_block in js:
    js = js.replace(logo_block, '')
    
with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

print("Logo reverted")
