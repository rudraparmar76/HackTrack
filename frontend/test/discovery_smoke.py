"""Run with the scraper Python environment after a frontend production build."""
import asyncio
import base64
import json
import os
import shutil
import socket
import subprocess
import time
from pathlib import Path
from urllib.parse import urlparse

from dotenv import dotenv_values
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
            browser = await pw.chromium.launch(channel=os.getenv("CHROME_CHANNEL") or None)
            page = await browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
            auth_ready = asyncio.Event()
            attempts = 0
            events = []
            user = {"id": "fixture-user", "email": "builder@example.test", "user_metadata": {}}
            cors = {"Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "*"}

            async def route(request):
                nonlocal attempts
                if "/api/public/hackathons?" in request.request.url:
                    attempts += 1
                    await request.fulfill(status=503 if attempts == 1 else 200,
                        json={"hackathons": events, "pagination": {"page": 1, "total": 229 if events else 0, "totalPages": 12 if events else 1, "limit": 20}},
                        headers={"Access-Control-Allow-Origin": "*"})
                elif "/auth/v1/user" in request.request.url:
                    await auth_ready.wait()
                    await request.fulfill(json=user, headers=cors)
                elif "/rest/v1/profiles" in request.request.url:
                    await request.fulfill(json={"is_public": False}, headers=cors)
                elif request.request.url.startswith(origin + "/"):
                    await request.continue_()
                else:
                    await request.abort()

            await page.route("**/*", route)
            async def check_scene(name):
                heading = page.get_by_role("heading", level=1).first
                await heading.wait_for()
                if name in ("workspace", "discover"):
                    search = page.get_by_role("search", name="Discover filters")
                    await search.wait_for()
                    assert await search.get_by_role("combobox").count() == 3
                else:
                    art = heading.locator("xpath=ancestor::header").locator('svg[aria-hidden="true"]').last
                    await art.wait_for()
                    assert await art.evaluate("el => getComputedStyle(el.parentElement).animationName === 'none'")
                    await page.emulate_media(reduced_motion="no-preference")
                    assert await art.evaluate("el => getComputedStyle(el.parentElement).animationName !== 'none'")
                    await page.emulate_media(reduced_motion="reduce")
                for width in (320, 390, 768, 1366):
                    await page.set_viewport_size({"width":width, "height":840})
                    await page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
                    assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (
                        name, width, await page.evaluate("""() => [...document.querySelectorAll('body *')]
                            .filter(el => el.getBoundingClientRect().right > innerWidth)
                            .map(el => [el.tagName, el.className, el.getBoundingClientRect().right]).slice(0,6)"""))
                    assert await heading.evaluate("el => el.scrollWidth <= el.clientWidth"), (name, width)
                    if shots := os.environ.get("THEME_SHOTS"):
                        await page.screenshot(path=Path(shots) / f"{name}-{width}.png", animations="disabled")

            await page.goto(origin + "/check")
            await check_scene("guardian")
            await page.goto(origin + "/invite/accept")
            await check_scene("invite")
            await page.goto(origin + "/login")
            await page.get_by_role("heading", name="Welcome back").wait_for()
            if shots := os.environ.get("THEME_SHOTS"):
                await page.screenshot(path=Path(shots) / "login.png", animations="disabled")
            await page.set_viewport_size({"width":390, "height":844})
            await page.goto(origin + "/discover")
            await page.get_by_role("alert").filter(has_text="load hackathons").wait_for()
            await page.get_by_role("button", name="Try again").focus()
            await page.keyboard.press("Enter")
            await page.get_by_text("No hackathons found").wait_for()
            assert await page.get_by_role("textbox", name="Search hackathons").count() == 1
            # Exercise the browser permission gate with synthetic coordinates only.
            near = page.get_by_role("button", name="Near me")
            city = page.get_by_role("combobox", name="City", exact=True)
            assert await page.evaluate("document.featurePolicy.allowsFeature('geolocation')")
            assert not await page.evaluate("document.featurePolicy.allowsFeature('camera')")
            await page.context.grant_permissions([], origin=origin)
            await near.click()
            await page.get_by_text("Location is blocked.", exact=False).wait_for(timeout=5000)
            assert await city.input_value() == ""
            await page.context.grant_permissions(["geolocation"], origin=origin)
            await page.context.set_geolocation({"latitude": 23.02253, "longitude": 72.57136})
            async with page.expect_request(lambda req: "/api/public/hackathons?" in req.url and "search=Ahmedabad" in req.url):
                await near.click()
            assert await city.input_value() == "Ahmedabad"
            await page.wait_for_url("**/discover?city=Ahmedabad")
            await page.context.set_geolocation({"latitude": 0, "longitude": 0})
            await near.click()
            await page.get_by_text("No listed city", exact=False).wait_for(timeout=5000)
            assert await city.input_value() == "Ahmedabad"
            await city.select_option("")
            await page.wait_for_url("**/discover")
            await page.context.clear_permissions()
            menu = page.get_by_role("button", name="Navigation menu")
            await menu.click()
            assert await menu.get_attribute("aria-expanded") == "true"
            assert await page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            for i, name in enumerate(["Craft N Code (Haryana)", "SPICE 01", "Craft N Code (Andhra Pradesh)", "Design for Access"]):
                events.append({
                    "name": name, "id": str(i), "platform": "Unstop",
                    "registration_deadline": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() + (2 + i * 5) * 86400)),
                    "banner_url": origin + "/favicon_io/android-chrome-192x192.png" if i == 0 else "https://images.invalid/broken.png",
                    "description": "Build an accessible way to explore local events and meet other students.",
                    "source_url": "https://example.test/event", "tags": ["Design", "Accessibility"] if i == 3 else [],
                })
            # Imported snippets often contain truncated emphasis or flattened date lists.
            events[0]["description"] = "Starts:** 1 January - **Registration Deadline:** 4 February - **36-Hour Hackathon:** 25 February"
            events[1]["description"] = "## **Important Dates** - **Registration Deadline:** 4 February - **Hackathon Dates:** 8-9 March 2027 -"
            events[2]["description"] = "## Overview\n- **Build** [tools](https://example.test) for C# &amp; C++ teams."
            events[3]["description"] = "## **Important Dates**"
            await page.goto(origin + "/discover?platform=unstop")
            cards = page.get_by_role("article")
            await cards.nth(3).wait_for()
            assert await cards.first.locator("p").inner_text() == "36-Hour Hackathon \u00b7 25 February"
            assert await cards.nth(1).locator("p").inner_text() == "Hackathon Dates \u00b7 8-9 March 2027"
            assert await cards.nth(2).locator("p").inner_text() == "Build tools for C# & C++ teams."
            assert await cards.nth(3).locator("p").count() == 0
            await cards.nth(1).locator("img").wait_for(state="detached")
            assert await cards.first.locator("img").evaluate("el => getComputedStyle(el).objectFit === 'contain'")
            assert await cards.first.get_by_role("button", name="Track Craft N Code (Haryana)").count() == 1
            for width in (320, 390, 768, 1440):
                await page.set_viewport_size({"width": width, "height": 900})
                assert await page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                assert await cards.evaluate_all("items => items.every(el => el.scrollWidth <= el.clientWidth)")
                assert await page.get_by_text("1 of 12", exact=True).is_visible() == (width < 640)
                assert await page.get_by_role("button", name="Next", exact=True).is_visible()

            # Keep the simulated session and profile responses inside the intercepted browser context.
            await page.evaluate("window.scrollTo(0,0)")
            await check_scene("discover")
            config = dotenv_values(Path(__file__).resolve().parents[1] / ".env.local")
            db_url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL") or config["NEXT_PUBLIC_SUPABASE_URL"]
            project = urlparse(db_url).hostname.split(".")[0]
            fixture = {"access_token": "fixture", "refresh_token": "fixture",
                       "expires_at": int(time.time()) + 3600, "user": user}
            value = base64.urlsafe_b64encode(json.dumps(fixture).encode()).decode().rstrip("=")
            await page.context.add_cookies([{"url": origin, "name": f"sb-{project}-auth-token", "value": "base64-" + value}])
            await page.reload(wait_until="domcontentloaded")
            await page.get_by_text("Loading Discover", exact=False).wait_for()
            await cards.first.wait_for(state="detached")
            assert await page.get_by_role("link", name="Sign In").count() == 0
            assert await page.locator("#workspace-content").count() == 0
            auth_ready.set()
            collapse = page.get_by_role("button", name="Collapse sidebar")
            await collapse.wait_for(timeout=8000)
            await collapse.focus()
            await page.keyboard.press("Enter")
            expand = page.get_by_role("button", name="Expand sidebar")
            assert await expand.get_attribute("aria-expanded") == "false"
            await page.reload()
            await expand.wait_for(timeout=8000)
            await cards.first.wait_for()
            workspace = page.get_by_role("navigation", name="Workspace")
            assert await workspace.get_by_role("link", name="Discover").get_attribute("aria-current") == "page"
            if os.environ.get("HACKTRACK_SCREENSHOT"):
                await page.screenshot(path=os.environ["HACKTRACK_SCREENSHOT"])
            await expand.click()
            await check_scene("workspace")
            reset = page.get_by_role("button", name="Reset filters")
            await reset.click()
            await page.wait_for_url("**/discover")
            await reset.wait_for(state="detached")
            await cards.first.wait_for()
            for width in (768, 1024, 1280, 1440):
                await page.set_viewport_size({"width": width, "height": 900})
                assert await page.locator("#workspace-content").evaluate("el => el.scrollWidth <= el.clientWidth")
            await page.set_viewport_size({"width": 390, "height": 844})
            await page.get_by_role("button", name="Open workspace navigation").click()
            await page.get_by_role("dialog").get_by_role("link", name="Dashboard").wait_for()
            await page.keyboard.press("Escape")
            await page.context.clear_cookies()
            response = await page.goto(origin)
            policy = response.headers["content-security-policy"]
            assert "'nonce-" in policy and "'strict-dynamic'" in policy
            assert "'unsafe-eval'" not in policy
            assert "no-store" in response.headers["cache-control"]
            second = await page.request.get(origin)
            assert second.headers["content-security-policy"] != policy
            skip = page.get_by_role("link", name="Skip to main content")
            await skip.wait_for()
            await page.keyboard.press("Tab")
            assert await skip.evaluate("el => document.activeElement === el")
            footer = page.get_by_role("navigation", name="Footer")
            links = footer.get_by_role("link")
            assert [await link.get_attribute("href") for link in await links.all()] == [
                "/discover", "/check", "https://github.com/rudraparmar76/HackTrack",
                "https://github.com/rudraparmar76/HackTrack/issues", "/login",
            ]
            for width in (320, 390, 768, 1440):
                await page.set_viewport_size({"width": width, "height": 844})
                await footer.scroll_into_view_if_needed()
                boxes = [await link.bounding_box() for link in await links.all()]
                assert all(box["height"] >= 40 and box["x"] + box["width"] <= width for box in boxes)
                assert all(a["y"] + a["height"] <= b["y"] for a,b in zip(boxes, boxes[1:]))
            await links.first.focus()
            await page.keyboard.press("Tab")
            assert await links.nth(1).evaluate("a => document.activeElement === a")
            card = await page.locator('meta[property="og:image"]').get_attribute("content")
            assert card.endswith("/walkthrough/hacktrack.png")
            sources = page.get_by_role("region", name="Browse hackathons by platform")
            assert await sources.get_by_role("link").count() == 7
            for source in await sources.get_by_role("link").all():
                name = (await source.inner_text()).lower().replace(" ", "%20")
                assert await source.get_attribute("href") == "/discover?platform=" + name
            for width in (1440, 1024, 768, 390, 320):
                await page.set_viewport_size({"width": width, "height": 900})
                await page.evaluate("window.scrollTo(0,0)")
                if shots := os.environ.get("LANDING_SHOTS"):
                    await page.screenshot(path=Path(shots) / f"landing{width}.png", animations="disabled", full_page=True)
                assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
                assert await page.get_by_role("heading", level=1).is_visible()
            menu = page.get_by_role("button", name="Toggle navigation")
            await menu.click()
            await page.keyboard.press("Escape")
            assert await menu.get_attribute("aria-expanded") == "false"
            await menu.click()
            await page.get_by_role("link", name="Features", exact=True).click()
            await page.wait_for_url("**/#features")
            assert await menu.get_attribute("aria-expanded") == "false"
            faq = page.locator("#faq details").first
            await faq.locator("summary").press("Enter")
            assert await faq.locator("p").is_visible()
            await page.locator("#about summary").click()
            await page.get_by_text("Hackathon Mindfulness", exact=True).wait_for()
            await page.locator("#about summary").click()
            await page.get_by_text("Hackathon Mindfulness", exact=True).wait_for(state="detached")
            showcase = page.locator("#features")
            tabs = showcase.get_by_role("tab")
            assert await tabs.count() == 4
            assert await showcase.get_by_role("tabpanel").count() == 1
            assert await tabs.first.get_attribute("aria-selected") == "true"
            await showcase.get_by_role("button", name="See AI analysis").click()
            assert await tabs.nth(1).evaluate("el=>document.activeElement===el")
            await showcase.get_by_role("button", name="Mark sample task done").click()
            await showcase.get_by_text("Done · Remove duplicate pins", exact=True).wait_for()
            await showcase.get_by_role("button", name="Reset example").click()
            await tabs.nth(1).press("ArrowRight")
            await showcase.get_by_role("button", name="Try a 5 PM deadline").click()
            await showcase.get_by_text("Synced", exact=True).wait_for()
            await showcase.get_by_role("button", name="Reset example").click()
            await tabs.nth(2).press("Home")
            await tabs.first.press("ArrowLeft")
            assert await tabs.last.get_attribute("aria-selected") == "true"
            await page.get_by_role("button", name="Try trimming 30 seconds").click()
            await page.get_by_text("0 blockers", exact=True).wait_for()
            await page.get_by_role("button", name="Reset example").click()
            await page.get_by_text("1 blocker", exact=True).wait_for()
            assert await page.get_by_role("link", name="Check my submission").get_attribute("href") == "/check"
            assert await page.locator("#walkthrough video").get_attribute("src") is None
            for i, seconds in enumerate([50.24, 55.97, 19.2]):
                await tabs.nth(i).click()
                await showcase.get_by_role("link", name="Watch ", exact=False).click()
                await page.wait_for_function("""n => {
                    const v = document.querySelector('#walkthrough video')
                    return !v.paused && !v.seeking && v.currentTime >= n && v.currentTime < n+3
                }""", arg=seconds)
            previews = page.locator('#feature-guide a[href="#walkthrough"][aria-label^="Watch "]')
            groups = page.locator("#feature-guide").get_by_role("button", expanded=False)
            assert await groups.count() == 3
            assert not await previews.first.is_visible()
            for group in await page.locator("#feature-guide").get_by_role("button").all():
                await group.press("Enter")
                assert await group.get_attribute("aria-expanded") == "true"
            assert await previews.first.is_visible()
            examples = page.locator("#feature-guide details")
            assert await examples.count() == 3
            for example in await examples.all():
                await example.locator("summary").click()
                assert await example.locator("p").is_visible()
            times = [12.47, 15.52, 26.1, 32.74, 36.1, 39.5, 44.74, 68.6, 72.15, 75.1, 87.34]
            assert await previews.count() == len(times)
            for link, seconds in zip(await previews.all(), times):
                await link.click()
                await page.wait_for_function("""n => {
                    const v = document.querySelector('#walkthrough video')
                    return !v.paused && !v.seeking && v.currentTime >= n && v.currentTime < n+3
                }""", arg=seconds)
            print("Landing layouts, interactive check and all feature previews passed.")
            for width,height,version in [(1440,844,"demo"),(375,844,"mobile"),(360,640,"mobile")]:
                await page.set_viewport_size({"width":width,"height":height})
                await page.goto(origin + "/")
                video = page.locator("#walkthrough video")
                assert await video.get_attribute("src") is None
                await page.get_by_role("link",name="Watch demo",exact=True).click()
                await page.wait_for_url("**/#walkthrough")
                await page.wait_for_function("""() => {
                  const v=document.querySelector('#walkthrough video')
                  return !v.paused && v.currentTime > .3 && v.textTracks[0]?.activeCues?.length
                }""")
                assert (await video.evaluate("v=>v.currentSrc")).endswith("/"+version+".mp4")
                assert await video.evaluate("v=>v.duration===96 && v.controls && v.textTracks[0].cues.length===35")
                assert await video.evaluate("v=>v.videoHeight>v.videoWidth") == (version=="mobile")
                pos = await video.bounding_box()
                assert abs(pos["width"]/pos["height"] - (9/16 if version=="mobile" else 16/9)) < .01
                nav_bottom = await page.locator("nav").first.evaluate("el=>el.getBoundingClientRect().bottom")
                assert nav_bottom <= pos["y"] < 390 and pos["y"]+pos["height"] <= height, pos
                await page.get_by_role("button",name="Passport",exact=False).click()
                await page.wait_for_function("""() => {
                  const v=document.querySelector('#walkthrough video')
                  return !v.paused && !v.seeking && v.currentTime>87.5 && v.currentTime<90
                }""")
                chapter=page.get_by_role("button",name="Passport",exact=False)
                await page.wait_for_function("""() =>
                  document.querySelector('[aria-label="Video chapters"] [aria-current=true]')?.textContent.includes("Passport")""")
                assert await chapter.evaluate("el=>getComputedStyle(el).backgroundColor") == "rgb(225, 243, 235)"
                await page.goto(origin + "/")
                await page.reload()
                await page.get_by_role("button",name="Find teammates",exact=False).click()
                await page.wait_for_function("""() => {
                  const v=document.querySelector('#walkthrough video')
                  return !v.paused && !v.seeking && v.currentTime>39.7 && v.currentTime<43
                }""")
                await page.reload()
                if width < 640:
                    await page.get_by_role("button",name="Toggle navigation").click()
                await page.get_by_role("link",name="Demo",exact=True).or_(
                    page.get_by_role("link",name="DEMO",exact=True)).click()
                await page.wait_for_url("**/#walkthrough")
                await page.wait_for_function("""() => {
                  const v=document.querySelector('#walkthrough video')
                  return !v.paused && v.currentTime > .25 && v.getBoundingClientRect().top < innerHeight
                }""")
            print("Landing demo, captions and chapter jumps passed for mobile and desktop.")
            await sources.get_by_role("link", name="Hack Club").click()
            await page.wait_for_url("**/discover?platform=hack%20club")
            await page.get_by_role("button", name="Remove platform filter").wait_for()
            assert (await page.get_by_label("Filter by platform").inner_text()).lower() == "hack club"
            await browser.close()
            print("Passed location permissions, city detection, mobile discovery, keyboard retry, menu, viewport and skip-link checks.")
    finally:
        server.terminate()
        server.wait(timeout=15)


if __name__ == "__main__":
    asyncio.run(main())
