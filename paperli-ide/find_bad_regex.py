"""
Binary-search broken regex by writing HALF the file and testing.
- Split at each regex literal / ... / and test if the half-file is parseable.
"""
import subprocess
import re

with open('renderer.js', 'r', encoding='utf-8') as f:
    src = f.read()

# Find all regex literal positions (rough detection)
# then binary search which one is broken
regex_matches = list(re.finditer(r'/[^/\n]{3,200}/[gimsuy]*', src))
print(f'Found {len(regex_matches)} potential regex patterns')

# Just write the full source to a temp file and get the actual error message  
# with --check which should give us the offending regex content
res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
err = res.stderr
print('Full error:', err[:600])

# Try to extract the specific invalid regex from the error
m = re.search(r'Invalid regular expression: (.+?):', err)
if m:
    bad_regex = m.group(1)
    print('Bad regex content:', bad_regex)
    # Find it in the file
    idx = src.find(bad_regex)
    if idx != -1:
        print(f'Found at position {idx}')
        # Show surrounding context
        print('Context:', src[max(0,idx-100):idx+200])
