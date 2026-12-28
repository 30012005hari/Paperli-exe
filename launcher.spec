# -*- mode: python ; coding: utf-8 -*-
import os
from PyInstaller.utils.hooks import collect_data_files, copy_metadata

block_cipher = None

datas = [
    ("app.py", "."),
    ("config.py", "."),
]
for folder in ("modules", "prompts", "assets", "backend"):
    if os.path.isdir(folder):
        datas.append((folder, folder))

datas += collect_data_files("streamlit")
for pkg in ("streamlit", "pdfplumber", "pypdfium2", "altair"):
    try:
        datas += copy_metadata(pkg)
    except Exception:
        pass

hiddenimports = [
    "streamlit.web.cli",
    "streamlit.runtime.scriptrunner.magic_funcs",
    "pdfplumber",
    "yaml",
    "requests",
]

a = Analysis(
    ["launcher.py"],
    pathex=[],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        "torch", "torchvision", "torchaudio", "tensorflow", "keras",
        "scipy", "sklearn", "scikit-learn", "matplotlib", "seaborn",
        "cv2", "ultralytics", "transformers", "xgboost", "lightgbm",
        "catboost", "IPython", "notebook", "jupyter", "pytest",
        "PyQt5", "PyQt6", "PySide2", "PySide6", "tkinter",
    ],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)
pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="ResearchPaperExplainer",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=True,
)
coll = COLLECT(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    strip=False,
    upx=False,
    name="ResearchPaperExplainer",
)
