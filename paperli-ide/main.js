/**
 * Paperli IDE — Main Process
 * Electron main process: creates window, handles IPC for filesystem + terminal,
 * and auto-spawns the FastAPI backend server.
 */

const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const http = require('http');

let mainWindow;
let ptyProcess = null;
let backendProcess = null;

// Project root (parent of paperli-ide)
const PROJECT_ROOT = path.resolve(__dirname, '..');

// ── Create Window ──────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    backgroundColor: '#f5f5f7',
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    icon: path.join(__dirname, 'assets', 'logo.svg'),
  });

  mainWindow.loadFile('index.html');
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

// ── Start Backend ──────────────────────────────────────────────────────
function startBackend() {
  const pythonCmd = os.platform() === 'win32' ? 'python' : 'python3';
  backendProcess = spawn(pythonCmd, [
    '-m', 'uvicorn', 'backend.api:app',
    '--host', '127.0.0.1',
    '--port', '8321',
    '--reload',
  ], {
    cwd: PROJECT_ROOT,
    env: { ...process.env, PYTHONUNBUFFERED: '1' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  backendProcess.stdout.on('data', (data) => {
    console.log(`[Backend] ${data.toString().trim()}`);
  });

  backendProcess.stderr.on('data', (data) => {
    const msg = data.toString().trim();
    if (msg) console.error(`[Backend] ${msg}`);
  });

  backendProcess.on('exit', (code) => {
    console.log(`[Backend] Exited with code ${code}`);
  });
}

app.whenReady().then(() => {
  createWindow();
  startBackend();
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

// ── Window Controls ────────────────────────────────────────────────────
ipcMain.on('window-minimize', () => mainWindow?.minimize());
ipcMain.on('window-maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize();
  else mainWindow?.maximize();
});
ipcMain.on('window-close', () => mainWindow?.close());

// ── File System IPC ────────────────────────────────────────────────────
ipcMain.handle('open-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'] });
  if (result.canceled || !result.filePaths.length) return null;
  return result.filePaths[0];
});

ipcMain.handle('open-file-dialog', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'PDF Files', extensions: ['pdf'] }],
  });
  if (result.canceled || !result.filePaths.length) return null;
  return result.filePaths[0];
});

ipcMain.handle('list-dir', async (_, dirPath) => {
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    return entries
      .filter(e => !e.name.startsWith('.') && e.name !== 'node_modules' && e.name !== '__pycache__' && e.name !== '.git')
      .map(e => ({ name: e.name, path: path.join(dirPath, e.name), isDirectory: e.isDirectory() }))
      .sort((a, b) => { if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1; return a.name.localeCompare(b.name); });
  } catch (err) { return []; }
});

ipcMain.handle('read-file', async (_, filePath) => {
  try { return fs.readFileSync(filePath, 'utf-8'); } catch (err) { return null; }
});

ipcMain.handle('read-file-buffer', async (_, filePath) => {
  try { return fs.readFileSync(filePath); } catch (err) { return null; }
});

