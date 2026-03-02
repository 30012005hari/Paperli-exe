"""
Find exact broken regex by searching for invalid patterns.
The problem: fix_escapes2.py doubled \\s -> \\\\s inside regex literals like /\\\\s+/ when /\\s+/ was correct.
"""
import subprocess, re

with open('renderer.js', 'r', encoding='utf-8') as f:
    src = f.read()

# Find all occurrences of /\\\\[sdwSDWbBpPcC]+/ (double-doubled regex escapes)
bad_patterns = list(re.finditer(r'/([^\n/]*?\\\\[sdwSDWbBpPcCaAzZ][^\n/]*?)/', src))
print(f'Found {len(bad_patterns)} potentially broken regex literals')
for m in bad_patterns[:20]:
    print(f'  pos {m.start()}: {m.group()[:80]}')

# Fix: replace \\\\x with \\x inside regex literals
# This means: in the source text, '\\\\s' (4 chars: backslash backslash s) -> '\\s' (2 chars)
fixed = re.sub(r'(/)([^\n/]*?)\\\\([sdwSDWbBpPcCaAzZ])([^\n/]*?)(/)([gimsuy]*)',
               lambda m: m.group(1) + m.group(2) + '\\' + m.group(3) + m.group(4) + m.group(5) + m.group(6),
               src)

changes = sum(1 for a,b in zip(src,fixed) if a!=b)
print(f'Characters changed: {changes}')

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(fixed)

res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print('Syntax:', 'OK' if res.returncode == 0 else 'FAIL')
if res.returncode != 0:
    print(res.stderr[:300])
    
    # Check if there are any remaining doubled backslash regex issues
    remaining = list(re.finditer(r'/[^\n/]*?\\\\[sdwSDW][^\n/]*?/', fixed))
    print(f'Remaining bad patterns: {len(remaining)}')
    for m in remaining[:5]:
        print(f'  {m.group()[:60]}')
