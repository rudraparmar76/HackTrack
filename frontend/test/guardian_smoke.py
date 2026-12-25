"""Exercise Next.js on loopback with isolated data. Set HACKTRACK_PAGES_ONLY=1 for a quick page regression run."""
import json
import os
import shutil
import socket
import subprocess
import time
from pathlib import Path
from urllib.parse import urlparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright
from guide_checks import check_guide, check_pages
from workspace_checks import check_scroll, check_all_tabs, open_tool
from automation_checks import check_automation
from journey_checks import check_signup, check_submission

root = Path(__file__).resolve().parents[1]
user = {"id": "fixture", "email": "guardian@example.test", "user_metadata": {}}
sample = {"source": "https://example.org/event", "origin": "organizer", "checked": "2026-12-20T10:00:00Z",
          "items": [{"title": "Demo video", "id": "d"*64, "evidence": "Demo video max 2 minutes"}]}
report = {"checked": sample["checked"], "findings": [
    {"title": "Video length", "state": "blocker", "message": "Entered 150s. Maximum 120s. Trim at least 30s and recheck."},
    {"title": "Team size", "state": "pass", "message": "Your entered team size fits the stated range."}]}


class AuthStub(BaseHTTPRequestHandler):
    def do_POST(self):
        if not self.path.startswith("/auth/v1/token?grant_type=pkce"):
            return self.send_error(404)
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if body.get("auth_code") != "sample" or not body.get("code_verifier"):
            return self.send_error(400)
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps({"user": user, "access_token": "fixture", "refresh_token": "fixture",
                                     "expires_in": 3600, "token_type": "bearer"}).encode())

    def do_GET(self):
        if self.path.startswith("/rest/v1/hackathons?") and self.headers.get("Authorization") == "Bearer fixture":
            self.send_response(200)
            self.send_header("Content-Type","application/json")
            self.end_headers()
            return self.wfile.write(json.dumps([{"id":"demo","name":"Campus Jam","status":"building","platform":"Devfolio"}]).encode())
        if self.path != "/auth/v1/user" or self.headers.get("Authorization") != "Bearer fixture":
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type","application/json")
        self.end_headers()
        self.wfile.write(json.dumps(user).encode())


