r"""
String-aware JS escape fixer.
Only fixes bad escape sequences inside single-quoted, double-quoted, and template literal strings.
Does NOT touch regex literals or code outside strings.
Valid JS string escapes: \n \t \r \f \b \v \0 \\ \' \" \xHH \uHHHH \u{H+} \1-\9
Everything else (\s \d \w \S etc.) inside strings is invalid and needs to be doubled.
"""
import subprocess

VALID_ESCAPES = set('ntrfbv01234567xu\\\'"` \n')  # valid after backslash

def fix_js_strings(src):
    result = []
    i = 0
    n = len(src)
    
    while i < n:
        ch = src[i]
        
        # Single-quoted string
        if ch == "'":
            result.append(ch)
            i += 1
            while i < n:
                c = src[i]
                if c == '\\' and i + 1 < n:
                    nxt = src[i+1]
                    if nxt not in VALID_ESCAPES and not (nxt == 'u' or nxt == 'x'):
                        result.append('\\\\')
                        i += 1
                    else:
                        result.append(c)
                        i += 1
                        result.append(src[i])
                        i += 1
                elif c == "'":
                    result.append(c)
                    i += 1
                    break
                elif c == '\n':  # unterminated string, bail
                    result.append(c)
                    i += 1
                    break
                else:
                    result.append(c)
                    i += 1
        
        # Double-quoted string
        elif ch == '"':
            result.append(ch)
            i += 1
            while i < n:
                c = src[i]
                if c == '\\' and i + 1 < n:
                    nxt = src[i+1]
                    if nxt not in VALID_ESCAPES and not (nxt == 'u' or nxt == 'x'):
                        result.append('\\\\')
                        i += 1
                    else:
                        result.append(c)
                        i += 1
                        result.append(src[i])
                        i += 1
                elif c == '"':
                    result.append(c)
                    i += 1
                    break
                elif c == '\n':
                    result.append(c)
                    i += 1
                    break
                else:
                    result.append(c)
                    i += 1
        
        # Template literal (backtick)
        elif ch == '`':
            result.append(ch)
            i += 1
            while i < n:
                c = src[i]
                if c == '\\' and i + 1 < n:
                    nxt = src[i+1]
                    if nxt not in VALID_ESCAPES and not (nxt == 'u' or nxt == 'x'):
                        result.append('\\\\')
                        i += 1
                    else:
                        result.append(c)
                        i += 1
                        result.append(src[i])
                        i += 1
                elif c == '`':
                    result.append(c)
                    i += 1
                    break
                elif c == '$' and i + 1 < n and src[i+1] == '{':
                    # Template expression -- just copy as-is (don't fix inside ${})
                    result.append(c)
                    i += 1
                    result.append(src[i])
                    i += 1
                    depth = 1
                    while i < n and depth > 0:
                        c2 = src[i]
                        if c2 == '{': depth += 1
                        elif c2 == '}': depth -= 1
                        result.append(c2)
                        i += 1
                else:
                    result.append(c)
                    i += 1
        
        # Line comment // ... 
        elif ch == '/' and i + 1 < n and src[i+1] == '/':
            while i < n and src[i] != '\n':
                result.append(src[i])
                i += 1
        
        # Block comment /* ... */
        elif ch == '/' and i + 1 < n and src[i+1] == '*':
            result.append(src[i]); i += 1
            result.append(src[i]); i += 1
            while i < n:
                if src[i] == '*' and i + 1 < n and src[i+1] == '/':
                    result.append(src[i]); i += 1
                    result.append(src[i]); i += 1
                    break
                result.append(src[i])
                i += 1
        
        else:
            result.append(ch)
            i += 1
    
    return ''.join(result)

with open('renderer.js', 'r', encoding='utf-8') as f:
    original = f.read()

fixed = fix_js_strings(original)
changed = sum(1 for a, b in zip(original, fixed) if a != b)
print(f'Characters changed: {changed}')

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(fixed)

result = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print('Return code:', result.returncode)
if result.returncode == 0:
    print('✅ SYNTAX OK! Ready to restart.')
else:
    print('❌ Still broken:', result.stderr[:300])
