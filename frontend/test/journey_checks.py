"""Browser journey using guardian_smoke's isolated provider and workspace fixtures."""
import os
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlparse
from workspace_checks import open_tool


def shot(page, name):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if os.getenv("GUARDIAN_SCREENSHOTS"):
        page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/"+name+".png", animations="disabled")


def check_signup(browser, origin, route, user, errors):
    page = browser.new_page(viewport={"width": 375, "height": 812}, reduced_motion="reduce")
    page.set_default_timeout(30000)
    page.route("**/*", route)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(origin+"/", timeout=90000)
    page.get_by_role("link", name="Start Your Journey").first.click()
    page.get_by_role("heading", name="Join HackTrack").wait_for()
    shot(page, "signup")
    page.get_by_label("Email", exact=True).fill(user["email"])
    page.get_by_label("Password", exact=True).fill("sample-only")
    page.get_by_role("button", name="Show password").click()
    page.get_by_role("button", name="Sign in", exact=True).click()
    page.wait_for_url(origin+"/login")
    page.get_by_role("heading", name="Welcome back").wait_for()
    assert page.get_by_label("Email", exact=True).input_value() == user["email"]
    assert page.get_by_label("Password", exact=True).input_value() == ""
    assert page.get_by_label("Password", exact=True).get_attribute("type") == "password"
    page.get_by_role("button", name="Sign up", exact=True).press("Enter")
    page.wait_for_url(origin+"/login?mode=signup")
    page.reload()
    page.get_by_role("heading", name="Join HackTrack").wait_for()
    page.goto(origin+"/auth/callback?error=access_denied&next=%2Fdiscover")
    page.get_by_text("We couldn’t confirm", exact=False).wait_for()
    assert "next=%2Fdiscover" in page.url
    page.clock.install()
    page.goto(origin+"/discover")
    page.get_by_role("button", name="Track Coast Jam").click()
    page.get_by_role("button", name="Sign up", exact=True).click()
    page.get_by_text("We’ll take you back", exact=False).wait_for()
    assert parse_qs(urlparse(page.url).query)["next"] == ["/discover?search=Coast+Jam"]
    page.get_by_label("Name", exact=True).fill("New Builder")
    page.get_by_label("Email", exact=True).fill(user["email"])
    password = page.get_by_label("Password", exact=True)
    password.fill("short")
    create = page.get_by_role("button", name="Create account", exact=True)
    create.click()
    assert password.evaluate("el => !el.validity.valid")
    password.fill("sample-only")
    page.get_by_role("button", name="Show password").click()
    assert password.get_attribute("type") == "text"
    page.get_by_role("button", name="Hide password").click()
    with page.expect_request("**/auth/v1/signup*") as signup:
        create.click()
    callback = parse_qs(urlparse(signup.value.url).query)["redirect_to"][0]
    assert callback.startswith(origin+"/auth/callback?")
    assert parse_qs(urlparse(callback).query)["next"] == ["/discover?search=Coast+Jam"]
    page.get_by_role("heading", name="Check your email").wait_for()
    assert page.get_by_role("button", name="Resend in").is_disabled()
    assert page.get_by_role("heading", name="Check your email").evaluate("el => el === document.activeElement")
    shot(page, "confirm-email")
    page.clock.fast_forward(62000)
    with page.expect_request("**/auth/v1/resend*") as resend:
        page.get_by_role("button", name="Resend confirmation").click()
    assert parse_qs(urlparse(resend.value.url).query)["redirect_to"] == [callback]
    page.get_by_text("Check your inbox for the latest link.").wait_for()
    returned = page.goto(callback+"&code=sample")
    assert returned and returned.ok and page.url == origin+"/discover?search=Coast+Jam", page.url
    page.get_by_role("button", name="Track Coast Jam").wait_for()
    assert page.get_by_role("textbox", name="Search hackathons").input_value() == "Coast Jam"
    confirmed = page
    print("Mobile signup, validation, expired link, resend, callback and event return passed", flush=True)

    page = browser.new_page()
    page.route("**/*", route)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(origin+"/login?mode=signup&next=%2F%2Fexample.org")
    page.get_by_label("Name", exact=True).fill("New Builder")
    page.get_by_label("Email", exact=True).fill(user["email"])
    page.get_by_label("Password", exact=True).fill("sample-only")
    page.get_by_role("button", name="Create account").click()
    page.get_by_role("button", name="Change email").click()
    assert page.get_by_label("Password", exact=True).input_value() == ""
    page.get_by_label("Email", exact=True).fill("instant@example.test")
    page.get_by_label("Password", exact=True).fill("sample-only")
    page.get_by_role("button", name="Create account").click()
    page.wait_for_url(origin+"/dashboard", timeout=60000)
    page.get_by_text("Track your first hackathon", exact=True).wait_for()
    assert not errors, errors
    page.close()
    print("Email correction, instant session and safe redirect passed", flush=True)
    return confirmed


