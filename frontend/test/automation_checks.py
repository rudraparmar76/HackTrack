"""Local documents and provider responses, no account credentials or external mail."""
import base64


def check_automation(page, origin, browser, errors):
    page.set_viewport_size({"width":390,"height":844})
    source = browser.new_page(viewport={"width":1160, "height":380})
    source.set_content('<main style="background:white;font:42px/1.8 Arial;padding:20px">Event name: Campus Hackathon<br>Register by 10 January 2027<br>Submission deadline: 2027-01-15</main>')
    pdf=source.pdf()
    png=source.locator("main").screenshot()
    source.set_content('<img width="740" src="data:image/png;base64,'+base64.b64encode(png).decode()+'">')
    scanned=source.pdf()
    source.close()
    page.goto(origin+"/hackathon/new",timeout=90000)
    page.get_by_text("Import a PDF, screenshot or email",exact=False).click()
    text=page.get_by_label("Organizer email or extracted text")
    text.fill("Subject: Coast Jam\\nTeam size: 2-4\\nRegister by January 10, 2027".replace("\\n","\n"))
    page.get_by_text("Fill event details").click()
    name=page.get_by_role("textbox",name="Hackathon name",exact=True)
    assert name.input_value()=="Coast Jam"
    for mime,content in [("application/pdf",pdf),("image/png",png),("application/pdf",scanned)]:
        text.fill("")
        page.get_by_label("Event document").set_input_files({"name":"entry."+mime.split("/")[1],"mimeType":mime,"buffer":content})
        try:
            page.get_by_text("2027-01-15",exact=True).wait_for(timeout=60000)
        except Exception:
            print(mime, text.input_value()[:120],page.get_by_role("status").all_text_contents(),errors,flush=True)
            raise
        page.get_by_text("Fill event details").click()
        assert name.input_value()=="Coast Jam"
        assert page.locator("#workspace-content").evaluate("el=>el.scrollWidth<=el.clientWidth")
        print("Document import and existing field protection",mime,flush=True)
    page.goto(origin+"/hackathon/demo")
    page.get_by_text("Automation & AI Copilot").click()
    page.get_by_label("My automatic reminders").select_option("in-app")
    page.get_by_text("Automatic reminders updated.").wait_for()
    with page.expect_download() as download:
        page.get_by_text("Download calendar").click()
    assert b"DTSTART;VALUE=DATE:20270115" in download.value.path().read_bytes()
    page.get_by_text("Connect a calendar",exact=True).click()
    page.get_by_text("Sync to Google Calendar",exact=True).click()
    page.get_by_text("1 date synced",exact=False).wait_for()
    page.get_by_label("Ask AI Copilot").fill("Pitch tips?")
    page.get_by_role("button",name="Ask Copilot").click()
    page.locator("ol").get_by_text("Time your demo.").wait_for()
    page.get_by_label("Ask AI Copilot").fill("What next?")
    page.get_by_role("button",name="Ask Copilot").click()
    page.get_by_text("AI unavailable",exact=False).wait_for()
    page.get_by_text("Set up project",exact=True).click()
    dialog=page.get_by_role("dialog")
    dialog.get_by_text("Import from GitHub").click()
    dialog.get_by_text("Browse my repositories").click()
    dialog.get_by_role("button",name="Private repositories",exact=True).click()
    dialog.get_by_role("button",name="All repositories",exact=True).wait_for()
    dialog.get_by_text("GitHub App installation required",exact=True).wait_for()
    dialog.get_by_role("button",name="Refresh repositories").click()
    dialog.get_by_text("test/secret",exact=True).click()
    dialog.get_by_text("Test connected repo").wait_for()
    dialog.get_by_text("Rust, Python",exact=False).wait_for()
    dialog.get_by_label("GitHub repository").fill("team/sample")
    dialog.get_by_text("One-time token lookup (optional)",exact=True).click()
    token=dialog.get_by_label("GitHub token")
    token.fill("github_pat_"+"x"*25)
    dialog.get_by_role("button",name="Preview repository").click()
    dialog.get_by_text("Private metadata.",exact=False).wait_for()
    assert token.input_value()==""
    dialog.get_by_role("button",name="Fill blank fields").click()
    assert dialog.get_by_label("Project title").input_value()=="sample"
    assert dialog.get_by_label("What will you build?").input_value()=="A useful project"
    assert dialog.locator('[name="repository"]').input_value()==""
    page.keyboard.press("Escape")
    assert not errors,errors
    print("Email import, real calendar download, automation settings, Copilot fallback and private repository preview passed",flush=True)
