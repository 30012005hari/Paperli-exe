import re

with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Find sendAIMessage - locate the fullPrompt / systemContext block
# We need to replace the existing systemContext with a richer one

# Find where systemContext is built
old_ctx = "    let systemContext = '';\n    if (state.currentAnalysis) {\n        const a = state.currentAnalysis;\n        systemContext = `You are Paperli AI assistant. The user has a research paper loaded. Here is its analysis:\\n\\nExplanation: ${(a.explanation || '').slice(0, 2000)}\\n\\nArchitecture: ${(a.architecture || '').slice(0, 1500)}\\n\\nAnswer the user's question about this paper. Be specific and reference the paper's content.\\n\\n`;\n    }\n    const fullPrompt = systemContext + msg;"

new_ctx = """    // ── Build rich system prompt for Paperli IDE ─────────────────────────────
    const appContext = `You are the AI assistant built into Paperli IDE — an AI-powered research IDE.
Paperli IDE features:
- File Explorer (left bar, folder icon): open and browse project files
- Research Panel (document icon): upload and analyse research papers (PDF)
- Paper Writer (pencil icon): AI-assisted academic paper writing
- Settings (gear icon): configure Gemini API key, editor options
- Integrated terminal (bottom): runs PowerShell, execute code
- Monaco code editor: VS Code-like editor with syntax highlighting
- Go Live button (toolbar): starts a local HTTP server and opens browser
- Run button (toolbar): runs the active file (Python, JS, etc.)

Current app state:
- Active file: ${state.activeFile || 'none'}
- Root folder: ${state.rootPath || 'none'}
- Terminal ready: ${state.terminalReady}
- AI provider: ${state.aiProvider || 'gemini'}

App commands you can suggest or execute:
- "open settings" → opens Settings panel
- "open folder" → shows folder picker
- "show terminal" / "close terminal"
- "open explorer" / "open research"
- "go live" → starts http server
- "run" → runs current file

IMPORTANT: When the user asks about the app (panels, settings, how to do something in the IDE), answer specifically about Paperli IDE features above. When they ask about code or research topics, answer those directly.
`.trim();

    let systemContext = appContext + '\\n\\n';
    if (state.currentAnalysis) {
        const a = state.currentAnalysis;
        systemContext += `The user also has a research paper loaded.\\nExplanation: ${(a.explanation || '').slice(0, 1500)}\\nArchitecture: ${(a.architecture || '').slice(0, 1000)}\\n\\n`;
    }
    const fullPrompt = systemContext + 'User: ' + msg;"""

if old_ctx.replace('\n', '') in js.replace('\n', ''):
    # Do line-based replacement
    lines = js.split('\n')
    # Find "let systemContext" line
    for i, line in enumerate(lines):
        if "let systemContext = '';" in line:
            # Find "const fullPrompt = systemContext + msg;"
            for j in range(i, min(i+20, len(lines))):
                if 'const fullPrompt = systemContext + msg;' in lines[j]:
                    # Replace lines i through j
                    lines = lines[:i] + new_ctx.split('\n') + lines[j+1:]
                    print(f'Replaced systemContext block at lines {i+1}-{j+1}')
                    break
            break
    js = '\n'.join(lines)
else:
    # Try regex
    pattern = r"let systemContext = '';.*?const fullPrompt = systemContext \+ msg;"
    result = re.sub(pattern, new_ctx, js, count=1, flags=re.DOTALL)
    if result != js:
        js = result
        print('Regex replacement of systemContext done')
    else:
        print('ERROR: Could not find systemContext block')

# Also update Ollama call to pass system prompt
# Ollama supports a "system" field
old_ollama = "body: JSON.stringify({ model: chatModel, prompt: fullPrompt, stream: true }),"
new_ollama = "body: JSON.stringify({ model: chatModel, prompt: msg, system: systemContext, stream: true }),"
if old_ollama in js:
    js = js.replace(old_ollama, new_ollama, 1)
    print('Ollama system prompt added')

# Update Gemini call to use system_instruction
# Find the Gemini fetch call in sendAIMessage (not the analysis one)
old_gemini_body = "body: JSON.stringify({ prompt: fullPrompt, model: chatModel, provider: 'gemini', gemini_key: state.geminiKey }),"
new_gemini_body = "body: JSON.stringify({ prompt: fullPrompt, model: chatModel, provider: 'gemini', gemini_key: state.geminiKey, system: systemContext }),"
if old_gemini_body in js:
    js = js.replace(old_gemini_body, new_gemini_body, 1)
    print('Gemini system prompt added to payload')

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

print('Done')
print('appContext present:', 'Paperli IDE' in js)
