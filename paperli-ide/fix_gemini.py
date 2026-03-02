import re

with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

old = """        } else {
            // Use the backend API to generate via Gemini
            try {
                const res = await fetch(`${API_BASE}/api/generate`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        prompt,
                        model: 'gemini-2.5-flash',
                        provider: 'gemini',
                        gemini_key: state.geminiKey || null,
                    }),
                });
                if (res.ok) {
                    const data = await res.json();
                    response = data.text || data.response || 'No response generated.';
                } else {
                    response = 'Configure Gemini API key in the Research panel. Or switch to Ollama.';
                }
            } catch (e) {
                response = 'Backend not ready. Try using Ollama instead.';
            }"""

# Find the block regardless of exact whitespace/CRLF  
# Use a regex-based approach
pattern = r'\} else \{\s*// Use the backend API to generate via Gemini[\s\S]*?response = \'Backend not ready\. Try using Ollama instead\.\';[\s\S]*?\}'

replacement = """        } else {
            // Call Gemini directly from renderer — no backend needed
            // Read key from DOM at call time so Settings panel changes are picked up
            const apiKey = (document.getElementById('gemini-key-input') || {}).value?.trim()
                        || state.geminiKey || '';
            if (!apiKey) {
                response = '⚠ Please enter your Gemini API key in the ⚙ Settings panel (left sidebar).';
            } else {
                try {
                    const model = state.aiChatModel || 'gemini-2.0-flash';
                    const geminiRes = await fetch(
                        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
                        {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
                        }
                    );
                    if (geminiRes.ok) {
                        const gData = await geminiRes.json();
                        response = gData?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response.';
                    } else {
                        const errData = await geminiRes.json().catch(() => ({}));
                        response = `⚠ Gemini error: ${errData?.error?.message || geminiRes.status}. Check your API key in ⚙ Settings.`;
                    }
                } catch (e) {
                    response = `⚠ Network error: ${e.message}`;
                }
            }"""

result = re.sub(pattern, replacement, js, count=1)

if result == js:
    print('Pattern not matched - trying line-based approach')
    # Fallback: find the exact block by line ranges
    lines = js.split('\n')
    start_marker = '// Use the backend API to generate via Gemini'
    end_marker = "response = 'Backend not ready. Try using Ollama instead.';"
    
    start_idx = None
    end_idx = None
    for i, line in enumerate(lines):
        if start_marker in line:
            start_idx = i - 1  # include the "} else {" line
        if end_marker in line:
            end_idx = i + 1  # include closing }
            break
    
    if start_idx is not None and end_idx is not None:
        print(f'Found block at lines {start_idx+1}-{end_idx+1}')
        new_lines = replacement.split('\n')
        lines = lines[:start_idx] + new_lines + lines[end_idx:]
        result = '\n'.join(lines)
        print('Line-based replacement done')
    else:
        print(f'ERROR: Cannot find block. start_idx={start_idx}, end_idx={end_idx}')
        # Show surrounding lines for debugging
        for i, l in enumerate(lines):
            if 'backend' in l.lower() or 'gemini' in l.lower():
                print(f'  {i+1}: {l[:80]}')
else:
    print('Regex replacement successful')

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(result)

# Verify
with open('renderer.js', 'r', encoding='utf-8') as f:
    verify = f.read()
print('Direct Gemini call present:', 'generativelanguage.googleapis.com' in verify)
print('Old error message gone:', 'Configure Gemini API key in the Research panel' not in verify)
