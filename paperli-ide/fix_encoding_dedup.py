"""
Expand encoding fixes in renderMarkdown and add table row deduplication.
"""
import subprocess

with open('renderer.js', 'r', encoding='utf-8') as f:
    js = f.read()

# 1. Expand the encoding fix block
old_encoding = '''    // Fix common UTF-8 encoding artifacts from PDF extraction (Latin-1 misread as UTF-8)
    text = text
        .replace(/\\u00e2\\u0086\\u0092/g, '\\u2192').replace(/\\u00e2\\u0086\\u0090/g, '\\u2190')
        .replace(/\\u00e2\\u0086\\u0091/g, '\\u2191').replace(/\\u00e2\\u0086\\u0093/g, '\\u2193')
        .replace(/\\u00c3\\u00b7/g, '\\u00f7').replace(/\\u00c3\\u0097/g, '\\u00d7')
        .replace(/\\u00e2\\u008a\\u0097/g, '\\u2297').replace(/\\u00e2\\u0088\\u0092/g, '\\u2212')
        .replace(/\\u00e2\\u0089\\u00a4/g, '\\u2264').replace(/\\u00e2\\u0089\\u00a5/g, '\\u2265')
        .replace(/\\u00e2\\u008a\\u0095/g, '\\u2295').replace(/\\u00e2\\u0088\\u0098/g, '\\u2218')
        .replace(/\\u00e2\\u0080\\u0099/g, '\\u2019').replace(/\\u00e2\\u0080\\u009c/g, '\\u201c')
        .replace(/\\u00e2\\u0080\\u009d/g, '\\u201d').replace(/\\u00e2\\u0080\\u0094/g, '\\u2014')
        .replace(/\\u00e2\\u0080\\u0093/g, '\\u2013').replace(/\\u00e2\\u0080\\u00a6/g, '\\u2026')
        .replace(/\\u00c2\\u00b0/g, '\\u00b0').replace(/\\u00c2\\u00b7/g, '\\u00b7')
        .replace(/\\u00c2\\u00b1/g, '\\u00b1').replace(/\\u00c2\\u00a0/g, ' ');'''

new_encoding = '''    // Fix common UTF-8 encoding artifacts from PDF extraction (Latin-1 misread as UTF-8)
    text = text
        // Arrows and math
        .replace(/\\u00e2\\u0086\\u0092/g, '\\u2192').replace(/\\u00e2\\u0086\\u0090/g, '\\u2190')
        .replace(/\\u00e2\\u0086\\u0091/g, '\\u2191').replace(/\\u00e2\\u0086\\u0093/g, '\\u2193')
        .replace(/\\u00c3\\u00b7/g, '\\u00f7').replace(/\\u00c3\\u0097/g, '\\u00d7')
        .replace(/\\u00e2\\u008a\\u0097/g, '\\u2297').replace(/\\u00e2\\u0088\\u0092/g, '\\u2212')
        .replace(/\\u00e2\\u0089\\u00a4/g, '\\u2264').replace(/\\u00e2\\u0089\\u00a5/g, '\\u2265')
        .replace(/\\u00e2\\u008a\\u0095/g, '\\u2295').replace(/\\u00e2\\u0088\\u0098/g, '\\u2218')
        // Quotes and punctuation
        .replace(/\\u00e2\\u0080\\u0099/g, '\\u2019').replace(/\\u00e2\\u0080\\u009c/g, '\\u201c')
        .replace(/\\u00e2\\u0080\\u009d/g, '\\u201d').replace(/\\u00e2\\u0080\\u0094/g, '\\u2014')
        .replace(/\\u00e2\\u0080\\u0093/g, '\\u2013').replace(/\\u00e2\\u0080\\u00a6/g, '\\u2026')
        // Degree, middle dot, plus-minus, nbsp
        .replace(/\\u00c2\\u00b0/g, '\\u00b0').replace(/\\u00c2\\u00b7/g, '\\u00b7')
        .replace(/\\u00c2\\u00b1/g, '\\u00b1').replace(/\\u00c2\\u00a0/g, ' ')
        // Common accented characters (e.g. author names: Ítalo, André, Fábio)
        .replace(/\\u00c3\\u008d/g, '\\u00cd')  // Í
        .replace(/\\u00c3\\u00ad/g, '\\u00ed')  // í
        .replace(/\\u00c3\\u00a9/g, '\\u00e9')  // é
        .replace(/\\u00c3\\u0089/g, '\\u00c9')  // É
        .replace(/\\u00c3\\u00a1/g, '\\u00e1')  // á
        .replace(/\\u00c3\\u0081/g, '\\u00c1')  // Á
        .replace(/\\u00c3\\u00a0/g, '\\u00e0')  // à
        .replace(/\\u00c3\\u00a3/g, '\\u00e3')  // ã
        .replace(/\\u00c3\\u0083/g, '\\u00c3')  // Ã
        .replace(/\\u00c3\\u00b5/g, '\\u00f5')  // õ
        .replace(/\\u00c3\\u00b3/g, '\\u00f3')  // ó
        .replace(/\\u00c3\\u0093/g, '\\u00d3')  // Ó
        .replace(/\\u00c3\\u00ba/g, '\\u00fa')  // ú
        .replace(/\\u00c3\\u009a/g, '\\u00da')  // Ú
        .replace(/\\u00c3\\u00b1/g, '\\u00f1')  // ñ
        .replace(/\\u00c3\\u00a7/g, '\\u00e7')  // ç
        .replace(/\\u00c3\\u0087/g, '\\u00c7')  // Ç
        .replace(/\\u00c3\\u00bc/g, '\\u00fc')  // ü
        .replace(/\\u00c3\\u009c/g, '\\u00dc')  // Ü
        // Fix remaining Ã sequences (Ã + char where Ã is U+00C3)
        .replace(/\\u00c3([\\u0080-\\u00bf])/g, (_, c) => String.fromCharCode(0xC0 + c.charCodeAt(0) - 0x80));'''

