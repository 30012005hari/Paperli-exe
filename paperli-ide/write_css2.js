const fs = require('fs');
let css = fs.readFileSync('styles.css', 'utf-8');
const extra = `
/* === AI Stop Button === */
.btn-stop {
  background: #c53030;
  border: none;
  border-radius: 6px;
  padding: 8px 10px;
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s;
  flex-shrink: 0;
}
.btn-stop:hover { background: #e53e3e; }
.ai-stopped { font-size:11px; color:#888; margin-left:6px; font-style:italic; }
#ai-input:disabled { opacity:0.5; }
`;
fs.writeFileSync('styles.css', css + extra, 'utf-8');
console.log('CSS OK');
