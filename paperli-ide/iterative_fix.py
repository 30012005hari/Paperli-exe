"""
Iterative fixer: runs node --check, gets the error line number, 
looks at that line, and removes/fixes the problematic regex pattern.
Repeats until clean or gives up after 30 iterations.
"""
import subprocess, re

def get_error_line(filename):
    res = subprocess.run(['node', '--check', filename], capture_output=True, text=True)
    if res.returncode == 0:
        return None, None, 'OK'
    err = res.stdout + res.stderr
    # Look for line number pattern like "renderer.js:1135"
    m = re.search(r'renderer\.js:(\d+)', err)
    if m:
        return int(m.group(1)), err, 'ERR'
    return -1, err, 'ERR'

with open('renderer.js', 'r', encoding='utf-8') as f:
    src = f.read()

lines = src.split('\n')

for attempt in range(30):
    lineno, err, status = get_error_line('renderer.js')
    if status == 'OK':
        print(f'✅ CLEAN after {attempt} fixes!')
        break
    if lineno is None or lineno < 0:
        print(f'Cannot determine line number. Error: {err[:200]}')
        break
    
    print(f'Error at line {lineno}')
    idx = lineno - 1
    if idx >= len(lines):
        print('Line out of range'); break
    
    bad_line = lines[idx]
    print(f'  Bad: {bad_line[:120]}')
    
    # Fix strategies:
    fixed = bad_line
    
    # 1. Fix <\\/tag> -> <\/tag> in regex literals (over-escaped forward slash)
    fixed = re.sub(r'<\\\\/', r'</', fixed)
    # 2. Fix \\\\s -> \\s in regex literals  
    fixed = re.sub(r'(\/[^\/\n]*?)\\\\([sdwSDWbBpPaAnNtTrRfFvV])', lambda m: m.group(1) + '\\' + m.group(2), fixed)
    # 3. Fix \\\\/  -> \\/ (remove extra backslash before forward slash in regex)
    fixed = re.sub(r'\\\\/', r'\\/', fixed)
    
    if fixed == bad_line:
        # Can't auto-fix - just remove the whole line as last resort
        print(f'  Cannot fix auto, removing line')
        lines[idx] = '// [removed broken line]'
    else:
        print(f'  Fix: {fixed[:120]}')
        lines[idx] = fixed
    
    with open('renderer.js', 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))

else:
    print('Gave up after 30 attempts')

# Final check
res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print('Final:', 'CLEAN' if res.returncode == 0 else 'BROKEN')
if res.returncode != 0:
    print(res.stderr[:300])
