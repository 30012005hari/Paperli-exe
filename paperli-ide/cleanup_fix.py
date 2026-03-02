"""
Comprehensive cleanup script:
1. Remove duplicate settings panel from index.html (lines 238-285 are dupes of 288-325)
2. Remove the first showPanel/initOpenFolderButtons block (lines 196-213) since the second set at 465-507 is more complete
3. Update openFolder to use the improved showPanel
4. Verify syntax
"""
import re, subprocess

# ══════════════ Fix index.html ══════════════
with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Remove the FIRST duplicate settings panel (lines ~237-285)
# Keep only the one at lines ~288-325 which is the injected fix version
# The first one starts with "<!-- Settings Panel Sidebar -->" and the second with "<!-- Settings Panel -->"
# Both have id="settings-panel" which causes duplicate ID issues too

# Strategy: remove the first block that starts with <!-- Settings Panel Sidebar -->
first_settings = '    <!-- Settings Panel Sidebar -->'
second_settings = '    <!-- Settings Panel -->'

idx1 = html.find(first_settings)
idx2 = html.find(second_settings)

if idx1 != -1 and idx2 != -1 and idx1 < idx2:
    # Find the end of the first settings panel (it ends just before the second one)
    # The first block ends at the blank line before <!-- Settings Panel -->
    end_of_first = html.rfind('\n', 0, idx2)
    # Make sure we capture the whole first settings block
    html = html[:idx1] + html[idx2:]
    print(f"Removed first duplicate settings panel")
else:
    print("Could not find duplicate settings panels to remove")

with open('index.html', 'w', encoding='utf-8') as f:
    f.write(html)

# ══════════════ Fix renderer.js ══════════════
with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# 1. Remove the FIRST showPanel definition (lines ~196-207)
# It uses dataset.panelId matching which doesn't align with the panelMap approach
first_showPanel = """// ═══════════════════════════════════════════════════════════════════════════
// OPEN FOLDER
// ═══════════════════════════════════════════════════════════════════════════
// Show a named sidebar panel, hide others
function showPanel(panelId) {
    document.querySelectorAll('.sidebar-panel').forEach(p => {
        p.style.display = (p.dataset.panelId === panelId) ? 'flex' : 'none';
    });
    document.querySelectorAll('.activity-btn[data-panel]').forEach(b => {
        b.classList.toggle('active', b.dataset.panel === panelId);
    });
}"""

if first_showPanel in js:
    js = js.replace(first_showPanel, """// ═══════════════════════════════════════════════════════════════════════════
// OPEN FOLDER
// ═══════════════════════════════════════════════════════════════════════════""")
    print("Removed first duplicate showPanel")

# 2. Remove the FIRST initOpenFolderButtons (lines ~209-213)
first_initOFB = """function initOpenFolderButtons() {
    document.getElementById('btn-open-folder')?.addEventListener('click', openFolder);
    document.getElementById('btn-open-folder-empty')?.addEventListener('click', openFolder);
    document.getElementById('btn-open-folder-welcome')?.addEventListener('click', openFolder);
}"""

if first_initOFB in js:
    js = js.replace(first_initOFB, "// initOpenFolderButtons defined below in the OPEN FOLDER section")
    print("Removed first duplicate initOpenFolderButtons")

# 3. Update the SECOND initOpenFolderButtons to also include all button IDs
second_initOFB = """function initOpenFolderButtons() {
    ['btn-open-folder', 'btn-open-folder-2', 'btn-open-folder-3'].forEach(id => {
        document.getElementById(id)?.addEventListener('click', openFolder);
    });
}"""

replacement_initOFB = """function initOpenFolderButtons() {
    ['btn-open-folder', 'btn-open-folder-2', 'btn-open-folder-3', 'btn-open-folder-empty', 'btn-open-folder-welcome'].forEach(id => {
        document.getElementById(id)?.addEventListener('click', openFolder);
    });
}"""

if second_initOFB in js:
    js = js.replace(second_initOFB, replacement_initOFB)
    print("Updated initOpenFolderButtons to cover all button IDs")

# 4. Update showPanel at line ~468 to also handle the 'sidebar' alias for explorer
old_panelMap = """    var panelMap = {
        explorer: 'sidebar',
        research: 'research-panel',
        write: 'write-panel',
        search: 'search-panel',
        settings: 'settings-panel',
    };"""

new_panelMap = """    var panelMap = {
        explorer: 'sidebar',
        sidebar: 'sidebar',
        research: 'research-panel',
        write: 'write-panel',
        search: 'search-panel',
        settings: 'settings-panel',
    };"""

if old_panelMap in js:
    js = js.replace(old_panelMap, new_panelMap)
    print("Added sidebar alias to panelMap")

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

# ══════════════ Verify syntax ══════════════
res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print(f"Syntax: {'OK' if res.returncode == 0 else 'FAIL'}")
if res.returncode != 0:
    print(res.stderr[:500])
