"""The onboarding journey shares guardian_smoke's isolated Next.js session."""
import os


def check_guide(page, origin, events, errors):
    def shot(name):
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if os.getenv("GUARDIAN_SCREENSHOTS"):
            page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/"+name+".png",animations="disabled")

    page.set_default_timeout(22000)
    page.goto(origin+"/dashboard",timeout=80000)
    page.get_by_text("Track your first hackathon",exact=True).wait_for()
    assert not page.get_by_label("Search tracked hackathons").count()
    assert page.get_by_role("link", name="Connected apps").get_attribute("href")=="/settings#connections"
    shot("start-mobile")
    page.get_by_role("button",name="Quick tour",exact=True).click()
    page.get_by_text("Step 1 of 3").wait_for()
    page.keyboard.press("Escape")
    page.get_by_role("dialog").wait_for(state="hidden")
    guide=page.get_by_role("button",name="Feature guide",exact=True)
    dialog=page.get_by_role("dialog")
    search=dialog.get_by_role("searchbox",name="Search features")
    guide.press("Enter")
    def check_demo(version):
        watch = dialog.get_by_role("button", name="Watch demo", exact=True)
        watch.click()
        video = dialog.locator("video")
        page.wait_for_function("""() => {
           const v = document.querySelector('[role="dialog"] video')
           return v && !v.paused && v.currentTime > 0.25 && v.textTracks[0]?.cues?.length
        }""")
        assert video.evaluate("v=>v.currentSrc").endswith("/"+version+".mp4")
        assert video.evaluate("v=>v.duration") == 96
        dialog.get_by_role("button", name="Prepare to submit", exact=False).click()
        page.wait_for_function("""() => {
          const v=document.querySelector("video")
          return !v.seeking && v.currentTime > 68.8 && v.currentTime < 71 && !v.paused
            && v.textTracks[0].activeCues[0]?.text.includes('The demo')
        }""")
        assert page.url == origin+"/dashboard"
        shot("watch-"+version)
        if version == "mobile":
            page.keyboard.press("Escape")
        else:
            dialog.get_by_role("button", name="Back to guide").click()
        watch.wait_for()
        page.wait_for_function("document.activeElement.textContent.includes('Watch demo')")
        assert not page.locator('video').count()

    dialog.get_by_role("button", name="Watch demo").wait_for()
    shot("guide-portrait")
    search.fill("pitch")
    check_demo("mobile")
    assert search.input_value()=="pitch"
    search.fill("")
    dialog.get_by_role("button",name="Quick tour").click()
    dialog.get_by_text("Step 1 of 3").wait_for()
    dialog.get_by_role("button",name="Next").click()
    dialog.get_by_role("button",name="Research past events").click()
    dialog.get_by_text("This tool lives",exact=False).wait_for()
    dialog.get_by_role("button",name="Back to guide").click()
    dialog.get_by_role("button",name="Next").click()
    dialog.get_by_text("Step 3 of 3").wait_for()
    dialog.get_by_role("button",name="Done").click()
    page.set_viewport_size({"width":1366,"height":900})
    dialog.wait_for(state="hidden")
    shot("start")
    guide.click()
    dialog.get_by_role("button", name="Watch demo").wait_for()
    shot("guide-home")
    assert dialog.get_by_role("heading", name="Feature guide").evaluate(
        "el => getComputedStyle(el).color == 'rgb(255, 255, 255)'")
    check_demo("demo")
    page.keyboard.press("Escape")
    dialog.wait_for(state="hidden")
    print("Guide video, both formats, chapters, captions, Back, Escape and restored search passed",flush=True)
    page.get_by_role("link",name="I have an event").click()
    page.get_by_label("Hackathon name",exact=True).fill("River Jam")
    page.get_by_role("button",name="Track hackathon",exact=True).click()
    page.wait_for_url("**/hackathon/river")
    page.get_by_text("Try next · Hackathon Intelligence",exact=True).wait_for()
    page.get_by_role("button",name="Hide suggestions",exact=True).click()
    page.reload()
    guide.click()
    dialog.get_by_role("button",name="Show suggestions").click()
    search.fill("does not exist")
    dialog.get_by_text("No matching features.").wait_for()
    dialog.get_by_role("button",name="Clear search").click()
    dialog.get_by_role("button",name="Submit",exact=True).click()
    shot("guide")
    page.keyboard.press("Escape")
    dialog.wait_for(state="hidden")
    page.get_by_role("button",name="Open tool",exact=True).click()
    page.wait_for_url("**/river?tool=intelligence")
    page.get_by_role("tab",name="Intelligence",selected=True).wait_for()
    page.goto(origin+"/dashboard")
    page.get_by_role("link",name="River Jam",exact=True).wait_for()
    shot("tracked")
    for route,heading in [("reminders","Reminders"), ("settings","Settings"), ("help","Help")]:
        page.goto(origin+"/"+route)
        page.get_by_role("heading", name=heading, level=1, exact=True).wait_for()
        if route == "reminders":
            page.get_by_role("button", name="New reminder").wait_for()
        if route == "settings":
            page.get_by_role("button", name="Save profile").wait_for()
        page.locator("#workspace-content").evaluate("el => el.scrollTop = 0")
        for width in (320, 768, 1366):
            page.set_viewport_size({"width":width,"height":900})
            assert page.locator("#workspace-content").evaluate("el => el.scrollWidth <= el.clientWidth"), (route,width)
            shot(f"{route}-{width}")
    page.goto(origin+"/dashboard")
    page.get_by_role("link",name="River Jam",exact=True).wait_for()
    assert not page.get_by_text("Track your first hackathon",exact=True).count()
    page.get_by_role("link",name="Discover",exact=True).click()
    page.get_by_role("button",name="Track Coast Jam").click()
    page.get_by_text("Could not track this event",exact=True).first.wait_for()
    assert len(events)==1
    page.get_by_role("button",name="Track Coast Jam").click()
    page.wait_for_url("**/hackathon/coast")
    page.get_by_role("heading",name="Coast Jam",exact=True).wait_for()
    tools = page.get_by_role("region", name="Project tools")
    for key, label, target in [
        ("github", "GitHub", "github-activity"),
        ("calendar", "Google Calendar", "event-calendar"),
        ("copilot", "Copilot", "event-copilot"),
        ("analysis", "AI progress", "progress-analysis"),
    ]:
        page.goto(origin+"/dashboard")
        tools.get_by_label("Project workspace").select_option("coast")
        tools.get_by_role("button", name=label, exact=True).click()
        page.wait_for_function("!document.querySelector('[aria-labelledby=project-tools]').innerText.includes('Checking connection')")
        link=tools.locator('a[href="/hackathon/coast?tool='+key+'"]')
        link.click()
        page.wait_for_url("**/coast?tool="+key)
        page.wait_for_function("id=>document.activeElement.id===id", arg=target)
        if key=="calendar":
            page.get_by_text("No dates to sync yet.",exact=False).wait_for()
            page.get_by_role("button",name="Clear synced dates for this event").wait_for()
        if key=="github":
            page.get_by_role("button", name="Browse my repositories").wait_for()
        if key=="copilot":
            page.get_by_label("Ask AI Copilot").wait_for()
    print("Workspace selection and all four dashboard shortcuts passed", flush=True)
    page.goto(origin+"/dashboard")
    guide.click()
    dialog.get_by_role("button", name="Automate", exact=True).click()
    assert dialog.get_by_role("link",name="Connected apps",exact=False).get_attribute("href")=="/settings#connections"
    dialog.get_by_role("combobox",name="Workspace").select_option("coast")
    search.fill("pitch")
    dialog.get_by_role("link",name="AI Judge",exact=False).click()
    page.wait_for_url("**/coast?tool=pitch")
    page.get_by_role("heading",name="AI Judge & Pitch Simulator").wait_for()
    page.reload()
    page.get_by_role("heading",name="AI Judge & Pitch Simulator").wait_for()
    assert page.get_by_role("tab",name="Pitch practice").get_attribute("aria-selected")=="true"
    page.set_viewport_size({"width":390,"height":844})
    guide.click()
    search.fill("project ideas")
    dialog.get_by_role("button",name="AI Project Ideas",exact=False).click()
    page.wait_for_url("**/coast?tool=ideas")
    page.wait_for_function("document.activeElement.id === 'project-ideas'")
    page.get_by_role("button",name="Add a problem statement",exact=True).press("Enter")
    dialog.wait_for()
    submit=dialog.get_by_role("button",name="Save Problem Statement")
    assert submit.is_disabled()
    dialog.get_by_label("Title or description").fill("Help people plan journeys")
    page.keyboard.press("Tab")
    assert dialog.get_by_label("Track (optional)").evaluate("el=>el===document.activeElement")
    assert submit.is_enabled()
    page.keyboard.press("Escape")
    dialog.wait_for(state="hidden")
    guide.click()
    search.fill("deadline")
    shot("guide-mobile")
    dialog.get_by_role("button",name="Hackathon War Room",exact=False).click()
    page.wait_for_url("**/coast?tool=war-room")
    page.get_by_role("tab",name="War Room",selected=True).wait_for()
    page.go_back()
    page.wait_for_url("**/coast?tool=ideas")
    page.wait_for_function("document.activeElement.id === 'project-ideas'")
    page.goto(origin+"/help")
    page.get_by_label("Search help").fill("passport")
    page.get_by_role("button",name="Search features").click()
    dialog.get_by_role("link",name="Hackathon Passport",exact=False).click()
    page.wait_for_url("**/river?tool=passport")
    page.get_by_role("tab",name="Passport").wait_for()
    assert page.get_by_role("tab",name="Passport").get_attribute("aria-selected")=="true"
    page.goto(origin+"/hackathon/river?tool=unknown")
    page.get_by_role("tab",name="Overview").wait_for()
    assert page.get_by_role("tab",name="Overview").get_attribute("aria-selected")=="true"
    assert len(events)==2 and not errors, errors
    print("Onboarding, both tracking paths, tour, workspace picker, suggestions, direct links, Help, mobile and history passed",flush=True)

