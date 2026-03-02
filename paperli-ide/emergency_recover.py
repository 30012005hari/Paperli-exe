"""
Emergency renderer.js recovery.
Strategy:
1. Find the LATEX SPLIT PANE section we added and remove it entirely
2. Find the broken renderMarkdown we replaced  
3. Find the broken LaTeX prompt rules
4. Leave everything else intact and test
If LATEX SPLIT PANE removal alone fixes it, we know the issue is isolated there.
"""
import subprocess, re

with open('renderer.js', 'r', encoding='utf-8') as f:
    src = f.read()

# Step 1: Remove the LATEX SPLIT PANE section entirely
latex_section_start = '// LATEX SPLIT PANE'
latex_section_end_markers = [
    '// STATUS BAR',
    '// SEARCH',  
    '// TERMINAL',
    '// ═══════════════════════════════════════════════════════════════════════════\n// MARKDOWN',
]

s_idx = src.find(latex_section_start)
e_idx = -1

# Find the section header line (need the full === line before it)
full_start = src.rfind('//', 0, s_idx)
# Go back to the === line
eq_start = src.rfind('// ═', 0, s_idx)
if eq_start != -1:
    full_start = eq_start

for em in latex_section_end_markers:
    i = src.find(em, s_idx)
    if i != -1:
        # Go back to the === line before the marker
        eq_i = src.rfind('// ═', 0, i)
        if eq_i != -1 and eq_i > s_idx:
            e_idx = eq_i
        else:
            e_idx = i
        break

print(f'LATEX section: {full_start} -> {e_idx}')
if full_start != -1 and e_idx != -1 and e_idx > full_start:
    removed = src[full_start:e_idx]
    print(f'Removing {len(removed)} chars')
    print('First 100:', removed[:100])
    src = src[:full_start] + src[e_idx:]
    
    with open('renderer.js', 'w', encoding='utf-8') as f:
        f.write(src)
    
    res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
    print('After LATEX removal:', 'OK' if res.returncode == 0 else 'FAIL')
    if res.returncode != 0:
        print(res.stderr[:400])
        
        # Try findign remaining issues - look for any \\\\[sdwSDW] in non-comment/non-code contexts  
        lines = src.split('\n')
        for i, line in enumerate(lines):
            # Look for quadruple backslash followed by regex char in non-regex context
            if '\\\\\\\\' in line and any(c in line for c in ['sdwSDW']):
                print(f'Suspicious line {i+1}: {line[:120]}')
    else:
        print('✅ Renderer is now clean!')
else:
    print('ERROR: Could not find LATEX section boundaries')
    print('Trying alternate approach - scan for function showLatexPane...')
    if 'function showLatexPane' in src:
        # Find and remove from function showLatexPane to function cleanTex end
        s = src.find('// ═\n// LATEX')
        if s == -1:
            s = src.find('function showLatexPane')
        e = src.find('function cleanTex')
        if e != -1:
            # Find end of cleanTex
            depth = 0
            i = e
            started = False
            for i in range(e, len(src)):
                if src[i] == '{':
                    depth += 1; started = True
                elif src[i] == '}' and started:
                    depth -= 1
                    if depth == 0:
                        e = i + 1
                        break
            src = src[:s] + '\n' + src[e:]
            with open('renderer.js', 'w', encoding='utf-8') as f:
                f.write(src)
            res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
            print('After function removal:', 'OK' if res.returncode == 0 else 'FAIL')
            if res.returncode != 0:
                print(res.stderr[:400])
