/**
 * Paperli IDE — Preload Script
 * Exposes safe IPC channels to the renderer via contextBridge.
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    // Window controls
    minimize: () => ipcRenderer.send('window-minimize'),
    maximize: () => ipcRenderer.send('window-maximize'),
    close: () => ipcRenderer.send('window-close'),

    // File system
    openFolder: () => ipcRenderer.invoke('open-folder'),
    openFileDialog: () => ipcRenderer.invoke('open-file-dialog'),
    listDir: (dirPath) => ipcRenderer.invoke('list-dir', dirPath),
    readFile: (filePath) => ipcRenderer.invoke('read-file', filePath),
    readFileBuffer: (filePath) => ipcRenderer.invoke('read-file-buffer', filePath),
    uploadPdf: (filePath) => ipcRenderer.invoke('upload-pdf', filePath),
    writeFile: (filePath, data) => ipcRenderer.invoke('write-file', filePath, data),
    saveFile: (filePath, data) => ipcRenderer.invoke('save-file', filePath, data),
    deleteFile: (filePath) => ipcRenderer.invoke('delete-file', filePath),
    revealInExplorer: (filePath) => ipcRenderer.invoke('reveal-in-explorer', filePath),
    getFileIcon: (fileName) => ipcRenderer.invoke('get-file-icon', fileName),

    // Terminal (Shell via child_process — no node-pty)
    shellStart: (cwd) => ipcRenderer.invoke('shell-start', cwd),
    shellInput: (text) => ipcRenderer.send('shell-input', text),
    shellRun: (cmd, cwd) => ipcRenderer.invoke('shell-run', cmd, cwd),
    onShellOut: (cb) => ipcRenderer.on('shell-out', (_, data) => cb(data)),
    onShellExit: (cb) => ipcRenderer.on('shell-exit', (_, code) => cb(code)),

    // Project code generation
    createProjectFiles: (projectName, files) => ipcRenderer.invoke('create-project-files', projectName, files),

    // Backend
});
