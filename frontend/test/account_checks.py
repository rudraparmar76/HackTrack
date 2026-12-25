"""Public layout checks can also run signed out against the live release."""
import asyncio
import os
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.async_api import async_playwright


async def check_forms(page, origin):
    for mode, title in [("login", "Welcome back"), ("signup", "Join HackTrack")]:
        await page.goto(origin + ("/login" if mode == "login" else "/login?mode=signup"))
        await page.get_by_role("heading", name=title).wait_for()
        await page.get_by_role("button", name="Continue with Google").wait_for()
        await page.get_by_role("link", name="HackTrack home").wait_for()
        await page.keyboard.press("Tab")
        assert await page.get_by_role("link", name="HackTrack home").evaluate("el => document.activeElement === el")
        for width, height in [(320,568), (390,844), (768,1024), (912,720), (1366,840)]:
            await page.set_viewport_size({"width":width, "height":height})
            assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (mode, width)
            assert await page.locator("form").evaluate("el => el.scrollWidth <= el.clientWidth"), (mode, width)
            submit = page.get_by_role("button", name="Sign in" if mode == "login" else "Create account", exact=True)
            await page.get_by_role("button", name="Show password").focus()
            await page.keyboard.press("Tab")
            assert await submit.evaluate("el => el === document.activeElement"), (mode, width)
            assert await submit.evaluate("el => el.getBoundingClientRect().bottom <= innerHeight + 1"), (mode, width)
            await page.get_by_role("link", name="HackTrack home").focus()
            await page.evaluate("window.scrollTo(0,0)")
            if shots := os.environ.get("THEME_SHOTS"):
                await page.screenshot(path=Path(shots) / f"{mode}-{width}.png", full_page=True, animations="disabled")
    print("Login and signup layout and keyboard checks passed at five widths.")


async def check_auth_responses(page, origin, cors):
    # Run only on the loopback server behind discovery_smoke's provider fixtures.
    for mode in ("/login", "/login?mode=signup"):
        await page.goto(origin + mode)
        # Capture the handoff without contacting Google or using a real account.
        async def consent(route):
            await route.fulfill(content_type="text/html", body="<p>Simulated consent</p>")
        await page.route("**/auth/v1/authorize**", consent)
        async with page.expect_request("**/auth/v1/authorize**") as auth:
            await page.get_by_role("button", name="Continue with Google").click()
        query = parse_qs(urlparse((await auth.value).url).query)
        assert query["provider"] == ["google"]
        assert query["redirect_to"] == [origin + "/auth/callback?next=%2Fdashboard"]
        await page.get_by_text("Simulated consent").wait_for()
        await page.unroute("**/auth/v1/authorize**", consent)
    print("Both Google handoff checks passed.")

    async def sign_in(route):
        if route.request.method == "OPTIONS":
            return await route.fulfill(status=204, headers={**cors, "Access-Control-Allow-Methods":"POST, OPTIONS"})
        assert route.request.method == "POST"
        unverified = route.request.post_data_json["email"] == "unverified@example.test"
        await route.fulfill(status=400, headers={**cors, "X-Supabase-Api-Version":"2024-01-01",
            "Access-Control-Expose-Headers":"X-Supabase-Api-Version"}, json={
            "code":"email_not_confirmed" if unverified else "invalid_credentials",
            "message":"Email not confirmed" if unverified else "Invalid login credentials"})
    await page.route("**/auth/v1/token**", sign_in)
    await page.goto(origin + "/login")
    await page.get_by_label("Email", exact=True).fill("test@example.test")
    await page.get_by_label("Password", exact=True).fill("sample-only")
    await page.get_by_role("button", name="Sign in", exact=True).click()
    await page.get_by_role("alert").filter(has_text="Invalid login credentials").wait_for(timeout=6000)
    await page.get_by_label("Email", exact=True).fill("unverified@example.test")
    await page.get_by_role("button", name="Sign in", exact=True).click()
    await page.get_by_role("heading", name="Check your email").wait_for(timeout=6000)
    await page.get_by_role("button", name="Go to sign in").click()
    assert await page.get_by_label("Password", exact=True).input_value() == ""
    await page.wait_for_function("document.activeElement.id === 'account-title'")
    await page.unroute("**/auth/v1/token**", sign_in)
    print("Incorrect password and unconfirmed account recovery passed.")


async def check_live():
    origin = "https://www.hack-track.tech"
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel=os.getenv("CHROME_CHANNEL") or None)
        page = await browser.new_page(reduced_motion="reduce")
        try:
            await check_forms(page, origin)
            await page.get_by_role("button", name="Sign in", exact=True).click()
            await page.get_by_role("heading", name="Welcome back").wait_for()
            await page.get_by_role("button", name="Sign up", exact=True).click()
            await page.wait_for_url(origin + "/login?mode=signup")
            await page.reload()
            await page.get_by_role("heading", name="Join HackTrack").wait_for()
            print("Live form switching and refresh passed without submitting credentials.")
        finally:
            await browser.close()


if __name__ == "__main__":
    asyncio.run(check_live())
