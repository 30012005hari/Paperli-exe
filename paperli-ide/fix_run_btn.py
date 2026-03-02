import re

with open('renderer.js', 'r', encoding='utf-8') as f:
    content = f.read()

# Find the Run Button section and replace it
old_marker_start = '    // Run Button Logic\r\n    document.getElementById(\'tb-run\')'
old_marker_end = '    }, 150);\r\n    });\r\n}'

start_idx = content.find(old_marker_start)
end_idx = content.find(old_marker_end, start_idx)

if start_idx == -1:
    # Try LF
    old_marker_start = '    // Run Button Logic\n    document.getElementById(\'tb-run\')'
    old_marker_end = '    }, 150);\n    });\n}'
    start_idx = content.find(old_marker_start)
    end_idx = content.find(old_marker_end, start_idx)

if start_idx == -1:
    print("ERROR: Could not find marker. Showing context around line 88:")
    lines = content.splitlines()
    for i, l in enumerate(lines[85:130], 86):
        print(f"{i}: {repr(l)}")
else:
    # Replace from start_idx to end_idx + len(old_marker_end)
    end_idx += len(old_marker_end)
    
    eol = '\r\n' if '\r\n' in content else '\n'
    
    new_block = (
        '    // Run Button Logic' + eol +
        '    document.getElementById(\'tb-run\')?.addEventListener(\'click\', async () => {' + eol +
        '        if (!state.currentFile) { console.warn(\'Run: no file open\'); return; }' + eol +
        '' + eol +
        '        await saveCurrentFile();' + eol +
        '' + eol +
        '        // Ensure terminal is OPEN (classList check, not style.display)' + eol +
        '        const termPanel = document.getElementById(\'terminal-panel\');' + eol +
        '        if (termPanel?.classList.contains(\'collapsed\')) {' + eol +
        '            toggleTerminal();' + eol +
        '        }' + eol +
        '' + eol +
        '        // Wait for PTY to be initialized' + eol +
        '        await ensureTerminalReady();' + eol +
        '' + eol +
        '        const ext = state.currentFile.split(\'.\').pop().toLowerCase();' + eol +
        '        const fileName = state.currentFile.split(/[\\/\\\\]/).pop();' + eol +
        '        let cmd = \'\';' + eol +
        '' + eol +
        '        switch (ext) {' + eol +
        '            case \'py\':   cmd = `python "${fileName}"`; break;' + eol +
        '            case \'js\':   cmd = `node "${fileName}"`; break;' + eol +
        '            case \'ts\':   cmd = `npx ts-node "${fileName}"`; break;' + eol +
        '            case \'sh\':   cmd = `bash "${fileName}"`; break;' + eol +
        '            case \'bat\':  cmd = `& ".\\\\${fileName}"`; break;' + eol +
        '            case \'ps1\':  cmd = `& ".\\\\${fileName}"`; break;' + eol +
        '            case \'rb\':   cmd = `ruby "${fileName}"`; break;' + eol +
        '            case \'go\':   cmd = `go run "${fileName}"`; break;' + eol +
        '            case \'java\': cmd = `javac "${fileName}" && java "${fileName.replace(\'.java\',\'\')}"`; break;' + eol +
        '            case \'html\': window.electronAPI?.revealInExplorer(state.currentFile); return;' + eol +
        '            default:     cmd = `echo "No runner for .${ext} file"`;' + eol +
        '        }' + eol +
        '' + eol +
        '        window.electronAPI.sendTerminalInput(cmd + \'\\r\');' + eol +
        '    });' + eol +
        '}'
    )
    
    content = content[:start_idx] + new_block + content[end_idx:]
    
    with open('renderer.js', 'w', encoding='utf-8') as f:
        f.write(content)
    
    print("SUCCESS: Run button fixed!")
