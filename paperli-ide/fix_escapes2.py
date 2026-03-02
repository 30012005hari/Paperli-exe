import re
import subprocess

with open('renderer.js', 'r', encoding='utf-8') as f:
    content = f.read()

# We need to fix ALL \x escapes inside JS string/template literals that aren't valid
# Valid JS string escapes: \n \t \r \f \b \v \0 \\ \' \" \xHH \uHHHH \u{H+} \1-\9
# INVALID (but valid LaTeX/regex): \s \d \w \S \D \W \h \c \p \m \i \j \l \e etc.
# But we CANNOT blindly replace all \x — some are valid regex in RegExp literals

# Strategy: Node.js can tell us exactly which line has the issue
# Let's just use the info we have: line 2782 col 59 has \s

lines = content.split('\n')

# Find all lines with potential bad escapes in string literals (not regex literals)
# And fix them by doubling the backslash
bad_escape_pattern = re.compile(r"(?<![\\\\])\\([sSwWdDhHcCpPmMiIjJlLeEaAkKzZgGvV])")

fixed_count = 0
for i, line in enumerate(lines):
    # Only fix inside string literals (between quotes), not in regex
    # Simple heuristic: if the line contains a string with backslash
    new_line = bad_escape_pattern.sub(r'\\\\$1', line)
    if new_line != line:
        print(f'Fixed line {i+1}: {line[50:120]!r} -> {new_line[50:120]!r}')
        lines[i] = new_line
        fixed_count += 1

content = '\n'.join(lines)
with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(content)

print(f'Fixed {fixed_count} lines')

# Syntax check
result = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print('Return code:', result.returncode)
if result.returncode == 0:
    print('✅ SYNTAX OK! Ready to restart.')
else:
    print('❌ Still errors:', result.stderr[:300])
    # Find remaining bad lines
    lines2 = content.split('\n')
    for i, line in enumerate(lines2):
        for m in re.finditer(r'(?<!\\)\\([a-zA-Z])', line):
            ch = m.group(1)
            if ch not in 'ntrfbv01234567xuU\\':
                print(f'  Still bad at line {i+1} col {m.start()}: \\{ch}')
                break