def check_pages(page, origin, notifications):
    def widths(name):
        for width in (320, 768, 1366):
            page.set_viewport_size({"width":width,"height":900})
            page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
            assert page.locator("#workspace-content").evaluate("el => el.scrollWidth <= el.clientWidth"), (name,width)
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.path.join(os.environ["GUARDIAN_SCREENSHOTS"],f"{name}-{width}.png"),animations="disabled")

    page.goto(origin+"/profile",timeout=90000)
    page.get_by_role("heading",name="Test Builder").wait_for()
    page.get_by_text("Private profile",exact=True).wait_for()
    assert page.get_by_role("link",name="Campus Jam",exact=False).get_attribute("href")=="/hackathon/demo"
    widths("profile")
    page.get_by_role("link",name="Edit profile").click()
    page.get_by_role("heading",name="Connected apps").wait_for()
    page.get_by_label("Make my profile public").check()
    assert page.get_by_label("Username",exact=True).is_visible()
    page.get_by_label("Make my profile public").uncheck()

    page.goto(origin+"/hackathon/new")
    page.get_by_label("Hackathon URL").fill("https://example.org/hackathon")
    page.get_by_role("button",name="Import details").click()
    page.get_by_text("Details imported.",exact=False).wait_for()
    assert page.get_by_label("Hackathon name",exact=True).input_value()=="Campus Jam"
    page.locator("summary").filter(has_text="Team size and invitations").click()
    assert page.get_by_label("Maximum",exact=True).input_value()=="4"
    page.get_by_role("button",name="Add track").click()
    page.get_by_label("Problem statement",exact=True).fill("Reduce food waste")
    widths("track")
    page.goto(origin+"/help")
    page.get_by_label("Search help").fill("GitHub commits")
    page.get_by_text("How do I track GitHub commits",exact=False).click()
    assert page.get_by_role("link", name="Connected apps").get_attribute("href")=="/settings#connections"

    page.goto(origin+"/reminders")
    page.get_by_role("button",name="History (1)").click()
    page.get_by_text("Finished task").wait_for()
    page.get_by_role("button",name="Upcoming (0)").wait_for()
    page.get_by_role("button",name="New reminder").click()
    dialog=page.get_by_role("dialog")
    dialog.get_by_role("combobox",name="Hackathon").select_option("river")
    dialog.get_by_label("Message").fill("Review the demo")
    dialog.get_by_label("Date and time",exact=False).fill("2099-05-04T09:30")
    dialog.get_by_role("button",name="Schedule reminder").click()
    page.get_by_text("Review the demo",exact=True).wait_for()
    widths("scheduled")
    notifications.append({"id":"test", "message":"New event date", "hackathon_id":"river", "read":False, "created_at":"2026-01-01"})
    def inbox_unavailable(route):
        if route.request.method == "GET":
            return route.fulfill(status=400, json={"message":"Try again"}, headers={"Access-Control-Allow-Origin": origin})
        return route.fallback()
    page.route("**/rest/v1/notifications**", inbox_unavailable)
    page.goto(origin+"/notifications")
    retry = page.get_by_role("alert").get_by_role("button", name="Retry")
    retry.wait_for()
    page.unroute("**/rest/v1/notifications**", inbox_unavailable)
    retry.click()
    page.get_by_role("button",name="Unread (1)").click()
    page.get_by_text("Unread New event date",exact=True).wait_for()
    widths("notifications")
    page.get_by_role("button",name="Mark all read").click()
    page.get_by_text("All caught up",exact=True).wait_for()
    page.get_by_role("button",name="All (1)").click()
    page.get_by_text("New event date",exact=True).wait_for()
    notifications.clear()
    page.set_viewport_size({"width":390,"height":844})
    page.goto(origin+"/hackathon/river")
    print("Profile, visibility, link import, track fields, help, reminders and unread filters passed",flush=True)
