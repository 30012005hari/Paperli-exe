import subprocess

with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Find the broken line - it has <strong> and md-h2
lines = js.split('\n')
for i, line in enumerate(lines):
    if '<strong>' in line and 'md-h2' in line:
        print(f'Line {i+1}: {repr(line[:150])}')
        # Fix: replace \\\\/strong with \/strong in the regex
        fixed_line = line.replace('<\\\\/strong>', '<\\/strong>')
        if fixed_line != line:
            lines[i] = fixed_line
            print(f'Fixed to: {repr(fixed_line[:150])}')

js = '\n'.join(lines)
with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print('Syntax:', 'OK' if res.returncode == 0 else 'FAIL')
if res.returncode != 0:
    out = res.stdout + res.stderr
    # Print full output
    print(out[:600])
