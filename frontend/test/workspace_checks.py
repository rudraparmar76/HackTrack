import os


def open_tool(page, label):
    tab = page.get_by_role("tab", name=label, exact=True)
    if tab.is_visible():
        tab.click()
    else:
        page.get_by_role("button", name="All tools").click()
        page.get_by_role("menuitem", name=label, exact=True).click()
    page.get_by_role("tab", name=label, exact=True, selected=True).wait_for()


def check_scroll(page, origin, events):
    event = {"user_id":"fixture","id":"long","name":"Hacksprint 3.0","platform":"devfolio",
             "status":"registered","url":"https://example.org/event","description":"Build real projects with your team and present them to the judges.\n"*90}
    events.append(event)
    page.set_viewport_size({"width":1450,"height":734})
    page.goto(origin+"/hackathon/long",timeout=120000)
    page.get_by_role("heading",name="Hacksprint 3.0").wait_for(timeout=60000)
    page.get_by_text("Set up project",exact=True).first.wait_for()
    for width in (1450, 820, 390, 320):
        page.set_viewport_size({"width":width,"height":734})
        main = page.locator("#workspace-content")
        page.evaluate("window.scrollTo(0,0)")
        main.evaluate("el=>el.scrollTop=0")
        page.wait_for_timeout(350)
        assert main.evaluate("el=>el.scrollHeight>el.clientHeight && el.scrollWidth<=el.clientWidth")
        bar = page.get_by_role("tablist",name="Event workspace")
        assert bar.evaluate("el=>el.scrollWidth<=el.clientWidth && el.clientHeight<=50")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if os.getenv("GUARDIAN_SCREENSHOTS"):
            page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+f"/scroll-{width}.png")
        # Recreate a second scroll range outside the app, as in the screen recording.
        page.evaluate("""() => {
          const spacer=document.createElement('div');
          spacer.id='outer-overflow';
          spacer.style.height='200vh';
          document.body.appendChild(spacer);
        }""")
        page.mouse.move(width-140,600)
        page.mouse.wheel(0,18000)
        page.wait_for_timeout(300)
        page.mouse.wheel(0,2100)
        page.wait_for_timeout(300)
        assert main.evaluate("""el => window.scrollY===0 && document.body.scrollTop===0 &&
          el.getBoundingClientRect().top===0 && Math.abs(el.lastChild.getBoundingClientRect().bottom-innerHeight)<2"""), width
        assert page.evaluate("document.documentElement.scrollHeight===innerHeight")
        # scrollIntoView and focus must not expose space below the sidebar.
        page.evaluate("""() => {
            document.body.scrollTop=300;
            window.scrollTo(0,300);
            document.getElementById("project-ideas").scrollIntoView({block:"start"});
        }""")
        assert main.evaluate("el=>el.getBoundingClientRect().top===0 && el.getBoundingClientRect().bottom===innerHeight"),width
        page.evaluate("document.getElementById('outer-overflow').remove()")
        main.evaluate("el=>el.scrollTop=0")
        all_tools = page.get_by_role("button", name="All tools")
        all_tools.press("Enter")
        menu = page.get_by_role("menu")
        menu.wait_for()
        assert menu.get_by_role("menuitem").count()==12
        assert menu.evaluate("el=>el.scrollWidth<=el.clientWidth")
        if os.getenv("GUARDIAN_SCREENSHOTS"):
            page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+f"/menu-{width}.png", animations="disabled")
        page.keyboard.press("Escape")
        menu.wait_for(state="hidden")
        page.wait_for_function("document.activeElement?.getAttribute('aria-label')==='All tools'")
        page.get_by_role("button",name="Change stage").click()
        page.get_by_role("menuitem",name="Registered").wait_for()
        if os.getenv("GUARDIAN_SCREENSHOTS"):
            page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+f"/stage-{width}.png", animations="disabled")
        page.keyboard.press("Escape")
        page.get_by_role("menu").wait_for(state="hidden")
        print("Long workspace, grouped tools and stage picker passed at",width,flush=True)
    page.get_by_role("button",name="Edit event",exact=True).click()
    editor = page.get_by_role("dialog")
    assert editor.get_by_label("Name",exact=True).input_value() == event["name"]
    assert editor.get_by_role("button",name="Delete event").is_visible()
    page.keyboard.press("Escape")
    editor.wait_for(state="hidden")
    page.get_by_role("button",name="Calendar settings",exact=True).click()
    page.locator("#event-calendar[open]").wait_for()
    # The long fixture returns an invalid empty list for a prize report.
    open_tool(page, "Prizes")
    page.get_by_text("Couldn’t load the prize report.",exact=False).wait_for()
    page.set_viewport_size({"width":1600,"height":775})
    page.goto(origin+"/hackathon/long?tool=ideas")
    page.locator("#project-ideas:focus").wait_for()
    # Focus can arrive a frame before the workspace finishes scrolling to the tool.
    page.wait_for_function("""() => {
      const el = document.querySelector("#workspace-content")
      return el.getBoundingClientRect().top===0 && el.getBoundingClientRect().bottom===innerHeight &&
        el.scrollTop>0 && document.querySelector("#project-ideas:focus")?.getBoundingClientRect().bottom<=innerHeight+1
    }""", timeout=4000)
    events.remove(event)


def check_all_tabs(page, origin):
    # Run after Passport tests. The demo War Room fixture sets the stage to building.
    page.goto(origin+"/hackathon/demo")
    page.get_by_role("region", name="Smart Project Workspace").wait_for()
    main = page.locator("#workspace-content")
    bar = page.get_by_role("tablist",name="Event workspace")
    all_tools = page.get_by_role("button", name="All tools")
    menu = page.get_by_role("menu")
    for width in (320, 1366):
        page.set_viewport_size({"width":width,"height":820})
        main.evaluate("el=>el.scrollTop=el.scrollHeight")
        all_tools.click()
        menu.wait_for()
        labels = ["Overview", "Intelligence", "Idea check", "Prizes", "Find teammates",
                  "Team (0)", "Progress", "Notes", "Checklist", "War Room", "Pitch practice", "Passport"]
        assert menu.get_by_role("menuitem").count() == len(labels)
        page.keyboard.press("Escape")
        menu.wait_for(state="hidden")
        for label in labels[1:] + labels[:1]:
            open_tool(page, label)
            active = page.get_by_role("tabpanel")
            active.wait_for()
            active.get_by_role("heading").first.wait_for()
            page.wait_for_function("""() => {
                const panel=document.querySelector('[role=tabpanel][data-state=active]');
                const bar=document.querySelector('[role=tablist]');
                return panel && panel.getBoundingClientRect().top >= bar.getBoundingClientRect().bottom-1;
            }""",timeout=4000)
            assert main.evaluate("el=>el.scrollWidth<=el.clientWidth"),(width,label)
            assert bar.evaluate("el=>el.scrollWidth<=el.clientWidth"),(width,label)
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.path.join(os.environ["GUARDIAN_SCREENSHOTS"],
                    f"tab-{width}-{label}.png"),animations="disabled")
        print("All 12 workspace tabs, sticky navigation and overflow checks passed at",width,flush=True)