def run():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    # Next normalizes loopback to localhost on redirect. Keep the auth cookies on that same host.
    origin = f"http://localhost:{port}"
    auth = ThreadingHTTPServer(("127.0.0.1",0),AuthStub)
    Thread(target=auth.serve_forever,daemon=True).start()
    env = dict(os.environ, NEXT_PUBLIC_SUPABASE_URL=f"http://127.0.0.1:{auth.server_port}",
               NEXT_PUBLIC_SUPABASE_ANON_KEY="fixture", NEXT_PUBLIC_API_URL="http://localhost:4000")
    server = None
    prizes = None
    try:
        prizes = subprocess.Popen([shutil.which("node"), "backend/test/prize-fixture.cjs"],
                                  cwd=root.parent, stdout=subprocess.PIPE, text=True,
                                  creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        prize_origin = prizes.stdout.readline().strip()
        assert prize_origin.startswith("http://127.0.0.1:"), prize_origin
        env["NEXT_PUBLIC_API_URL"] = prize_origin
        server = subprocess.Popen([shutil.which("node"), "node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", str(port)],
                                  env=env,cwd=root,creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        for _ in range(100):
            try:
                socket.create_connection(("127.0.0.1", port), timeout=.5).close()
                break
            except OSError:
                time.sleep(.2)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=os.getenv("CHROME_CHANNEL") or None,
                args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
            page = browser.new_page(viewport={"width": 390, "height": 844})
            page.set_default_timeout(60000)
            cors = {"Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "*",
                    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, PATCH, OPTIONS"}
            viewer, owner = "a"*64, "b"*64
            links = set()
            ticks = set()
            errors = []
            monitor = {"source": sample["source"], "following": False, "fields": 0, "history": []}
            notifications = []
            reminders = [{"id":"past","sent":True,"message":"Finished task","type":"in-app","remind_at":"2026-01-01T10:00:00Z"}]
            events = []
            connected={"github":None,"google":False,"githubEnabled":True,"googleEnabled":True}
            private_queries=[]
            tracked={"linked":False}
            review_tasks=[{"id":"export","title":"Export invoices","status":"building","priority":"high","position":0},
                          {"id":"demo-task","title":"Record demo","status":"idea","priority":"medium","position":1}]
            failures = {"track", "submitted"}
            page.on("pageerror", lambda err: errors.append(str(err)))

            def route(handler):
                req = handler.request
                path = urlparse(req.url).path
                if urlparse(req.url).hostname=="api.github.com" and path=="/repos/team/sample":
                    auth_cors={**cors, "Access-Control-Allow-Headers":"Authorization, Accept"}
                    if req.method=="OPTIONS":
                        return handler.fulfill(status=204,headers=auth_cors)
                    assert req.headers.get("authorization")=="Bearer github_pat_"+"x"*25
                    return handler.fulfill(json={"full_name":"team/sample","description":"A useful project","language":"Python","visibility":"private","private":True},headers=auth_cors)
                if req.method == "OPTIONS":
                    return handler.fulfill(status=204, headers=cors)
                if path == "/api/hackathons/demo/ideas":
                    return handler.fulfill(json=[{"ideas":[{"title":"Study buddy","tagline":"Flashcards for revision",
                        "tech_stack":["React"],"track":"Education","wow_factor":"Offline quiz",
                        "difficulty":"beginner","feasibility_hours":8}]}], headers=cors)
                if path=="/rest/v1/reminders":
                    if req.method=="POST":
                        reminders.append({**req.post_data_json,"sent":False,"id":"new"})
                    return handler.fulfill(json=reminders,headers=cors)
                if path=="/api/scrape":
                    return handler.fulfill(json={"scrape_success":True,"name":"Campus Jam","team_size":{"min":2,"max":4}},headers=cors)
                if path=="/api/profile/me":
                    return handler.fulfill(json={"name":"Fixture"},headers=cors)
                if path=="/api/connections":
                    op=req.post_data_json["operation"]
                    provider=req.post_data_json.get("provider")
                    if op=="automatic":
                        connected["automatic"]=req.post_data_json["automatic"]
                    if op in ("track","stop","activity","analysis"):
                        if op=="analysis" and req.post_data_json["enabled"]:
                            tracked["analysis"]={"ai":True,"generated":"2027-01-01T14:00:00Z","excluded":0,
                                "days":[{"date":"2026-12-30","count":1,"summary":"Prepared sample invoices.","ai":True},
                                        {"date":"2027-01-01","count":2,"summary":"Added invoice export.","ai":True}],
                                "suggestions":[{"id":"export","title":"Export invoices","sha":"b"*40,"reason":"Added the invoice export route."}],
                                "next":[{"id":"demo-task","title":"Record demo","reason":"Show a sample invoice."}]}
                        elif op=="analysis":
                            tracked.pop("analysis",None)
                        if op=="track":
                            assert req.post_data_json["name"]=="test/secret"
                            tracked.update(linked=True,name="test/secret",checked="2027-01-01T14:00:00Z",activity={"days":[0,1,0,0,0,0,2],"count":3,"latest":"2027-01-01T12:00:00Z"})
                        if op=="stop":
                            tracked.clear()
                            tracked["linked"]=False
                        return handler.fulfill(json=tracked,headers=cors)
                    if op=="start":
                        dest="https://github.com" if provider=="github" else "https://accounts.google.com"
                        return handler.fulfill(json={"url":dest+"/mock-consent","state":"mock-"+provider},headers=cors)
                    if op=="finish":
                        assert req.post_data_json["code"]=="approved" and req.post_data_json["state"]=="mock-"+provider
                        connected[provider]="test" if provider=="github" else True
                    if op=="languages":
                        return handler.fulfill(json={"languages":["Rust","Python"]},headers=cors)
                    if op=="repos":
                        if req.post_data_json.get("privateOnly"):
                            private_queries.append(True)
                            if len(private_queries)==1:
                                return handler.fulfill(json={"items":[],"more":False,"access":"missing"},headers=cors)
                        return handler.fulfill(json={"items":[{"name":"test/secret","title":"secret","branch":"main","private":True,"repository":"","stack":"Rust","solution":"Test connected repo"}],"more":False},headers=cors)
                    if op=="sync":
                        return handler.fulfill(json={"count":1},headers=cors)
                    return handler.fulfill(json=connected,headers=cors)
                if path.endswith("/calendar"):
                    return handler.fulfill(json={"active":False},headers=cors)
                if path.endswith("/automation"):
                    if req.post_data_json["operation"]=="ask":
                        if req.post_data_json["question"]=="Pitch tips?":
                            return handler.fulfill(json={"ai":True,"answer":"Practice the pitch.","steps":["Time your demo.","Check the slides."]},headers=cors)
                        return handler.fulfill(json={"ai":False,"answer":"Check outstanding tasks."},headers=cors)
                    return handler.fulfill(json={"report":{"next":"Check outstanding tasks.","route":"checklist","blockers":1,"required":2,
                        "tasks":{"done":0,"total":1},"list":{"done":0,"total":1}},
                        "alerts":{"channel":req.post_data_json.get("channel","both"),"pending":[]}},headers=cors)
                if path.endswith("/brief") and path != "/api/hackathons/demo/brief":
                    return handler.fulfill(json={"revision":None,"plan":None},headers=cors)
                if path.startswith(("/api/radar", "/api/hackathons/demo/brief", "/api/hackathons/demo/prizes", "/api/hackathons/demo/checklist", "/api/hackathons/demo/idea-check", "/api/hackathons/demo/intelligence", "/api/hackathons/demo/passport",
                                    "/api/hackathons/demo/lft", "/api/hackathons/demo/compatibility", "/api/hackathons/demo/invites", "/api/hackathons/demo/pitch", "/api/hackathons/demo/war-room")):
                    upstream = handler.fetch(url=prize_origin+path, max_retries=1 if req.method == "GET" else 0)
                    return handler.fulfill(status=upstream.status, body=upstream.body(),
                                           headers={**cors, "Content-Type":"application/json"})
                if path in ("/api/hackathons/demo/changes", "/api/hackathons/long/changes"):
                    assert req.headers["authorization"] == "Bearer fixture"
                    if req.method == "POST":
                        if req.post_data_json["action"] == "follow":
                            monitor.update(following=True, fields=5, lastChecked=sample["checked"])
                        else:
                            assert monitor["following"]
                            monitor["history"] = [{"detected": sample["checked"], "changes": [
                                {"label": "Registration deadline", "before": "2027-01-05", "after": "2027-01-09"}]}]
                            notifications.append({"id":"example", "hackathon_id":"demo", "read":False,
                                "created_at":sample["checked"],"message":"Sample · Updated Registration deadline"})
                    if req.method == "DELETE":
                        monitor["following"] = False
                    return handler.fulfill(json=monitor, headers=cors)
                if path == "/rest/v1/notifications":
                    if req.method=="PATCH":
                        for item in notifications:
                            item["read"]=True
                    if req.method == "HEAD":
                        return handler.fulfill(status=200, headers={**cors,"Content-Range":"*/"+str(len(notifications))})
                    return handler.fulfill(json=notifications, headers=cors)
                if path == "/api/guardian/report":
                    if req.method == "DELETE":
                        assert req.post_data_json["owner"] == owner
                        links.clear()
                        return handler.fulfill(status=204, headers=cors)
                    if req.post_data_json["viewer"] not in links:
                        return handler.fulfill(status=404, json={"error": "Report revoked."}, headers=cors)
                    return handler.fulfill(json=report, headers=cors)
                if path == "/api/guardian/check" or path.endswith(("/demo/guardian", "/coast/guardian", "/river/guardian")):
                    fields = req.post_data_json
                    if "hackathons" in path:
                        assert req.headers["authorization"] == "Bearer fixture"
                    if req.method == "PATCH":
                        ticks.add(fields["id"])
                        return handler.fulfill(json={"done": True}, headers=cors)
                    result = {"rules": sample, "done": list(ticks)}
                    if not fields.get("prepare"):
                        assert fields["seconds"] in (120, 150)
                        result["report"] = report if fields["seconds"] == 150 else {**report, "findings": report["findings"][1:]}
                    if fields.get("share"):
                        links.add(viewer)
                        result["share"] = {"viewer": viewer, "owner": owner, "expires": "2099-12-21T10:00:00Z"}
                    return handler.fulfill(json=result, headers=cors)
                if path == "/auth/v1/signup":
                    if req.post_data_json["email"] == "instant@example.test":
                        return handler.fulfill(json={**session, "expires_in":3600, "token_type":"bearer"},headers=cors)
                    return handler.fulfill(json=user,headers=cors)
                if path == "/auth/v1/resend":
                    return handler.fulfill(json={},headers=cors)
                if path == "/api/hackathons/coast" and req.method == "PUT":
                    assert req.headers["authorization"] == "Bearer fixture"
                    event = next(e for e in events if e["id"] == "coast")
                    if req.post_data_json["status"] in failures:
                        failures.remove(req.post_data_json["status"])
                        return handler.fulfill(status=503,json={"error":"temporary"},headers=cors)
                    event.update(req.post_data_json)
                    return handler.fulfill(json=event,headers=cors)
                if path == "/auth/v1/user":
                    return handler.fulfill(json=user, headers=cors)
                if path == "/auth/v1/token":
                    return handler.fulfill(json={**session,"expires_in":3600,"token_type":"bearer"},headers=cors)
                if path=="/rest/v1/tasks" and "hackathon_id=eq.demo" in req.url and review_tasks:
                    if req.method=="PATCH":
                        assert "id=eq.export" in req.url and "status=eq.building" in req.url and "title=eq.Export" in req.url
                        assert req.post_data_json=={"status":"submitted"}
                        review_tasks[0]["status"]="submitted"
                        return handler.fulfill(json=[{"id":"export"}],headers=cors)
                    return handler.fulfill(json=review_tasks,headers=cors)
                if path == "/rest/v1/hackathons":
                    if req.method == "POST":
                        saved = {**req.post_data_json,"id":"river"}
                        events.append(saved)
                        return handler.fulfill(json=saved,headers=cors)
                    if "user_id=eq." in req.url or "id=eq." not in req.url:
                        return handler.fulfill(json=events,headers=cors)
                    demo={"id":"demo","user_id":"fixture","name":"Sample","status":"building","url":sample["source"],"result_date":"2027-01-15"}
                    return handler.fulfill(json=next((e for e in events if "id=eq."+e["id"] in req.url),demo),headers=cors)
                if path=="/api/public/hackathons":
                    return handler.fulfill(json={"hackathons":[{"id":"1","name":"Coast Jam","platform":"devfolio","source_url":sample["source"]}],"pagination":{"page":1,"total":1,"totalPages":1,"limit":20}},headers=cors)
                if path=="/api/hackathons":
                    if req.method=="POST":
                        if "track" in failures:
                            failures.remove("track")
                            return handler.fulfill(status=503, body="Unavailable", headers=cors)
                        saved={**req.post_data_json,"id":"coast","user_id":"fixture"}
                        events.append(saved)
                        return handler.fulfill(json=saved,headers=cors)
                    return handler.fulfill(json=events,headers=cors)
                if path.endswith("/pitch/rubric"):
                    return handler.fulfill(json={"origin":"missing","rows":[]},headers=cors)
                if path.endswith("/passport"):
                    return handler.fulfill(json={"mine":None,"peers":[],"profile":False,"eligible":False},headers=cors)
                if path.endswith("/war-room"):
                    return handler.fulfill(json={"now":time.time()*1000,"items":[],"team":[],"buffer":30,"required":1,"tasks":{},"list":{},"guardian":{"reviews":[]}},headers=cors)
                if path.startswith(("/rest/v1/", "/api/")):
                    return handler.fulfill(json=[], headers=cors)
                if req.url.startswith(origin + "/"):
                    return handler.continue_()
                handler.abort()

            page.route("**/*", route)
            page.goto(origin + "/check", timeout=150000)
            page.get_by_label("Event or official rules URL").fill(sample["source"])
            page.get_by_label("Video length in seconds").fill("150")
            page.get_by_label("Create a share link", exact=False).check()
            page.get_by_role("button", name="Check submission").press("Enter")
            page.get_by_text("1 blocker · 0 to confirm").wait_for()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/guest.png",full_page=True)
            link = page.locator("input[readonly]").input_value()
            assert link == origin+"/check#report="+viewer
            page.get_by_label("Video length in seconds").fill("120")
            page.get_by_role("button", name="Check submission").click()
            page.get_by_text("0 blockers · 0 to confirm").wait_for()
            reader = browser.new_page()
            reader.route("**/*", route)
            reader.goto(link)
            reader.get_by_text("1 blocker · 0 to confirm").wait_for(timeout=10000)
            assert reader.locator("form").count() == 0
            page.reload()
            page.get_by_role("button", name="Revoke").click()
            page.get_by_role("button", name="Revoke").wait_for(state="detached")
            reader.reload()
            reader.get_by_text("Report revoked.").wait_for(timeout=10000)
            reader.close()
            print("Guest check, correction, private snapshot and revocation passed",flush=True)
            # Render the workspace client via a local Next.js transition with an isolated fixture.
            session = {"access_token": "fixture", "refresh_token": "fixture", "expires_at": int(time.time())+3600, "user": user}
            page.goto(origin+"/discover")
            page.set_default_timeout(20000)
            page.get_by_role("button",name="Track Coast Jam").click()
            page.wait_for_url("**/login?next=*")
            page.get_by_label("Email",exact=True).fill(user["email"])
            page.get_by_label("Password",exact=True).fill("sample-only")
            page.locator("form button[type=submit]").click()
            page.wait_for_url("**/discover?search=Coast+Jam")
            assert page.get_by_role("textbox",name="Search hackathons").input_value()=="Coast Jam"
            assert not events
            print("Guest tracking returns through simulated sign-in to the chosen event search",flush=True)
            if os.getenv("HACKTRACK_PAGES_ONLY") == "1":
                events.append({"id":"river", "name":"River Jam", "status":"interested", "user_id":"fixture"})
                check_pages(page, origin, notifications)
                assert not errors, errors
                browser.close()
                return
            page.goto(origin+"/connect/github?code=wrong&state=wrong")
            page.get_by_text("Authorization was canceled",exact=False).wait_for()
            page.goto(origin+"/connect/github?setup_action=install&installation_id=42&code=unbound")
            page.get_by_text("Back from GitHub. Connect GitHub here",exact=False).wait_for()
            assert not connected["github"] and "code=" not in page.url
            for provider,label in [("github","GitHub"),("google","Google Calendar")]:
                page.goto(origin+"/settings")
                destination="https://github.com" if provider=="github" else "https://accounts.google.com"
                page.route(destination+"/mock-consent", lambda h: h.fulfill(status=302,headers={"location":origin+"/connect/"+provider+"?state=mock-"+provider+"&code=approved"}))
                page.get_by_role("button",name="Connect "+label,exact=True).click()
                page.get_by_text("Connected successfully.",exact=True).wait_for()
                assert connected[provider]
            toggle=page.get_by_label("Automatically sync my hackathon dates")
            toggle.uncheck()
            page.get_by_text("Automatic sync paused.",exact=False).wait_for()
            toggle.check()
            page.get_by_text("Automatic sync enabled",exact=False).wait_for()
            print("Both simulated consent redirects, auto-sync toggle and mismatched state protection passed",flush=True)
            check_automation(page,origin,browser,errors)
            open_tool(page,"Progress")
            activity=page.get_by_role("region",name="GitHub activity")
            activity.get_by_text("Choose a repository",exact=True).click()
            activity.get_by_text("Private repositories",exact=True).click()
            activity.get_by_text("test/secret",exact=True).click()
            activity.get_by_text("Track commits in Progress",exact=True).click()
            activity.get_by_text("Refresh commits",exact=True).wait_for()
            assert "3 commits" in activity.inner_text()
            activity.get_by_text("Enable AI analysis",exact=True).click()
            activity.get_by_text("Added invoice export.",exact=True).wait_for()
            activity.get_by_text("Show a sample invoice.",exact=True).wait_for()
            events.append({"id":"demo","name":"Campus Jam","user_id":"fixture","status":"building",
                           "submission_deadline":"2027-02-10","platform":"Devfolio"})
            page.goto(origin+"/dashboard")
            tools = page.get_by_role("region", name="Project tools")
            tools.get_by_text("test/secret",exact=True).wait_for()
            assert "3 commits" in tools.inner_text()
            for width in (320,390,768,1366):
                page.set_viewport_size({"width":width,"height":900})
                assert page.locator("#workspace-content").evaluate("el=>el.scrollWidth<=el.clientWidth")
                if directory:=os.getenv("GUARDIAN_SCREENSHOTS"):
                    page.screenshot(path=directory+f"/projects-{width}.png", animations="disabled")
            tools.get_by_role("button", name="Google Calendar").click()
            tools.get_by_role("link", name="Open calendar").click()
            page.wait_for_url("**/demo?tool=calendar")
            page.get_by_role("button",name="Sync to Google Calendar").wait_for()
            page.goto(origin+"/dashboard")
            tools.get_by_role("button",name="AI progress").click()
            tools.get_by_text("Added invoice export.",exact=True).wait_for()
            tools.get_by_role("link",name="Review progress").click()
            page.wait_for_url("**/demo?tool=analysis")
            activity.get_by_text("Added invoice export.",exact=True).wait_for()
            page.wait_for_function("document.activeElement.id==='progress-analysis'")
            events.pop()
            print("Dashboard linked activity, AI summary and review route passed",flush=True)
            assert review_tasks[0]["status"]=="building"
            activity.get_by_label("Summary date in UTC").select_option("2026-12-30")
            activity.get_by_text("Prepared sample invoices.",exact=True).wait_for()
            assert activity.get_by_role("link",name="Review bbbbbbb").get_attribute("href").endswith("/commit/"+"b"*40)
            assert activity.evaluate("el=>el.scrollWidth<=el.clientWidth")
            activity.get_by_text("Mark done",exact=True).click()
            activity.get_by_text("Ready to review (0)",exact=True).wait_for()
            assert review_tasks[0]["status"]=="submitted" and review_tasks[1]["status"]=="idea"
            activity.get_by_text("Turn off and clear report",exact=True).click()
            activity.get_by_text("Enable AI analysis",exact=True).wait_for()
            assert "analysis" not in tracked
            review_tasks.clear()
            print("Opt-in, daily summary selection, evidence, confirmed board update and report removal passed",flush=True)
            activity.get_by_text("Stop tracking",exact=True).click()
            activity.get_by_text("Refresh commits",exact=True).wait_for(state="hidden")
            print("Private commit activity, chart and stop tracking passed",flush=True)
            check_scroll(page, origin, events)
            page.close()
            page = check_signup(browser, origin, route, user, errors)
            check_guide(page,origin,events,errors)
            check_pages(page,origin,notifications)
            assert not errors,errors
            check_submission(page, origin, events, sample, errors)
            page.set_viewport_size({"width": 1366, "height": 900})
            page.goto(origin+"/hackathon/demo")
            project = page.get_by_role("region", name="Smart Project Workspace")
            project.get_by_role("button",name="Set up project").wait_for()
            page.get_by_role("button", name="Use this idea").first.click()
            dialog = page.get_by_role("dialog")
            assert dialog.get_by_label("Project title").input_value()=="Study buddy"
            dialog.get_by_label("Problem to solve").fill("Students lose track of practice cards.")
            dialog.get_by_text("Public links for Submission Guardian").click()
            dialog.get_by_label("Repository",exact=True).fill("https://github.com/example/study")
            dialog.get_by_role("button", name="Save project").click()
            project.get_by_text("Add selected to workspace").wait_for()
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                project.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/brief.png")
            page.reload()
            project.get_by_role("heading",name="Study buddy").wait_for()
            project.get_by_role("button",name="Idea check").click()
            page.get_by_role("tab",name="Idea check",selected=True).wait_for()
            page.get_by_label("Your core idea").wait_for()
            assert "Flashcards for revision" in page.get_by_label("Your core idea").input_value()
            assert page.get_by_label("Extra features").input_value()=="Offline quiz"
            open_tool(page, "Prizes")
            page.get_by_role("tab",name="Prizes",selected=True).wait_for()
            assert page.get_by_role("textbox",name="Tech stack").input_value()=="React"
            open_tool(page, "Checklist")
            assert page.get_by_label("Repository",exact=True).input_value()=="https://github.com/example/study"
            open_tool(page, "Pitch practice")
            assert "Flashcards for revision" in page.get_by_label("Pitch draft").input_value()
            assert "Offline quiz" in page.get_by_label("Pitch draft").input_value()
            open_tool(page, "Passport")
            page.get_by_role("button",name="Start case study from project").click()
            assert page.get_by_label("What we built").input_value()=="Flashcards for revision"
            assert page.get_by_label("Public evidence URL").input_value()=="https://github.com/example/study"
            assert page.get_by_label("My contribution",exact=True).input_value()==""
            open_tool(page, "Overview")
            page.once("dialog",lambda dialog: dialog.accept())
            project.get_by_text("Remove project").click()
            project.get_by_text("Set up project").wait_for()
            print("Smart project from AI, saved inputs, Guardian, pitch and private Passport prefill passed",flush=True)
            page.goto(origin+"/hackathon/demo")
            page.get_by_role("button", name="Follow changes").press("Enter")
            page.get_by_role("button", name="Check now").click()
            page.get_by_text("2027-01-09",exact=True).wait_for()
            assert page.get_by_text("2027-01-05",exact=True).is_visible()
            assert page.get_by_role("link",name="Official source").get_attribute("href")==sample["source"]
            page.set_viewport_size({"width":390,"height":844})
            page.locator("#event-changes").scroll_into_view_if_needed()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/changes.png")
            page.set_viewport_size({"width":1366,"height":900})
            page.get_by_role("link",name="Notifications").click()
            page.get_by_role("link",name="Review changes").click()
            page.get_by_role("button", name="Unfollow").click()
            page.get_by_role("button", name="Follow changes").wait_for()
            assert not monitor["following"]
            print("Follow, event diff, notifications, deep link and opt-out passed",flush=True)
            open_tool(page, "Prizes")
            page.get_by_label("Project idea", exact=True).fill("Quiet campus map")
            page.get_by_label("Tech stack", exact=True).fill("React, Gemini API")
            page.get_by_label("Implementation evidence", exact=True).fill("We integrated the Gemini API for summaries.")
            page.get_by_role("button", name="Find prize matches").click()
            page.get_by_text("Potential", exact=True).wait_for()
            page.get_by_role("button", name="1 of 2 conditions met").click()
            add = page.get_by_role("button", name="Add 1 task to checklist")
            add.click()
            page.get_by_text("1 task added", exact=False).wait_for()
            add.click()
            page.get_by_text("already on your checklist", exact=False).wait_for()
            page.set_viewport_size({"width":390,"height":844})
            add.scroll_into_view_if_needed()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/prize.png")
            select = page.get_by_role("combobox", name="Review Submit a separate sponsor form.", exact=True)
            select.select_option("blocked")
            page.get_by_text("Incompatible", exact=True).wait_for()
            select.select_option("met")
            page.get_by_text("Confirmed", exact=True).wait_for()
            page.set_viewport_size({"width":1366,"height":900})
            open_tool(page, "Checklist")
            page.get_by_text("[Best use of Gemini] Complete submission step", exact=False).wait_for()
            open_tool(page, "Prizes")
            page.get_by_text("Confirmed", exact=True).wait_for()
            page.get_by_label("Use pasted prize rules", exact=False).check()
            pasted = page.get_by_label("Prize rules", exact=True)
            pasted.fill("No prize data")
            page.get_by_role("button", name="Refresh matches").click()
            page.get_by_text("No prize headings found.", exact=False).wait_for()
            pasted.fill("## Best campus tool\nMust not use Gemini.\n## Maps award\nMust use Maps.")
            page.get_by_role("button", name="Refresh matches").click()
            page.get_by_text("Incompatible", exact=True).wait_for()
            page.get_by_text("Potential", exact=True).wait_for()
            open_tool(page, "Checklist")
            print("Prize matching, mobile layout, team review and checklist imports passed",flush=True)
            page.get_by_role("checkbox", name="Demo video",exact=False).check()
            page.get_by_label("Video length in seconds").fill("150")
            page.get_by_role("button", name="Check submission").click()
            page.get_by_text("1 blocker · 0 to confirm").wait_for()
            assert page.get_by_role("checkbox", name="Demo video",exact=False).is_checked()
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/team.png")
            assert ticks and not errors, errors
            print("Team checklist, check and tick persistence passed",flush=True)
            page.set_default_timeout(12000)
            open_tool(page, "Notes")
            notes = page.get_by_role("textbox", name="Workspace notes")
            notes.fill("Keep our original plan")
            open_tool(page, "Idea check")
            idea = page.get_by_label("Your core idea", exact=False)
            page.get_by_role("combobox",name="Start with an AI project idea").select_option(label="Study buddy")
            assert "Flashcards for revision" in idea.input_value()
            assert page.get_by_label("Extra features", exact=False).input_value()=="Offline quiz"
            idea.fill("An expense tracker for students that saves 20 minutes per week")
            page.get_by_label("People building").fill("1")
            page.get_by_label("Hours per person").fill("8")
            page.get_by_label("Extra features", exact=False).fill("Charts\nAI chatbot")
            rubric = page.get_by_label("Judging criteria", exact=False)
            rubric.fill("Impact 60%\nInnovation 40%")
            page.get_by_role("button", name="Check my idea").click()
            page.get_by_text("Trim the scope", exact=True).wait_for()
            page.get_by_text("1 of 2 criteria", exact=False).wait_for()
            assert page.get_by_role("link",name="actualbudget/actual").get_attribute("href")=="https://github.com/actualbudget/actual"
            assert page.get_by_text("Defer",exact=True).count()==1
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/idea.png")
            page.get_by_role("button", name="Add plan to Notes draft").click()
            open_tool(page, "Notes")
            assert notes.input_value().startswith("Keep our original plan\n\nIdea Reality Check")
            assert "actualbudget/actual" in notes.input_value()
            open_tool(page, "Idea check")
            page.get_by_text("Trim the scope", exact=True).wait_for()
            page.set_viewport_size({"width":390,"height":844})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.get_by_label("Hours per person").fill("24")
            page.get_by_role("button",name="Check again").click()
            page.get_by_text("Fits the estimate",exact=True).wait_for()
            page.get_by_label("Public search keywords",exact=False).fill("private:invalid")
            page.get_by_role("button",name="Check again").click()
            page.get_by_text("2–5 plain words", exact=False).wait_for()
            page.get_by_label("Public search keywords",exact=False).fill("")
            idea.fill("Lunar regolith origami fold estimator")
            rubric.fill("")
            page.get_by_label("Extra features", exact=False).fill("")
            page.get_by_label("Hours per person").fill("2")
            page.get_by_role("button",name="Check again").click()
            page.get_by_text("Prototype first",exact=True).wait_for()
            page.get_by_text("No reliable matches found.",exact=True).wait_for()
            page.get_by_text("No judging rubric found",exact=False).wait_for()
            assert page.get_by_role("link",name="actualbudget/actual").count()==0
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/idea-mobile.png")
            assert not errors, errors
            print("Idea check, references, revisions, notes draft, no-match and mobile passed",flush=True)
            page.set_viewport_size({"width":1366,"height":900})
            open_tool(page, "Intelligence")
            page.get_by_role("button",name="Research past editions").press("Enter")
            page.get_by_text("City Compass",exact=True).wait_for()
            assert page.get_by_text("2 of 2",exact=True).count()==1
            assert page.get_by_role("link",name="Project source").first.get_attribute("href")=="https://example.org/compass"
            assert page.get_by_text("Sample 2025",exact=True).count()==1
            assert page.get_by_text("Practical impact",exact=True).is_visible()
            page.get_by_role("heading",name="Hackathon Intelligence").evaluate("e=>e.scrollIntoView({block:'start'})")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/intelligence.png")
            page.get_by_role("button",name="Add reference to notes").first.click()
            open_tool(page, "Notes")
            assert "https://example.org/compass" in notes.input_value() and "Keep our original plan" in notes.input_value()
            open_tool(page, "Intelligence")
            page.set_viewport_size({"width":390,"height":844})
            page.get_by_text("City Compass", exact=True).wait_for()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.get_by_text("Include public project links",exact=True).click()
            page.get_by_label("Add up to three Devfolio",exact=False).fill("https://example.org/unrelated")
            page.get_by_role("button",name="Refresh research").click()
            page.get_by_text("Use up to three public Devfolio",exact=False).wait_for()
            assert not errors, errors
            print("Intelligence research, source links, sample counts, notes draft and mobile validation passed",flush=True)
            open_tool(page, "Passport")
            page.get_by_role("button",name="Create case study").click()
            page.get_by_label("Project name", exact=True).fill("Quiet campus")
            page.get_by_label("Public name or alias").fill("Riley")
            page.get_by_label("The problem",exact=True).fill("Students cannot find a quiet space between lectures.")
            page.get_by_label("What we built").fill("A live map of quiet rooms across campus.")
            page.get_by_label("My contribution",exact=True).fill("I built the map and added keyboard controls.")
            page.get_by_label("Public evidence URL").fill("https://github.com/team/city/pull/24")
            page.get_by_role("button",name="Save private draft").click()
            page.get_by_role("button",name="Check GitHub evidence").click()
            page.get_by_text("Independently verified",exact=False).wait_for()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.get_by_role("checkbox",name="Also list on my public profile").check()
            page.get_by_role("button",name="Publish entry").click()
            share=page.get_by_label("Passport share link").input_value()
            assert share.startswith(origin+"/passport/")
            guest=browser.new_page(viewport={"width":390,"height":844})
            guest.goto(share, timeout=90000)
            guest.get_by_text("Self-reported contribution",exact=True).wait_for()
            assert guest.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert "Keep our original plan" not in guest.locator("body").inner_text()
            api=prize_origin+"/api/hackathons/demo/passport"
            member={"Authorization":"Bearer member"}
            assert page.request.post(api,headers=member,data={"op":"endorse","target":share.split("/")[-1]}).ok
            guest.reload()
            guest.get_by_text("Teammate-endorsed",exact=False).wait_for()
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                guest.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/passport-mobile.png",full_page=True)
            page.set_viewport_size({"width":1366,"height":900})
            page.get_by_role("button",name="Refresh",exact=True).click()
            page.get_by_text("Teammate-endorsed",exact=False).wait_for()
            page.get_by_role("heading",name="Hackathon Passport").evaluate("e=>e.scrollIntoView({block:'start'})")
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/passport.png")
            page.get_by_role("button",name="Hide entry").click()
            page.get_by_role("button",name="Confirm hide").click()
            page.get_by_text("Private preview",exact=True).wait_for()
            guest.reload()
            guest.get_by_text("Passport entry unavailable",exact=True).wait_for()
            guest.close()
            assert not errors, errors
            print("Passport draft, verification, public view, endorsement, mobile and retired links passed",flush=True)
            open_tool(page, "Find teammates")
            page.get_by_role("button",name="Set up matching").click()
            gap=page.get_by_role("combobox",name="Missing skills")
            gap.fill("React")
            gap.press("Enter")
            page.get_by_label("UTC offset").select_option("330")
            page.get_by_label("Work style").select_option("pair")
            page.get_by_label("Project goal").select_option("ship")
            page.get_by_role("button",name="Turn on matching").click()
            page.get_by_text("Covers React",exact=True).wait_for()
            page.get_by_text("You can help with Figma.",exact=True).wait_for()
            page.get_by_role("region",name="Teammate compatibility").evaluate("e=>e.scrollIntoView({block:'start'})")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/compatibility.png")
            open_tool(page, "Overview")
            open_tool(page, "Find teammates")
            page.get_by_text("Covers React",exact=True).wait_for()
            page.set_viewport_size({"width":390,"height":844})
            page.get_by_role("button",name="Edit preferences").click()
            page.get_by_role("combobox",name="From",exact=True).select_option("1200")
            page.get_by_role("button",name="Save preferences").click()
            page.get_by_text("14h together per week",exact=False).wait_for()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.get_by_text("Covers React",exact=True).evaluate("e=>e.scrollIntoView({block:'center'})")
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/compatibility-mobile.png")
            page.get_by_role("button",name="Invite to team").click()
            page.get_by_label("Team role").select_option("Developer")
            page.get_by_role("button",name="Send invite").click()
            page.get_by_text("Invite pending",exact=True).wait_for()
            page.get_by_role("button",name="Turn off matching and clear preferences").click()
            page.get_by_role("button",name="Set up matching").wait_for()
            assert page.get_by_text("Covers React",exact=True).count()==0
            assert page.get_by_text("Building an accessible map.",exact=True).is_visible()
            assert not errors,errors
            page.set_viewport_size({"width":1366,"height":900})
            print("Matching opt-in, reasons, reload, mobile editing, simulated invitation and opt-out passed",flush=True)
            page.clock.install()
            open_tool(page, "War Room")
            room = page.get_by_role("region",name="Hackathon War Room")
            room.get_by_role("heading",name="Restore the live deployment",exact=True).wait_for(timeout=12000)
            room.get_by_role("button",name="Set deadline").click()
            cutoff = time.strftime("%Y-%m-%dT%H:%M",time.localtime(time.time()+10800))
            room.get_by_label("Submission cutoff").fill(cutoff)
            room.get_by_label("Upload buffer in minutes").fill("30")
            room.get_by_role("button",name="Save for team").click()
            room.get_by_role("button",name="Edit deadline").wait_for()
            assert room.get_by_role("timer").inner_text().startswith("02:59:")
            room.get_by_role("button",name="Plan Package source code").click()
            assert room.get_by_label("Optional",exact=False).count()==0
            room.get_by_label("Blocker (clear when resolved)").fill("Waiting on build")
            room.get_by_role("button",name="Save for team").click()
            room.get_by_text("Waiting on build",exact=True).wait_for()
            room.get_by_role("button",name="Plan Polish icons").click()
            room.get_by_label("Minutes remaining").fill("20")
            room.get_by_label("Plan owner").select_option(label="Sam · DevOps")
            room.get_by_label("Optional",exact=False).check()
            room.get_by_role("button",name="Save for team").click()
            room.get_by_text("Optional",exact=True).wait_for()
            room.get_by_role("button",name="Emergency mode",exact=True).click()
            room.get_by_text("Deferred scope (1)",exact=True).wait_for()
            assert room.get_by_role("heading",name="Package source code",exact=True).is_visible()
            assert room.get_by_role("heading",name="Demo video",exact=True).is_visible()
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                room.evaluate("e=>e.scrollIntoView({block:'start'})")
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/war.png")
            page.reload()
            open_tool(page, "War Room")
            room.get_by_text("Deferred scope (1)",exact=True).wait_for()
            room.get_by_text("Waiting on build",exact=True).wait_for()
            page.set_viewport_size({"width":390,"height":844})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            room.get_by_role("button",name="Plan Package source code").click()
            room.get_by_label("Blocker (clear when resolved)").fill("")
            room.get_by_role("button",name="Save for team").click()
            room.get_by_text("1 blocker to resolve",exact=True).wait_for()
            room.get_by_role("button",name="Exit emergency mode").click()
            room.get_by_role("button",name="Emergency mode",exact=True).wait_for()
            # A second teammate changes the plan. The first screen must update without a reload.
            shared = prize_origin+"/api/hackathons/demo/war-room"
            headers = {"Authorization":"Bearer member"}
            version = page.request.get(shared,headers=headers).json()["revision"]
            assert page.request.post(shared,headers=headers,data={"action":"mode","emergency":True,"revision":version}).status==204

            page.clock.fast_forward(31000)
            room.get_by_role("button",name="Exit emergency mode").wait_for(timeout=7000)
            # Verify the warning remains readable on the actual panel background.
            contrast = room.get_by_role("heading",name="1 blocker to resolve").evaluate("""heading => {
                const luminance = color => {
                    const [r,g,b] = color.match(/[0-9.]+/g).slice(0,3).map(v => v / 255)
                      .map(c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4);
                    return .2126*r + .7152*g + .0722*b;
                };
                let panel = heading;
                while (getComputedStyle(panel).backgroundColor === "rgba(0, 0, 0, 0)") panel = panel.parentElement;
                const text = luminance(getComputedStyle(heading).color);
                const background = luminance(getComputedStyle(panel).backgroundColor);
                return (Math.max(text,background)+.05)/(Math.min(text,background)+.05);
            }""")
            assert contrast >= 4.5, contrast
            room.get_by_role("button",name="Open checklist").click()
            page.get_by_role("tab",name="Checklist",selected=True).wait_for()
            assert not errors, errors
            print("War Room three-hour recovery, protected tasks, scope cuts, reload and mobile handoff passed",flush=True)
            page.set_viewport_size({"width":1366,"height":900})
            open_tool(page, "Pitch practice")
            practice = page.get_by_role("region",name="Pitch practice")
            practice.get_by_label("Project name").fill("RainRoute")
            practice.get_by_role("button",name="Use general practice criteria").click()
            practice.get_by_label("Pitch rubric").fill("Impact 60%\nTechnical execution 40%")
            practice.get_by_label("Pitch length").select_option("30")
            practice.get_by_label("Use AI judge").check()
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                practice.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/pitch.png")
            practice.get_by_role("button", name="Prepare pitch").click()
            draft="RainRoute helps students find covered paths in the rain. It uses a cached graph."
            practice.get_by_role("textbox",name="Your pitch",exact=True).fill(draft)
            practice.get_by_role("button",name="Record voice").click()
            practice.get_by_role("button",name="Stop & transcribe").wait_for(timeout=8000)
            page.wait_for_timeout(1200)
            practice.get_by_role("button",name="Stop & transcribe").click()
            practice.get_by_text("Voice quota reached",exact=False).wait_for(timeout=8000)
            assert practice.get_by_role("textbox",name="Your pitch",exact=True).input_value()==draft
            practice.get_by_role("button",name="Ask me questions").click()
            practice.get_by_text("AI unavailable",exact=False).wait_for(timeout=8000)
            practice.get_by_role("button",name="Record voice").click()
            practice.get_by_role("button",name="Stop & transcribe").wait_for(timeout=8000)
            page.wait_for_timeout(1100)
            practice.get_by_role("button",name="Stop & transcribe").click()
            practice.get_by_role("button",name="Record voice").wait_for(timeout=8000)
            answer = practice.get_by_role("textbox",name="Your answer",exact=True)
            assert "tap a building" in answer.input_value()
            answer.fill("We show the path on a map after choosing a building.")
            practice.get_by_role("button",name="Next question").click()
            practice.get_by_label("Your answer",exact=True).fill("Maybe")
            practice.get_by_role("button",name="Next question").click()
            practice.get_by_role("button",name="Get feedback").click()
            practice.get_by_text("Skipped.",exact=False).first.wait_for()
            assert practice.get_by_text("Needs work",exact=True).count()>=2
            assert "RainRoute" in practice.get_by_label("Revised pitch",exact=True).input_value()
            page.set_viewport_size({"width":390,"height":844})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                practice.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/pitch-mobile.png")
            practice.get_by_role("button",name="Rehearse again").click()
            # Advance past the pitch time limit.
            practice.get_by_role("button",name="Start timer").click()
            page.clock.fast_forward(31000)
            practice.get_by_text("Time’s up.",exact=False).wait_for(timeout=5000)
            assert practice.get_by_role("button",name="Record voice").is_disabled()
            practice.get_by_role("button",name="Restart timer").click()
            practice.get_by_role("button",name="Record voice").click()
            practice.get_by_role("button",name="Stop & transcribe").wait_for(timeout=8000)
            open_tool(page, "Overview")
            open_tool(page, "Pitch practice")
            practice.get_by_role("button",name="Record voice").wait_for(timeout=5000)
            assert not errors,errors
            print("Pitch, simulated voice quota, AI fallback, mobile feedback, timer and tab exit passed",flush=True)
            page.set_viewport_size({"width":1366,"height":900})
            page.get_by_role("link", name="Opportunity Radar").click()
            # First navigation can compile the Radar route on demand in the development server.
            page.get_by_label("What are you looking for?").wait_for(timeout=60000)
            page.get_by_label("What are you looking for?").fill("Free online student hackathons for teams of 3 with travel support")
            page.get_by_role("button", name="Apply request").click()
            page.get_by_text("Review the filters below.", exact=False).wait_for()
            assert page.get_by_label("Team size",exact=True).input_value()=="3"
            assert page.get_by_role("combobox",name="Travel support",exact=True).input_value()=="yes"
            page.get_by_role("button", name="Preview matches").click()
            page.get_by_role("heading", name="CloudCamp").wait_for()
            page.get_by_role("button", name="Needs verification (1)").click()
            page.get_by_role("heading", name="MysteryCamp").wait_for()
            page.get_by_text("Travel support unknown",exact=False).wait_for()
            assert not page.get_by_text("SkipCamp").count()
            page.get_by_role("button", name="Save and enable alerts").click()
            page.get_by_text("Alerts on",exact=True).wait_for()
            page.reload()
            page.get_by_role("heading",name="CloudCamp").wait_for()
            assert page.get_by_label("Team size",exact=True).input_value()=="3"
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/radar.png")
            page.set_viewport_size({"width":390,"height":844})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            if not page.get_by_label("Exclude keywords").is_visible():
                page.locator("summary").filter(has_text="Dates and keywords").click()
            page.get_by_label("Exclude keywords").fill("CloudCamp")
            page.get_by_role("button", name="Preview matches").click()
            page.get_by_role("button", name="Matches (0)").wait_for()
            page.get_by_role("button", name="Update saved radar").click()
            page.get_by_text("Radar saved.", exact=False).wait_for()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            if os.getenv("GUARDIAN_SCREENSHOTS"):
                page.screenshot(path=os.environ["GUARDIAN_SCREENSHOTS"]+"/radar-mobile.png")
            page.get_by_role("button",name="Stop alerts").click()
            page.get_by_role("button",name="Remove saved radar").click()
            page.get_by_text("Radar stopped.",exact=False).wait_for()
            page.reload()
            page.get_by_label("Team size",exact=True).wait_for()
            assert page.get_by_label("Team size",exact=True).input_value()==""
            notifications.append({"id":"match","hackathon_id":None,"read":False,
                "created_at":sample["checked"],"message":"Radar match · CloudCamp","radar_url":"https://example.org/CloudCamp"})
            page.goto(origin+"/notifications")
            assert page.get_by_role("link",name="Event website").get_attribute("href")=="https://example.org/CloudCamp"
            page.get_by_role("link",name="View radar").click()
            page.get_by_role("heading",name="Personal Opportunity Radar").wait_for()
            assert not errors, errors
            print("Radar parsing, preview, uncertainty, save, reload, update, mobile and opt-out passed",flush=True)
            page.goto(origin+"/hackathon/demo")
            project.get_by_text("Set up project").click()
            dialog.get_by_label("Project title").fill("Campus paths")
            dialog.get_by_label("What will you build?").fill("A mobile map to find accessible routes.")
            dialog.get_by_role("button",name="Save project").click()
            project.get_by_text("Add selected to workspace").wait_for()
            assert "OpenStreetMap" in project.inner_text()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            project.get_by_role("checkbox").first.uncheck()
            project.get_by_text("Add selected to workspace").click()
            project.get_by_text("Added 2 tasks",exact=False).wait_for()
            project.get_by_role("button",name="Prizes").click()
            page.get_by_text("Use saved project and reset evidence").click()
            assert "Campus paths" in page.get_by_role("textbox",name="Project idea").input_value()
            assert not errors,errors
            print("Manual mobile project, suggested stack, selected import and prior report protection passed",flush=True)
            check_all_tabs(page, origin)
            assert not errors, errors
            browser.close()
    finally:
        if prizes is not None:
            prizes.terminate()
            prizes.wait()
        auth.shutdown()
        auth.server_close()
        if server is not None:
            if os.name == "nt" and server.poll() is None:
                subprocess.run(["taskkill","/pid",str(server.pid),"/t","/f"],creationflags=subprocess.CREATE_NO_WINDOW)
            else:
                server.terminate()
            server.wait()


if __name__ == "__main__":
    run()
