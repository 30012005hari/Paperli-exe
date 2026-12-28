# Paperli — Research Paper Explainer (`Paperli-exe`)

An offline-first **Streamlit** application that turns AI/ML research paper PDFs into structured explanations, architecture breakdowns, equations, flashcards, runnable code, downloadable project folders, and deployment guides — powered locally by **Ollama** (with optional **Gemini** client support).

> **Windows Standalone Download:** Grab **`ResearchPaperExplainer-Windows.zip`** (164.7 MB) from [**Releases (`v1.0.0`)**](https://github.com/30012005hari/Paperli-exe/releases/tag/v1.0.0), extract it, and double-click `ResearchPaperExplainer\ResearchPaperExplainer.exe`. Opens automatically at `http://localhost:8502`.

---

## Features

- **PDF Extraction & Section Parsing** (`pdfplumber`, up to `50 MB` PDFs)
  - Detects **Abstract**, **Introduction**, **Related Work**, **Methodology**, **Architecture**, **Dataset**, **Experiments**, **Hyperparameters**, and **Conclusion**.
  - Truncates prompt context safely (`15,000` chars / `4,096` ctx tokens default) for responsive local inference.
- **15 Structured Prompt Modes** (`prompts/`):
  - `overview`, `analysis`, `explain`, `architecture`, `technical_breakdown`, `equations`, `datasets`, `dataset_eval`, `code_gen`, `deployment`, `comparison`, `critique`, `flashcards`, `verdict`, `chat`
- **Runnable Code & Project Builder** — generates starter implementation code (`code_generator.py`) and packages downloadable project folders (`project_builder.py`).
- **Dataset Extractor** — pulls dataset details and evaluation setups (`dataset_extractor.py`).
- **Dual LLM Support** — local **Ollama** (`http://localhost:11434`, default `deepseek-coder`) via `llm_client.py`, plus optional `gemini_client.py`.
- **Optional FastAPI Backend** (`backend/`): `api.py`, SQLAlchemy `database.py`, Pydantic `schemas.py`.
- **Multi-Target Packaging**:
  - **Windows EXE:** `launcher.py`, `launcher.spec`, `build_exe.bat` (runs Streamlit in-process when frozen so it never spawns recursive EXE copies)
  - **Android Wrapper:** `apk_wrapper/main.py` & `build_apk.sh`
  - **Cloud / Containers:** `Dockerfile` & `render.yaml`
- **Companion Folders (in `Paperli-exe`):** `paperli-ide/` and `remotion/`.

---

## Run Locally (From Source)

### 1. Prerequisites
- **Python 3.11+**
- **Ollama** (for offline LLM inference):
  ```bash
  ollama pull deepseek-coder
  ```

### 2. Install & Launch
```bash
pip install -r requirements.txt
python launcher.py
```
Opens automatically in your browser at **`http://localhost:8502`**.

Or launch Streamlit directly:
```bash
streamlit run app.py --server.port 8502
```

### 3. Rebuild the Windows EXE
```bat
build_exe.bat
```
Outputs **`dist\ResearchPaperExplainer\ResearchPaperExplainer.exe`** using the included `launcher.spec` (which excludes unused heavy ML packages like PyTorch/TensorFlow/SciPy for a leaner build).

---

## Project Structure

```text
Paperli-exe/
├── app.py                  # Main Streamlit web application
├── launcher.py             # Windows launcher (in-process when frozen, port-wait browser open)
├── launcher.spec           # PyInstaller build spec
├── build_exe.bat           # 1-click Windows EXE builder
├── config.py               # Ollama endpoint, model defaults, PDF limits & section keywords
├── requirements.txt        # Pinned dependencies (streamlit>=1.30,<1.45, pdfplumber, fastapi, etc.)
├── modules/                # PDF extractor, section parser, prompt engine, LLM/Gemini clients, code/project builders
├── prompts/                # 15 structured research analysis prompt templates
├── backend/                # Optional FastAPI + SQLAlchemy API layer
├── apk_wrapper/            # Android wrapper (main.py + build_apk.sh)
├── assets/                 # App static assets
├── paperli-ide/            # Companion IDE scripts
├── remotion/               # Video/Remotion assets
├── Dockerfile              # Container build config
└── render.yaml             # Render deployment blueprint
```

---

## Default Configuration (`config.py`)

| Setting | Default |
|---|---|
| `OLLAMA_BASE_URL` | `http://localhost:11434` |
| `DEFAULT_MODEL` | `deepseek-coder` |
| `DEFAULT_TEMPERATURE` | `0.4` |
| `DEFAULT_NUM_CTX` | `4096` |
| `MAX_PDF_SIZE_MB` | `50` |
| `MAX_TEXT_CHARS` | `15,000` |

---

## Notes & Troubleshooting

- **Windows EXE dependency pin:** `requirements.txt` pins `streamlit>=1.30,<1.45` for compatibility with `fastapi 0.115.6` / `starlette 0.41.3`.
- **Browser shows "Connection error":** Make sure `ResearchPaperExplainer.exe` (or `python launcher.py`) is still running in the background; closing it stops the local Streamlit server.
- **No Ollama detected:** Start Ollama and pull a model (e.g. `ollama pull deepseek-coder`), or configure the optional Gemini client.
- **Web Edition:** See [`PAPERLI`](https://github.com/30012005hari/PAPERLI) (GitHub Pages: https://30012005hari.github.io/PAPERLI/).
