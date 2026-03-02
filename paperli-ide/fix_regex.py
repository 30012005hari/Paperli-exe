import subprocess, re

with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# The fix_strings2.py doubled backslashes inside regex literals WITHIN template expressions ${}
# This turned /\s+/ into /\\s+/ which is an invalid regex
# Fix: restore /\\x/ patterns back to /\x/ patterns inside regex literals

# Strategy: find all /.../ regex literals and fix over-escaped sequences
# Specifically: /\\s+/ -> /\s+/, /\\d+/ -> /\d+/ etc.
# We can do this safely because these are ONLY inside regex delimiters

def fix_regex_literals(src):
    # Replace over-escaped sequences inside regex literals /pattern/flags
    # Pattern: / [^/] * / optionally followed by flags
    result = []
    i = 0
    n = len(src)
    fixes = 0
    
    while i < n:
        c = src[i]
        
        # Detect regex literals: NOT after identifier chars/closing parens
        # A regex starts after: = ( , ! & | ; { } ? : [ return typeof
        # We use a simpler heuristic: look for /pattern/flags where the content doubled backslashes
        
        # Check for doubled backslash in regex: /\\s /\\d /\\w etc.
        if c == '/' and i > 0:
            # Check if this could be a regex
            prev = src[:i].rstrip()
            last = prev[-1] if prev else ''
            if last in '=(:,!&|;{}?[':
                # It's a regex literal
                result.append(c); i += 1
                while i < n and src[i] != '/' and src[i] != '\n':
                    if src[i] == '\\' and i + 1 < n:
                        nxt = src[i+1]
                        if nxt == '\\' and i + 2 < n:
                            # Double backslash inside regex - this might be wrong
                            # Check if next char is a regex special: s d w S D W...
                            nxt2 = src[i+2]
                            if nxt2 in 'sdwSDWcCbBpP':
                                # This is \\s which should be \s in regex
                                result.append('\\')
                                result.append(nxt2)
                                i += 3; fixes += 1
                                continue
                        result.append(src[i]); result.append(src[i+1]); i += 2
                    elif src[i] == '[':
                        # character class - copy verbatim
                        result.append(src[i]); i += 1
                        while i < n and src[i] != ']':
                            result.append(src[i]); i += 1
                        if i < n: result.append(src[i]); i += 1
                    else:
                        result.append(src[i]); i += 1
                if i < n: result.append(src[i]); i += 1  # closing /
                # flags
                while i < n and src[i] in 'gimsuy':
                    result.append(src[i]); i += 1
                continue
        
        result.append(c); i += 1
    
    print(f'Regex fixes: {fixes}')
    return ''.join(result)

fixed = fix_regex_literals(js)
with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(fixed)

res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print('Syntax:', 'OK' if res.returncode == 0 else 'FAIL')
if res.returncode != 0:
    print(res.stderr[:300])
