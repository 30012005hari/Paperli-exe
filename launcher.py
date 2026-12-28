"""
Windows EXE Launcher for Research Paper Explainer.

This script:
1. Starts the Streamlit server (in-process when frozen as an EXE to avoid
   recursive self-spawning, or as a clean subprocess when run from Python).
2. Waits until the local port is actually listening before opening the browser.
3. Shuts down cleanly on Ctrl+C.

Build with: pyinstaller launcher.spec --clean
"""

import os
import socket
import subprocess
import sys
import threading
import time
import webbrowser

PORT = 8502
URL = f"http://localhost:{PORT}"


def get_app_dir():
    """Return the directory containing app.py."""
    if getattr(sys, "frozen", False):
        meipass = getattr(sys, "_MEIPASS", None)
        exe_dir = os.path.dirname(sys.executable)
        if os.path.exists(os.path.join(exe_dir, "app.py")):
            return exe_dir
        if meipass and os.path.exists(os.path.join(meipass, "app.py")):
            return meipass
        return exe_dir
    return os.path.dirname(os.path.abspath(__file__))


def wait_and_open_browser(port, url, timeout=30):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=0.5):
                webbrowser.open(url)
                return
        except OSError:
            time.sleep(0.3)
    webbrowser.open(url)


def run_frozen(app_dir, app_py):
    os.chdir(app_dir)
    if app_dir not in sys.path:
        sys.path.insert(0, app_dir)
    os.environ["STREAMLIT_SERVER_PORT"] = str(PORT)
    os.environ["STREAMLIT_SERVER_HEADLESS"] = "true"
    os.environ["STREAMLIT_BROWSER_GATHER_USAGE_STATS"] = "false"

    threading.Thread(
        target=wait_and_open_browser,
        args=(PORT, URL),
        daemon=True,
    ).start()

    from streamlit.web import cli as stcli

    sys.argv = [
        "streamlit",
        "run",
        app_py,
        "--server.port",
        str(PORT),
        "--server.headless",
        "true",
        "--global.developmentMode",
        "false",
    ]
    sys.exit(stcli.main())


def main():
    app_dir = get_app_dir()
    app_py = os.path.join(app_dir, "app.py")

    if not os.path.exists(app_py):
        print(f"ERROR: Cannot find app.py at {app_py}")
        if sys.stdin and sys.stdin.isatty():
            input("Press Enter to exit...")
        sys.exit(1)

    print("=" * 50)
    print("  Research Paper Explainer")
    print(f"  Starting server on {URL} ...")
    print("=" * 50)

    if getattr(sys, "frozen", False):
        run_frozen(app_dir, app_py)
        return

    env = os.environ.copy()
    env["STREAMLIT_SERVER_PORT"] = str(PORT)
    env["STREAMLIT_SERVER_HEADLESS"] = "true"
    env["STREAMLIT_BROWSER_GATHER_USAGE_STATS"] = "false"

    process = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "streamlit",
            "run",
            app_py,
            "--server.port",
            str(PORT),
            "--server.headless",
            "true",
        ],
        cwd=app_dir,
        env=env,
    )

    threading.Thread(
        target=wait_and_open_browser,
        args=(PORT, URL),
        daemon=True,
    ).start()

    print(f"\n  App is running at {URL}")
    print("  Press Ctrl+C to stop.\n")

    try:
        while process.poll() is None:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\n  Shutting down...")
    finally:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
        print("  Goodbye!")


if __name__ == "__main__":
    main()