if old_encoding in js:
    js = js.replace(old_encoding, new_encoding)
    print("Expanded encoding fixes")
else:
    print("WARNING: old encoding block not found exactly, trying partial match")
    # Try to find and replace just the comment
    idx = js.find('// Fix common UTF-8 encoding artifacts from PDF extraction')
    if idx >= 0:
        print(f"Found at index {idx}")

# 2. Add table row deduplication in the flushTable function
old_flush = '''    const flushTable = () => {
        if (!tableRows.length) return;
        if (tableRows.length > 1 && isSepRow(tableRows[1])) {
            const thead = `<thead>${makeRowHTML(tableRows[0], 'th')}</thead>`;
            const tbody = `<tbody>${tableRows.slice(2).map(r => makeRowHTML(r, 'td')).join('')}</tbody>`;
            newLines.push(`<table class="md-table">${thead}${tbody}</table>`);
        } else {
            newLines.push(...tableRows);
        }
        tableRows = []; inTable = false;
    };'''

new_flush = '''    const flushTable = () => {
        if (!tableRows.length) return;
        if (tableRows.length > 1 && isSepRow(tableRows[1])) {
            // Deduplicate rows: remove consecutive identical rows and rows with duplicate first cells
            const dataRows = tableRows.slice(2);
            const seenFirstCells = new Set();
            const deduped = dataRows.filter(row => {
                const firstCell = row.split('|').map(s => s.trim()).filter(Boolean)[0] || row;
                const key = firstCell.toLowerCase();
                if (seenFirstCells.has(key)) return false;
                seenFirstCells.add(key);
                return true;
            });
            const thead = `<thead>${makeRowHTML(tableRows[0], 'th')}</thead>`;
            const tbody = `<tbody>${deduped.map(r => makeRowHTML(r, 'td')).join('')}</tbody>`;
            newLines.push(`<table class="md-table">${thead}${tbody}</table>`);
        } else {
            newLines.push(...tableRows);
        }
        tableRows = []; inTable = false;
    };'''

if old_flush in js:
    js = js.replace(old_flush, new_flush)
    print("Added table row deduplication")
else:
    print("WARNING: could not find flushTable to patch")

with open('renderer.js', 'w', encoding='utf-8') as f:
    f.write(js)

res = subprocess.run(['node', '--check', 'renderer.js'], capture_output=True, text=True)
print(f"Syntax: {'OK' if res.returncode == 0 else 'FAIL - ' + res.stderr[:300]}")
