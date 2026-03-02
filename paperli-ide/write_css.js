const fs = require('fs');
let css = fs.readFileSync('styles.css', 'utf-8');
// Remove any previously appended terminal section
let idx = css.lastIndexOf('/* === Terminal Panel === */');
if (idx !== -1) css = css.slice(0, idx);
idx = css.lastIndexOf('/* ====');
if (idx !== -1) css = css.slice(0, idx);

const termCSS = `
/* === Terminal Panel === */
#terminal-panel {
  display: flex;
  flex-direction: column;
  height: 240px;
  min-height: 240px;
  background: #1e1e1e;
  border-top: 2px solid #007acc;
  flex-shrink: 0;
}
#terminal-panel.collapsed {
  height: 32px !important;
  min-height: 32px !important;
  overflow: hidden;
}
#terminal-panel.collapsed #terminal-body {
  display: none;
}
.terminal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  height: 32px;
  min-height: 32px;
  background: #252526;
  color: #cccccc;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  user-select: none;
  flex-shrink: 0;
}
.terminal-title { display: flex; align-items: center; gap: 6px; color: #ccc; }

#terminal-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: 'Cascadia Code', Consolas, 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.5;
  color: #cccccc;
  background: #1e1e1e;
}
#terminal-output {
  flex: 1;
  overflow-y: auto;
  padding: 6px 10px;
  white-space: pre-wrap;
  word-break: break-all;
  scrollbar-width: thin;
  scrollbar-color: #555 transparent;
}
#terminal-output::-webkit-scrollbar { width: 6px; }
#terminal-output::-webkit-scrollbar-thumb { background: #555; border-radius: 3px; }

#terminal-input-row {
  display: flex;
  align-items: center;
  padding: 4px 10px;
  background: #1e1e1e;
  border-top: 1px solid #333;
  gap: 8px;
  flex-shrink: 0;
}
.term-prompt {
  color: #569cd6;
  font-weight: 600;
  white-space: nowrap;
  font-family: 'Cascadia Code', Consolas, monospace;
  font-size: 13px;
}
#terminal-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  color: #d4d4d4;
  font-family: 'Cascadia Code', Consolas, 'Courier New', monospace;
  font-size: 13px;
  caret-color: #ffffff;
}
#terminal-input::placeholder { color: #555; }
`;

fs.writeFileSync('styles.css', css + termCSS, 'utf-8');
console.log('Terminal CSS appended OK. Total size:', (css + termCSS).length, 'bytes');