// Upload PDF directly from main process (avoids IPC buffer issues)
ipcMain.handle('upload-pdf', async (_, filePath) => {
  return new Promise((resolve, reject) => {
    try {
      const fileData = fs.readFileSync(filePath);
      const fileName = path.basename(filePath);
      const boundary = '----PaperliUpload' + Math.random().toString(36).substr(2);

      const header = Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\nContent-Type: application/pdf\r\n\r\n`
      );
      const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
      const body = Buffer.concat([header, fileData, footer]);

      const req = http.request({
        hostname: '127.0.0.1', port: 8321,
        path: '/api/upload', method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': body.length,
        },
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try { resolve(JSON.parse(data)); } catch (e) { reject(new Error(data)); }
        });
      });

      req.on('error', (err) => reject(err));
      req.write(body);
      req.end();
    } catch (err) { reject(err); }
  });
});

ipcMain.handle('write-file', async (_, filePath, content) => {
  try { fs.writeFileSync(filePath, content, 'utf-8'); return true; } catch (err) { return false; }
});

ipcMain.handle('save-file', async (_, filePath, content) => {
  try { fs.writeFileSync(filePath, content, 'utf-8'); return true; } catch (err) { return false; }
});

ipcMain.handle('delete-file', async (_, filePath) => {
  try {
    const { shell } = require('electron');
    await shell.trashItem(filePath);
    return true;
  } catch (err) { return false; }
});

ipcMain.handle('reveal-in-explorer', async (_, filePath) => {
  try {
    const { shell } = require('electron');
    shell.showItemInFolder(filePath);
    return true;
  } catch (err) { return false; }
});

// Create project files from code analysis on disk
ipcMain.handle('create-project-files', async (_, projectName, files) => {
  try {
    const projectDir = path.join(os.homedir(), 'paperli-projects', projectName.replace(/[^a-zA-Z0-9_-]/g, '_'));
    fs.mkdirSync(projectDir, { recursive: true });

    for (const file of files) {
      const filePath = path.join(projectDir, file.filename);
      const dir = path.dirname(filePath);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(filePath, file.content, 'utf-8');
    }

    return { success: true, path: projectDir, fileCount: files.length };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('get-file-icon', async (_, fileName) => {
  const ext = path.extname(fileName).toLowerCase();
  const icons = {
    '.py': 'py', '.js': 'js', '.ts': 'ts', '.html': 'h', '.css': 'c',
    '.json': '{}', '.yaml': 'y', '.yml': 'y', '.md': 'md', '.txt': 'tx',
    '.svg': 'sv', '.png': 'im', '.jpg': 'im', '.sh': 'sh', '.bat': 'bt',
    '.toml': 'tm', '.cfg': 'cf', '.ini': 'in', '.sql': 'sq',
    '.dockerfile': 'dk', '.spec': 'sp', '.gitignore': 'gi', '.pdf': 'pd',
  };
  return icons[ext] || 'f';
});

// ── Terminal (Shell via child_process) ─────────────────────────────────
let shellProcess = null;

ipcMain.handle('shell-start', async (_, cwd) => {
  try {
    if (shellProcess) {
      try { shellProcess.kill(); } catch (e) { }
      shellProcess = null;
    }
    const isWin = os.platform() === 'win32';
    const shell = isWin ? 'powershell.exe' : (process.env.SHELL || '/bin/bash');
    const args = isWin ? ['-NoLogo', '-NoProfile'] : ['--login'];
    const startCwd = cwd || os.homedir();

    shellProcess = spawn(shell, args, {
      cwd: startCwd,
      env: { ...process.env, TERM: 'dumb', NO_COLOR: '' },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    shellProcess.stdout.on('data', (data) => {
      mainWindow?.webContents.send('shell-out', data.toString('utf8'));
    });
    shellProcess.stderr.on('data', (data) => {
      mainWindow?.webContents.send('shell-out', '\x1b[31m' + data.toString('utf8') + '\x1b[0m');
    });
    shellProcess.on('close', (code) => {
      mainWindow?.webContents.send('shell-exit', code);
      shellProcess = null;
    });
    shellProcess.on('error', (err) => {
      mainWindow?.webContents.send('shell-out', '\r\nERROR: ' + err.message + '\r\n');
      shellProcess = null;
    });

    return { ok: true, cwd: startCwd };
  } catch (err) {
    console.error('Shell start failed:', err.message);
    return { ok: false, error: err.message };
  }
});

ipcMain.on('shell-input', (_, text) => {
  if (shellProcess && shellProcess.stdin && !shellProcess.stdin.destroyed) {
    shellProcess.stdin.write(text);
  }
});

ipcMain.handle('shell-run', async (_, cmd, cwd) => {
  // Run a single command and return output (for Run button)
  return new Promise((resolve) => {
    const isWin = os.platform() === 'win32';
    const proc = spawn(isWin ? 'powershell.exe' : '/bin/bash',
      isWin ? ['-NoLogo', '-NoProfile', '-Command', cmd] : ['-c', cmd],
      { cwd: cwd || os.homedir(), env: process.env, stdio: ['ignore', 'pipe', 'pipe'] }
    );
    let out = '';
    proc.stdout.on('data', d => out += d.toString());
    proc.stderr.on('data', d => out += '\x1b[31m' + d.toString() + '\x1b[0m');
    proc.on('close', () => resolve(out));
    proc.on('error', e => resolve('ERROR: ' + e.message));
  });
});

// Cleanup
app.on('before-quit', () => {
  try { shellProcess?.kill(); } catch (e) { }
  try { backendProcess?.kill(); } catch (e) { }
});
