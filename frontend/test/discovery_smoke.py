"""Run with the scraper Python environment after a frontend production build."""
import asyncio
import shutil
import socket
import subprocess
from pathlib import Path

from playwright.async_api import async_playwright


async def main():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    origin = f"http://127.0.0.1:{port}"
    server = subprocess.Popen(
        [shutil.which("node"), "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", str(port)],
        cwd=Path(__file__).resolve().parents[1],
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    try:
        for _ in range(120):
            if server.poll() is not None:
                raise RuntimeError("Next.js exited before accepting requests")
            try:
                _, writer = await asyncio.open_connection("127.0.0.1", port)
                writer.close()
                await writer.wait_closed()
                break
            except OSError:
                await asyncio.sleep(.25)
        async with async_playwright() as pw:
            browser = await pw.chromium.launch()
            page = await browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
            attempts = 0

            async def route(request):
                nonlocal attempts
                if "/api/public/hackathons?" in request.request.url:
                    attempts += 1
                    await request.fulfill(status=503 if attempts == 1 else 200,
                        json={"hackathons": [], "pagination": {"page": 1, "total": 0, "totalPages": 0, "limit": 20}},
                        headers={"Access-Control-Allow-Origin": "*"})
                elif request.request.url.startswith(origin + "/"):
                    await request.continue_()
                else:
                    await request.abort()

            await page.route("**/*", route)
            await page.goto(origin + "/discover")
            await page.get_by_role("alert").filter(has_text="load hackathons").wait_for()
            await page.get_by_role("button", name="Try again").focus()
            await page.keyboard.press("Enter")
            await page.get_by_text("No hackathons found").wait_for()
            assert await page.get_by_role("textbox", name="Search hackathons").count() == 1
            menu = page.get_by_role("button", name="Navigation menu")
            await menu.click()
            assert await menu.get_attribute("aria-expanded") == "true"
            assert await page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            response = await page.goto(origin)
            policy = response.headers["content-security-policy"]
            assert "'nonce-" in policy and "'strict-dynamic'" in policy
            assert "'unsafe-eval'" not in policy
            assert "no-store" in response.headers["cache-control"]
            second = await page.request.get(origin)
            assert second.headers["content-security-policy"] != policy
            await page.keyboard.press("Tab")
            assert await page.locator(":focus").inner_text() == "Skip to main content"
            footer = page.get_by_role("navigation", name="Footer")
            links = footer.get_by_role("link")
            assert await links.count() == 4
            for width in (320, 390, 768, 1440):
                await page.set_viewport_size({"width": width, "height": 844})
                await footer.scroll_into_view_if_needed()
                boxes = [await link.bounding_box() for link in await links.all()]
                assert all(box["height"] >= 40 and box["x"] + box["width"] <= width for box in boxes)
                assert all(a["y"] + a["height"] <= b["y"] for a,b in zip(boxes, boxes[1:]))
            await links.first.focus()
            await page.keyboard.press("Tab")
            assert await links.nth(1).evaluate("a => document.activeElement === a")
            await browser.close()
            print("Passed mobile discovery, keyboard retry, menu, viewport and skip-link checks.")
    finally:
        server.terminate()
        server.wait(timeout=15)


if __name__ == "__main__":
    asyncio.run(main())
