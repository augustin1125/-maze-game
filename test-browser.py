# Browser test for Lumen Maze (Playwright, local server only, no internet):
# loads the game, plays it with keyboard + mouse, checks state, and takes
# the 4 submission screenshots as JPEGs under 256 KiB.
# Run: ~/workspace/lingzhu-ad-test/.venv/bin/python test-browser.py
import json
import os
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(ROOT, "game")
SHOTS = os.path.join(ROOT, "screenshots")
PORT = 8901
BASE = f"http://127.0.0.1:{PORT}"

failures = []


def check(name, ok, extra=""):
    print(f"{'PASS' if ok else 'FAIL'}  {name} {extra}")
    if not ok:
        failures.append(name)


def main():
    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT), "--directory", GAME],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    time.sleep(1.0)
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page(viewport={"width": 1280, "height": 720})
            errors = []
            bad_requests = []
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("request", lambda r: bad_requests.append(r.url) if not r.url.startswith(BASE) else None)

            # 1. Title screen loads, no console errors, no outside requests.
            page.goto(BASE + "/index.html", wait_until="networkidle")
            page.wait_for_timeout(800)
            check("title screen shows", page.evaluate("window.__game && window.__game.screen") == "title")
            check("no console/page errors", not errors, str(errors[:3]))
            check("no network requests outside localhost", not bad_requests, str(bad_requests[:3]))

            # 2. Start with Enter, move with the keyboard, timer runs.
            page.keyboard.press("Enter")
            page.wait_for_timeout(300)
            check("Enter starts level 1", page.evaluate("window.__game.screen") == "play")
            before = page.evaluate("({x: window.__game.world.player.x, t: window.__game.world.time})")
            page.keyboard.down("ArrowRight")
            page.wait_for_timeout(900)
            page.keyboard.up("ArrowRight")
            after = page.evaluate("({x: window.__game.world.player.x, t: window.__game.world.time, e: window.__game.world.exploredCount()})")
            check("keyboard moves the player right", after["x"] > before["x"] + 20, f'{before["x"]:.0f} -> {after["x"]:.0f}')
            check("timer runs while playing", after["t"] > 0.5, f'{after["t"]:.1f}s')
            check("exploration grows", after["e"] > 1, f'{after["e"]} cells')

            # 3. Click-to-move: click a cell far from the player.
            page.mouse.click(500, 300)
            page.wait_for_timeout(1500)
            moved = page.evaluate("window.__game.world.player.x")
            check("click-to-move walks the player", abs(moved - after["x"]) > 5, f'x={moved:.0f}')

            # 4. Pause and restart.
            page.keyboard.press("KeyP")
            page.wait_for_timeout(200)
            check("P pauses", page.evaluate("window.__game.screen") == "paused")
            page.keyboard.press("KeyP")
            page.wait_for_timeout(200)
            check("P resumes", page.evaluate("window.__game.screen") == "play")
            page.keyboard.press("KeyR")
            page.wait_for_timeout(200)
            check("R restarts the level", page.evaluate("window.__game.world.time") < 0.5)

            # 5. Staged screenshots (deterministic, same seed as shots.json).
            shots = [
                ("1-start.jpg", "?shot=start&seed=7"),
                ("2-play.jpg", "?shot=play&seed=7"),
                ("3-key.jpg", "?shot=key&seed=7"),
                ("4-end.jpg", "?shot=end&seed=7"),
            ]
            for name, query in shots:
                page.goto(BASE + "/index.html" + query, wait_until="networkidle")
                page.wait_for_timeout(600)
                state = page.evaluate("({screen: window.__game.screen, won: window.__game.world.won, t: window.__game.world.time, e: window.__game.world.exploredCount()})")
                path = os.path.join(SHOTS, name)
                page.screenshot(path=path, type="jpeg", quality=82)
                size = os.path.getsize(path)
                check(f"shot {name}: {state['screen']}, {state['e']} explored, {size/1024:.0f} KiB < 256 KiB",
                      size < 262144 and size > 10000, str(state))
            browser.close()
    finally:
        server.terminate()

    print("\nALL BROWSER TESTS PASSED" if not failures else f"\n{len(failures)} FAILURES: {failures}")
    sys.exit(0 if not failures else 1)


if __name__ == "__main__":
    main()