def check_submission(page, origin, events, sample, errors):
    dialog = page.get_by_role("dialog")
    pipeline = page.get_by_role("button", name="Change stage")
    def stage(label):
        pipeline.click()
        return page.get_by_role("menuitem", name=label, exact=True)

    def current(label):
        page.get_by_role("button", name="Change stage, current stage "+label.lower(), exact=True).wait_for()

    stage("Registered").click()
    dialog.get_by_text("No event link saved", exact=False).wait_for()
    page.keyboard.press("Escape")
    dialog.wait_for(state="hidden")
    current("Interested")
    event = next(e for e in events if e["id"] == "coast")
    deadline = (datetime.now(timezone.utc)+timedelta(hours=20)).isoformat()
    event.update(registration_deadline=deadline, submission_deadline=deadline)
    page.goto(origin+"/hackathon/coast")
    page.get_by_role("button", name="Register with the organizer").click()
    link = dialog.get_by_role("link", name="Open event website")
    assert link.get_attribute("href") == sample["source"] and link.get_attribute("target") == "_blank"
    dialog.get_by_role("button", name="I’ve registered").click()
    current("Registered")
    stage("Ideating").click()
    current("Ideating")
    stage("Building").click()
    current("Building")
    open_tool(page, "Progress")
    page.get_by_text("Update the event stage separately.", exact=False).wait_for()
    stage("Submitted").click()
    dialog.get_by_role("button", name="Review submission checklist").click()
    page.get_by_role("tab", name="Checklist", selected=True).wait_for()
    current("Building")
    page.get_by_label("Video length in seconds").fill("120")
    page.get_by_role("button", name="Check submission", exact=True).click()
    page.get_by_text("0 blockers · 0 to confirm").wait_for()
    steps = page.get_by_role("button", name="Submission steps")
    steps.click()
    dialog.get_by_role("button", name="Cancel").click()
    assert event["status"] == "building"
    open_tool(page, "War Room")
    steps.click()
    dialog.get_by_role("heading", name="Submit your project").wait_for()
    shot(page, "final-handoff")
    confirm = dialog.get_by_role("button", name="I’ve submitted")
    confirm.click()
    dialog.get_by_role("alert").wait_for()
    assert event["status"] == "building"
    assert not page.locator(".ht-sent").count()
    confirm.click()
    current("Submitted")
    page.locator(".ht-sent").wait_for()
    shot(page, "submitted")
    page.reload()
    current("Submitted")
    assert not page.locator(".ht-sent").count()
    page.get_by_role("button", name="Create a Passport entry").click()
    page.get_by_role("tab", name="Passport", selected=True).wait_for()
    page.goto(origin+"/dashboard")
    page.get_by_role("button", name="View submitted (1)").click()
    assert not page.get_by_role("button", name="Dismiss deadline reminder").count()
    page.get_by_role("link", name="Coast Jam", exact=True).click()
    current("Submitted")
    page.set_viewport_size({"width": 1366, "height": 900})
    stage("Result").click()
    dialog.get_by_role("button", name="Won").click()
    dialog.get_by_label("What place", exact=False).fill("First")
    dialog.get_by_role("button", name="Save Result").click()
    current("won")
    assert event["won"] and event["placement"] == "First"
    stage("Building").click()
    dialog.get_by_role("button", name="Reopen event").click()
    current("Building")
    assert not event["won"] and event["placement"] is None and not errors, errors
    print("Registration, no URL, Guardian, Checklist, War Room, submission retry, reload, Passport, dashboard and result correction passed", flush=True)
