import re

with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Find lines with broken escape sequences in strings/template literals
# The issue is literals like "\\usepackage" became "\usepackage" which is \u = invalid unicode
# We need to find the NEW_RULES section inserted in the prompt and fix it

# Strategy: find the problematic block and replace all \x sequences inside it
# Find the LaTeX rules block we injected
marker_start = "OUTPUT FORMAT: Generate COMPLETE, VALID IEEE LaTeX code"
marker_end = "- Be very detailed"

idx_start = js.find(marker_start)
if idx_start == -1:
    print("ERROR: Cannot find marker_start")
else:
    # Walk backwards to find the start of the string literal
    # The block is inside a template literal, find the backtick before it
    chunk_end_phrase = "- Be very detailed — this paper will be submitted for publication"
    idx_end = js.find(chunk_end_phrase, idx_start)
    if idx_end != -1:
        idx_end += len(chunk_end_phrase)
        block = js[idx_start:idx_end]
        print(f"Found block ({len(block)} chars)")
        print("First 200:", block[:200])
        
        # Fix the block: escape all backslashes that are LaTeX commands
        # In the JS string context, \u \b \n etc are escape sequences
        # We need to make them \\u \\b etc
        # Find all occurrences of single \ followed by a letter that's not a valid JS escape
        # Valid JS escapes: \n \t \r \\ \' \" \0 \x \u
        # Invalid (LaTeX): \d \s \b \w \e \h \m \c \p \f \i \j \l etc.
        
        fixed_block = re.sub(r'\\([a-zA-Z])', lambda m: '\\\\' + m.group(1) if m.group(1) not in 'ntrxu0\'"\\' else m.group(0), block)
        js = js[:idx_start] + fixed_block + js[idx_end:]
        print(f"Block fixed, delta chars: {len(fixed_block) - len(block)}")
    else:
        print("ERROR: cannot find marker_end")

# Also check for any other problematic escape sequences near our LaTeX code
import subprocess

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

result = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print('Syntax check returncode:', result.returncode)
if result.returncode != 0:
    print('STDERR:', result.stderr[:500])
    
    # More aggressive: scan ALL string literals for invalid escapes
    # Find exact location of error
    lines = js.split('\n')
    js_code_lines = []
    for i, line in enumerate(lines):
        # Check for \x sequences that aren't valid
        for m in re.finditer(r'(?<!\\)\\([a-zA-Z])', line):
            ch = m.group(1)
            if ch not in 'ntrfbv01234567xuU':
                print(f'  Line {i+1} col {m.start()}: \\{ch} in: {line[max(0,m.start()-20):m.start()+30]!r}')
                break
else:
    print('✅ SYNTAX OK!')
