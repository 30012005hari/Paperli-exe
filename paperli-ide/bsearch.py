import subprocess, os

js = open('renderer.js', 'r', encoding='utf-8').read().replace('\r\n', '\n')
lines = js.split('\n')
n = len(lines)
lo, hi = 0, n

while lo < hi - 1:
    mid = (lo + hi) // 2
    chunk = '\n'.join(lines[:mid])
    tmp = 'tmp_bs.js'
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write(chunk)
    r = subprocess.run(['node', '--check', tmp], capture_output=True)
    if r.returncode != 0:
        hi = mid
    else:
        lo = mid

os.unlink('tmp_bs.js')
print(f'First bad line: {hi}')
for x in range(max(0, hi - 3), min(n, hi + 2)):
    print(f'{x+1}: {lines[x][:150]}')
