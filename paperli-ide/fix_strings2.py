"""
Precise JS string-aware escape fixer.
Walks the JS source character by character, tracking whether we're 
inside a string literal. Only fixes bad escapes inside strings.
"""
import subprocess
import sys


VALID_AFTER_BACKSLASH = set('ntrfbv01234567xu\\\'"` ')

def fix_js_escapes(src):
    out = []
    i = 0
    n = len(src)
    fixes = 0

    while i < n:
        c = src[i]

        # Skip line comments //
        if c == '/' and i + 1 < n and src[i+1] == '/':
            while i < n and src[i] != '\n':
                out.append(src[i])
                i += 1
            continue

        # Skip block comments /* */
        if c == '/' and i + 1 < n and src[i+1] == '*':
            out.append(src[i]); i += 1
            out.append(src[i]); i += 1
            while i < n:
                if src[i] == '*' and i + 1 < n and src[i + 1] == '/':
                    out.append(src[i]); i += 1
                    out.append(src[i]); i += 1
                    break
                out.append(src[i]); i += 1
            continue

        # Single-quoted string
        if c == "'":
            out.append(c); i += 1
            while i < n:
                s = src[i]
                if s == '\\' and i + 1 < n:
                    nxt = src[i + 1]
                    if nxt == '\n':  # line continuation ok
                        out.append(s); out.append(nxt); i += 2
                    elif nxt not in VALID_AFTER_BACKSLASH:
                        out.append('\\\\'); i += 1; fixes += 1
                    else:
                        out.append(s); i += 1
                        out.append(src[i]); i += 1
                    continue
                out.append(s); i += 1
                if s == "'":
                    break
            continue

        # Double-quoted string
        if c == '"':
            out.append(c); i += 1
            while i < n:
                s = src[i]
                if s == '\\' and i + 1 < n:
                    nxt = src[i + 1]
                    if nxt == '\n':
                        out.append(s); out.append(nxt); i += 2
                    elif nxt not in VALID_AFTER_BACKSLASH:
                        out.append('\\\\'); i += 1; fixes += 1
                    else:
                        out.append(s); i += 1
                        out.append(src[i]); i += 1
                    continue
                out.append(s); i += 1
                if s == '"':
                    break
            continue

        # Template literal
        if c == '`':
            out.append(c); i += 1
            depth = 0
            while i < n:
                s = src[i]
                if s == '\\' and i + 1 < n:
                    nxt = src[i + 1]
                    if nxt == '\n':
                        out.append(s); out.append(nxt); i += 2
                    elif nxt not in VALID_AFTER_BACKSLASH:
                        out.append('\\\\'); i += 1; fixes += 1
                    else:
                        out.append(s); i += 1
                        out.append(src[i]); i += 1
                    continue
                if s == '$' and i + 1 < n and src[i + 1] == '{':
                    # Template expression: pass through verbatim (depth tracking)
                    out.append(s); i += 1
                    out.append(src[i]); i += 1  # {
                    depth = 1
                    while i < n and depth > 0:
                        tc = src[i]
                        if tc == '{':
                            depth += 1
                        elif tc == '}':
                            depth -= 1
                        out.append(tc); i += 1
                    continue
                out.append(s); i += 1
                if s == '`':
                    break
            continue

        out.append(c); i += 1

    return ''.join(out), fixes


with open('renderer.js', 'r', encoding='utf-8') as f:
    original = f.read()

fixed, fixes = fix_js_escapes(original)
print(f'Applied {fixes} escape fixes')

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(fixed)

res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print('Syntax check:', 'OK' if res.returncode == 0 else 'FAIL')
if res.returncode != 0:
    print(res.stderr[:500])
    sys.exit(1)
else:
    print('renderer.js is clean!')
