with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

if 'paper-view-pane' not in html:
    pane = (
        '\n        <!-- Paper View Pane -->\n'
        '        <div id="paper-view-pane" style="display:none;flex:1;flex-direction:column;overflow:hidden;background:#f0ede8;">\n'
        '          <div style="background:var(--titlebar);padding:6px 14px;display:flex;align-items:center;gap:10px;flex-shrink:0;border-bottom:1px solid var(--border);">\n'
        '            <span style="font-size:11px;font-weight:700;color:var(--accent);letter-spacing:1px;">PAPER PREVIEW</span>\n'
        '            <span style="font-size:10px;color:var(--text-muted);">IEEE Two-Column Style</span>\n'
        '            <div style="margin-left:auto;display:flex;gap:6px;">\n'
        '              <button id="paper-view-edit-btn" class="toolbar-btn" title="Edit source in Monaco" style="font-size:11px;">&#x270F; Edit Source</button>\n'
        '              <button id="paper-view-pdf-btn" class="toolbar-btn" title="Download as PDF" style="font-size:11px;background:var(--accent);color:#fff;border-radius:4px;padding:3px 12px;">&#x2B07; Download PDF</button>\n'
        '            </div>\n'
        '          </div>\n'
        '          <div id="paper-view-content" style="flex:1;overflow-y:auto;padding:48px 56px;max-width:880px;margin:0 auto;width:100%;box-sizing:border-box;"></div>\n'
        '        </div>\n'
    )
    html = html.replace('        <!-- Monaco Editor -->', pane + '        <!-- Monaco Editor -->')
    with open('index.html', 'w', encoding='utf-8') as f:
        f.write(html)
    print('paper-view-pane added')
else:
    print('already present')
