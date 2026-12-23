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
