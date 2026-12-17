from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from html import unescape
import hmac
import os
from pydantic import BaseModel, Field
import asyncio
import re
import sys
from urllib.parse import urlparse, urljoin
from typing import List
from datetime import datetime

if sys.platform == "win32":
    # Playwright launches a driver subprocess; Proactor loop supports subprocess APIs on Windows.
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

app = FastAPI(title="HackTrack Scraper", version="3.0.0")

# Global Playwright runtime objects reused across requests.
playwright = None
browser = None

load_dotenv()
slots = asyncio.Semaphore(3)
PLATFORMS = {"devfolio.co": "Devfolio", "devpost.com": "DevPost",
             "unstop.com": "Unstop", "dorahacks.io": "DoraHacks"}


@app.middleware("http")
async def authorize(request: Request, call_next):
    if request.url.path == "/":
        return await call_next(request)
    secret = os.getenv("SCRAPER_SECRET")
    credential = request.headers.get("x-scraper-secret") or request.headers.get("authorization", "").removeprefix("Bearer ")
    if not secret or not hmac.compare_digest(credential.encode(), secret.encode()):
        return JSONResponse({"detail": "Unauthorized"}, status_code=401)
    if slots.locked():
        return JSONResponse({"detail": "Scraper busy"}, status_code=429)
    async with slots:
        return await call_next(request)


class ScrapeRequest(BaseModel):
    url: str = Field(max_length=2048)


class ScrapeResponse(BaseModel):
    name: str = ""
    platform: str = ""
    banner_url: str = ""
    description: str = ""
    registration_deadline: str = ""
    submission_deadline: str = ""
    result_date: str = ""
    start_date: str = ""
    end_date: str = ""
    prize_pool: str = ""
    team_size: dict = Field(default_factory=dict)
    problem_statements: List[dict] = Field(default_factory=list)
    resource_links: List[dict] = Field(default_factory=list)
    scrape_success: bool = False
    url: str = ""


def detect_platform(url: str) -> str:
    try:
        parsed = urlparse(url)
        host = parsed.hostname or ""
        if parsed.scheme == "https" and parsed.port in (None, 443) and not parsed.username and not parsed.password:
            for domain, platform in PLATFORMS.items():
                if host == domain or host.endswith("." + domain):
                    return platform
    except ValueError:
        pass
    return "Other"


async def restrict_network(context):
    async def forward(route):
        target = route.request.url
        if route.request.method not in ("GET", "HEAD", "POST") or route.request.resource_type in ("media", "image", "font"):
            return await route.abort()
        try:
            for _ in range(4):
                if detect_platform(target) == "Other":
                    break
                response = await route.fetch(url=target, max_redirects=0, timeout=15000)
                try:
                    if not 300 <= response.status < 400:
                        return await route.fulfill(response=response)
                    if route.request.method != "GET" or not response.headers.get("location"):
                        break
                    target = urljoin(target, response.headers["location"])
                finally:
                    await response.dispose()
        except Exception:
            pass
        await route.abort()
    await context.route("**/*", forward)
    await context.route_web_socket("**/*", lambda socket: socket.close())


# ============================================================
# DATE PARSING — robust multi-format
# ============================================================
MONTH_MAP = {
    "jan": 1, "january": 1, "feb": 2, "february": 2, "mar": 3, "march": 3,
    "apr": 4, "april": 4, "may": 5, "jun": 6, "june": 6,
    "jul": 7, "july": 7, "aug": 8, "august": 8, "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10, "nov": 11, "november": 11, "dec": 12, "december": 12,
}

DATE_FORMATS = [
    "%Y-%m-%d", "%Y/%m/%d",
    "%d %B %Y", "%d %b %Y", "%d %B, %Y", "%d %b, %Y",
    "%B %d, %Y", "%b %d, %Y", "%B %d %Y", "%b %d %Y",
    "%m/%d/%Y", "%d/%m/%Y",
    "%B %d", "%b %d",
]


def parse_any_date(text: str, fallback_year: int = None) -> str:
    """Parse many date formats to YYYY-MM-DD. Handles partial dates."""
    if not text:
        return ""
    text = text.strip()
    text = re.sub(r"(\d+)(st|nd|rd|th)", r"\1", text)
    text = re.sub(r"\s+", " ", text)

    if not fallback_year:
        fallback_year = datetime.now().year

    for fmt in DATE_FORMATS:
        try:
            dt = datetime.strptime(text, fmt)
            if dt.year == 1900:  # no year in format
                dt = dt.replace(year=fallback_year)
                if dt.date() < datetime.now().date():
                    dt = dt.replace(year=fallback_year + 1)
            return dt.strftime("%Y-%m-%d")
        except ValueError:
            continue
    return ""


def find_dates_near(text: str, keywords: List[str], window: int = 90) -> str:
    """Find dates within `window` chars after any keyword."""
    lower = text.lower()
    all_date_patterns = [
        r"(\d{4}[-/]\d{1,2}[-/]\d{1,2})",
        r"(\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[,]?\s+\d{4})",
        r"((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?[,]?\s*\d{0,4})",
        r"(\d{1,2}/\d{1,2}/\d{4})",
    ]
    for kw in keywords:
        idx = lower.find(kw.lower())
        if idx == -1:
            continue
        start = idx + len(kw)
        chunk = text[start:start + window]
        # A different labeled milestone starts a new field.
        chunk = re.split(r"\b(?:submission|registration|application|event starts|event ends|results?)\b", chunk, maxsplit=1, flags=re.I)[0]
        for pat in all_date_patterns:
            match = re.search(pat, chunk, re.IGNORECASE)
            if match:
                parsed = parse_any_date(match.group(1))
                if parsed:
                    return parsed
    return ""


# ============================================================
# EXTRACT from full page innerText (the reliable approach)
# ============================================================

def extract_all_from_text(body_text: str, platform: str) -> dict:
    """Extract hackathon details from page innerText using text patterns."""
    result = {
        "registration_deadline": "",
        "submission_deadline": "",
        "result_date": "",
        "start_date": "",
        "end_date": "",
        "prize_pool": "",
        "team_size": {},
        "problem_statements": [],
    }

    # ---- DATES ----
    # Registration deadline
    result["registration_deadline"] = find_dates_near(body_text, [
        "registration close", "registrations close", "register by",
        "last date to register", "registration deadline", "applications close",
        "apply by", "registration ends", "sign up deadline",
    ])

    # Submission deadline
    result["submission_deadline"] = find_dates_near(body_text, [
        "submission deadline", "submission closes", "submissions close",
        "submit by", "last date to submit", "submission end",
        "final submission", "project submission",
    ])

    # Start date — Devfolio uses "Runs from Mar 25 - 26, 2026"
    runs_from = re.search(
        r"(?:runs?\s+from|starts?\s+(?:on|from)?|begins?\s+(?:on)?|commences?\s+(?:on)?)\s*[:\-]?\s*"
        r"((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2})"
        r"(?:\s*[-–]\s*(\d{1,2}))?"
        r"(?:[,\s]+(\d{4}))?",
        body_text, re.IGNORECASE
    )
    if runs_from:
        start_text = runs_from.group(1)
        year = runs_from.group(3) or str(datetime.now().year)
        result["start_date"] = parse_any_date(f"{start_text} {year}")
        if runs_from.group(2) and runs_from.group(1):
            month = runs_from.group(1).split()[0]
            result["end_date"] = parse_any_date(f"{month} {runs_from.group(2)} {year}")

    if not result["start_date"]:
        result["start_date"] = find_dates_near(body_text, [
            "start date", "starts on", "begins on", "hackathon starts",
            "event starts", "event date", "dates:",
        ])

    if not result["end_date"]:
        result["end_date"] = find_dates_near(body_text, [
            "end date", "ends on", "hackathon ends", "event ends",
        ])

    # Result date
    result["result_date"] = find_dates_near(body_text, [
        "result", "winners announced", "announcement", "winner announcement",
        "results declared", "shortlist",
    ])

    # ---- PRIZE POOL ----
    prize_patterns = [
        r"(₹\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:Lakhs?|Lacs?|Crores?|Cr|K|k|L))?)",
        r"(\$\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:K|k|M|million|thousand))?)",
        r"(€\s*\d[\d,]*(?:\.\d+)?)",
        r"(£\s*\d[\d,]*(?:\.\d+)?)",
        r"(INR\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:Lakhs?|Lacs?|Crores?|Cr|K|k|L))?)",
        r"(\bRs\.?\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:Lakhs?|Lacs?|Crores?|Cr|K|k|L))?)",
    ]

    # Find prize amounts near keywords like "prize", "reward", "worth", "win"
    prize_lower = body_text.lower()
    for kw in ["prize", "reward", "worth", "winning", "bounty", "in cash", "in prizes"]:
        idx = prize_lower.find(kw)
        if idx == -1:
            continue
        # Search ±200 chars around keyword
        start = max(0, idx - 200)
        chunk = body_text[start:idx + 200]
        for pat in prize_patterns:
            match = re.search(pat, chunk, re.IGNORECASE)
            if match:
                result["prize_pool"] = match.group(1).strip()
                break
        if result["prize_pool"]:
            break

    # ---- TEAM SIZE ----
    team_patterns = [
        r"team\s*size[:\s]*(\d+)\s*[-–to]+\s*(\d+)",
        r"(\d+)\s*[-–to]+\s*(\d+)\s*(?:members?|people|participants?|per team)",
        r"teams?\s+of\s+(?:up\s+to\s+)?(\d+)",
        r"max(?:imum)?\s+team\s+size\s*[:\s]*(\d+)",
    ]
    for pat in team_patterns:
        match = re.search(pat, body_text, re.IGNORECASE)
        if match:
            groups = [g for g in match.groups() if g]
            if len(groups) == 2:
                result["team_size"] = {"min": int(groups[0]), "max": int(groups[1])}
            elif len(groups) == 1:
                result["team_size"] = {"min": 1, "max": int(groups[0])}
            break

    # ---- PROBLEM STATEMENTS / TRACKS / DOMAINS ----
    ps = []
    seen_ps = set()

    # Pattern 1: "Domains: AI, ML, Web App" (Devfolio style)
    domain_match = re.search(
        r"(?:domains?|themes?|tracks?|categories|verticals|areas?)[:\s]+([^\n💡🏆🎁🎟️📍📅⏳📞🌮]+)",
        body_text, re.IGNORECASE
    )
    if domain_match:
        items = re.split(r"[,•|/]", domain_match.group(1))
        for item in items:
            item = item.strip().rstrip(".")
            if 3 < len(item) < 150 and item.lower() not in seen_ps:
                seen_ps.add(item.lower())
                ps.append({"track": "", "title": item})

    # Pattern 2: Numbered problem statements: "PS1: ...", "Problem Statement 1 - ..."
    for match in re.finditer(
        r"(?:PS|Problem\s*Statement|Theme|Track|Challenge)\s*#?(\d+)\s*[:\-–]\s*(.{5,200})",
        body_text, re.IGNORECASE
    ):
        num = match.group(1)
        title = match.group(2).strip().split("\n")[0]
        if title.lower() not in seen_ps and len(title) > 4:
            seen_ps.add(title.lower())
            ps.append({"track": f"Track {num}", "title": title})

    # Pattern 3: Devpost-style theme tags (already in themes list from JS)
    # Pattern 4: Bulleted lists after "Themes" or "Tracks" heading
    for match in re.finditer(
        r"(?:themes?|tracks?|problem\s*statements?|challenges?|domains?)\s*[:\n]"
        r"((?:\s*[-•●▸]\s*.{5,200}\n?)+)",
        body_text, re.IGNORECASE
    ):
        items = re.findall(r"[-•●▸]\s*(.{5,200})", match.group(1))
        for item in items:
            item = item.strip().split("\n")[0]
            if item.lower() not in seen_ps and 4 < len(item) < 200:
                seen_ps.add(item.lower())
                ps.append({"track": "", "title": item})

    result["problem_statements"] = ps[:20]
    return result


# ============================================================
# PLAYWRIGHT SCRAPER — gets innerText + meta from rendered page
# ============================================================

EXTRACT_SCRIPT = """() => {
    const getMeta = (name) => {
        const el = document.querySelector(`meta[property="${name}"], meta[name="${name}"]`);
        return el ? el.getAttribute('content') || '' : '';
    };

    // Name: try multiple selectors
    const nameSelectors = [
        'h1',
        '.hackathon-name', '.event-name', '.challenge-title',
        '#challenge-title', '.opp-title',
    ];
    let name = '';
    for (const sel of nameSelectors) {
        const el = document.querySelector(sel);
        if (el && el.textContent.trim().length > 2) {
            name = el.textContent.trim();
            break;
        }
    }
    name = name || getMeta('og:title') || document.title.split('|')[0].trim();

    // Banner
    const banner = getMeta('og:image') || '';

    // Description
    let description = getMeta('og:description') || getMeta('description') || '';

    // Full page text for parsing
    const bodyText = document.body.innerText;
    const nodes = [];
    function collect(value) {
        if (Array.isArray(value)) value.forEach(collect);
        else if (value && typeof value === 'object') {
            if ([].concat(value['@type'] || []).some(t => /Event$/.test(t))) nodes.push(value);
            if (value['@graph']) collect(value['@graph']);
        }
    }
    for (const el of document.querySelectorAll('script[type="application/ld+json"]')) {
        try { collect(JSON.parse(el.textContent)); } catch {}
    }
    const event = nodes[0] || {};
    let details = {};
    if (location.hostname.endsWith('.devfolio.co')) {
        try {
            const props = JSON.parse(document.getElementById('__NEXT_DATA__').textContent).props.pageProps;
            const hack = props.hackathon;
            details = {
                name: hack.name, startDate: hack.starts_at, endDate: hack.ends_at,
                devfolio: { desc: hack.desc, desc_overview: hack.desc_overview, tagline: hack.tagline, city: hack.city },
                registrationDate: hack.settings?.reg_ends_at, resultDate: hack.settings?.winner_announce_at,
                minTeam: hack.team_min, maxTeam: hack.team_max, banner: hack.cover_img,
                prize: props.aggregatePrizeValue > 0 ? [props.aggregatePrizeCurrency, props.aggregatePrizeValue].join(' ') : '',
            };
        } catch {}
    }

    if (location.hostname.endsWith('.devpost.com')) {
        const sections = ['challenge-description', 'challenge-requirements']
            .map(id => document.getElementById(id)?.innerText.trim()).filter(Boolean);
        if (sections.length) details.description = sections.join('\\n');
    }

    // For Devpost: extract themes from tag links
    const themes = [];
    document.querySelectorAll('a[href*="themes"]').forEach(a => {
        const t = a.textContent.trim();
        if (t && t.length > 2 && t.length < 100) themes.push(t);
    });

    // Devpost sidebar prize text
    let sidebarPrize = '';
    document.querySelectorAll('a[href*="prizes"], .prize, [class*="prize"]').forEach(el => {
        const t = el.textContent.trim();
        if (t && t.length > 2) sidebarPrize += t + ' ';
    });

    // Resource links: PDFs, Google Drive, problem statements, rules, guidelines
    const resourceLinks = [];
    const seenHrefs = new Set();
    const linkKeywords = ['problem', 'statement', 'pdf', 'rule', 'guideline', 'brochure', 'document', 'brief', 'challenge', 'track', 'theme', 'schedule', 'timeline'];
    document.querySelectorAll('a[href]').forEach(a => {
        const href = a.href || '';
        const text = a.textContent.trim();
        const hrefLower = href.toLowerCase();
        const textLower = text.toLowerCase();
        if (seenHrefs.has(href) || !['http:', 'https:'].includes(a.protocol)) return;

        const isPdf = hrefLower.endsWith('.pdf') || hrefLower.includes('/pdf');
        const isDrive = hrefLower.includes('drive.google.com') || hrefLower.includes('docs.google.com');
        const isDropbox = hrefLower.includes('dropbox.com');
        const isRelevant = linkKeywords.some(kw => textLower.includes(kw) || hrefLower.includes(kw));

        if (isPdf || isDrive || isDropbox || isRelevant) {
            seenHrefs.add(href);
            resourceLinks.push({
                text: text.substring(0, 150) || 'Document',
                url: href,
                type: isPdf ? 'pdf' : isDrive ? 'google_drive' : isDropbox ? 'dropbox' : 'link',
            });
        }
    });

    return {
        ...details,
        name: String(details.name || event.name || name).slice(0, 200),
        startDate: details.startDate || event.startDate, endDate: details.endDate || event.endDate,
        description: String(details.description || event.description || description).slice(0, 50000),
        banner_url: typeof details.banner === 'string' ? details.banner : banner,
        bodyText: bodyText.substring(0, 30000),
        themes: themes,
        sidebarPrize: sidebarPrize.trim(),
        resourceLinks: resourceLinks.slice(0, 30),
    };
}"""


@app.on_event("startup")
async def startup() -> None:
    global playwright, browser
    from playwright.async_api import async_playwright

    playwright = await async_playwright().start()
    browser = await playwright.chromium.launch(
        headless=True,
        args=["--disable-background-networking", "--force-webrtc-ip-handling-policy=disable_non_proxied_udp"],
    )
    print("[Scraper] Playwright browser initialized")


@app.on_event("shutdown")
async def shutdown() -> None:
    global playwright, browser

    try:
        if browser is not None:
            await browser.close()
            print("[Scraper] Browser closed")
    finally:
        browser = None

    try:
        if playwright is not None:
            await playwright.stop()
            print("[Scraper] Playwright stopped")
    finally:
        playwright = None

async def scrape_with_playwright(url: str, platform: str) -> dict:
    """Scrape using Playwright — renders JS, grabs full innerText for parsing."""
    global browser
    try:
        if browser is None:
            return {
                "scrape_success": False,
                "error": "Browser is not initialized. Service startup failed.",
            }

        context = await browser.new_context(
            service_workers="block",
        user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            viewport={"width": 1920, "height": 1080},
        )

        try:
            await restrict_network(context)
            page = await context.new_page()

            print(f"[Scraper] Navigating to {url} (platform: {platform})")
            navigation = await page.goto(url, wait_until="domcontentloaded", timeout=25000)
            if not navigation or not navigation.ok:
                return {"scrape_success": False}

            # Wait for JS rendering — longer for SPAs
            wait_time = 8 if platform in ("Unstop",) else 5
            print(f"[Scraper] Waiting {wait_time}s for JS rendering...")
            await page.wait_for_timeout(wait_time * 1000)

            # Scroll to trigger lazy content
            await page.evaluate("window.scrollTo(0, document.body.scrollHeight / 3)")
            await asyncio.sleep(1)
            await page.evaluate("window.scrollTo(0, document.body.scrollHeight * 2 / 3)")
            await asyncio.sleep(1)
            await page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            await asyncio.sleep(1)
            await page.evaluate("window.scrollTo(0, 0)")
            await asyncio.sleep(0.5)

            # Extract structured + raw text data
            data = await page.evaluate(EXTRACT_SCRIPT)

            body_text = data.get("bodyText", "")
            name = data.get("name", "")
            description = data.get("description", "")
            if platform == "Devfolio" and data.get("devfolio"):
                description = devfolio_description(data["devfolio"]) or description

            print(f"[Scraper] Extracted name: '{name}', bodyText length: {len(body_text)}")

            # Parse all fields from full innerText
            extracted = extract_all_from_text(body_text, platform)

            for source, field in (("startDate", "start_date"), ("endDate", "end_date"),
                                  ("registrationDate", "registration_deadline"), ("resultDate", "result_date")):
                date = parse_any_date(str(data.get(source, ""))[:10])
                if date:
                    extracted[field] = date
            if data.get("minTeam") and data.get("maxTeam"):
                extracted["team_size"] = {"min": data["minTeam"], "max": data["maxTeam"]}
            if data.get("prize"):
                extracted["prize_pool"] = data["prize"]
            if len(body_text.strip()) < 25:
                return {"scrape_success": False}
            if re.search(r"performing security verification|verify you are human|checking your browser", body_text[:500], re.I):
                return {"scrape_success": False}
            if name.strip().lower() in {"just a moment...", "access denied", "page not found", "403 forbidden", "404 not found"}:
                return {"scrape_success": False}

            # Devpost themes from sidebar tags
            themes = data.get("themes", [])
            if themes and not extracted["problem_statements"]:
                seen = set()
                for t in themes:
                    if t.lower() not in seen:
                        seen.add(t.lower())
                        extracted["problem_statements"].append({"track": "Theme", "title": t})

            # Sidebar prize fallback (Devpost)
            if not extracted["prize_pool"] and data.get("sidebarPrize"):
                prize_text = data["sidebarPrize"]
                for pat in [r"(\$[\d,]+(?:\.\d+)?(?:\s*(?:K|k|M))?)", r"(₹[\d,]+)"]:
                    m = re.search(pat, prize_text)
                    if m:
                        extracted["prize_pool"] = m.group(1)
                        break
                if not extracted["prize_pool"]:
                    extracted["prize_pool"] = prize_text[:100]

            return {
                "name": name,
                "description": description,
                "banner_url": data.get("banner_url", ""),
                "scrape_success": bool(name and len(name) > 2),
                "resource_links": data.get("resourceLinks", []),
                **extracted,
            }
        finally:
            await context.close()

    except Exception as e:
        print(f"[Scraper] Error: {e}")
        import traceback
        traceback.print_exc()
        return {"scrape_success": False, "error": str(e)}


# ============================================================
# API ROUTES
# ============================================================

@app.get("/")
async def root():
    return {"status": "ok", "service": "HackTrack Scraper v3"}


@app.post("/scrape", response_model=ScrapeResponse)
async def scrape(request: ScrapeRequest):
    url = request.url.strip()
    platform = detect_platform(url)
    if platform == "Other":
        raise HTTPException(422, "Unsupported event URL")
    print(f"[Scraper] Import requested for {platform}")

    try:
        data = await asyncio.wait_for(import_event(url, platform), timeout=48)

        if not data.get("scrape_success"):
            return JSONResponse({"detail": "Could not read this event"}, status_code=502)

        response = ScrapeResponse(
            name=data.get("name", ""),
            platform=platform,
            banner_url=data.get("banner_url", ""),
            description=data.get("description", ""),
            registration_deadline=data.get("registration_deadline", ""),
            submission_deadline=data.get("submission_deadline", ""),
            result_date=data.get("result_date", ""),
            start_date=data.get("start_date", ""),
            end_date=data.get("end_date", ""),
            prize_pool=data.get("prize_pool", ""),
            team_size=data.get("team_size") or {},
            problem_statements=data.get("problem_statements", []),
            resource_links=data.get("resource_links", []),
            scrape_success=data.get("scrape_success", False),
            url=url,
        )

        print(f"[Scraper] Result: name='{response.name}', dates=({response.start_date}, {response.end_date}, reg={response.registration_deadline}, sub={response.submission_deadline}), prize='{response.prize_pool}', team={response.team_size}, ps={len(response.problem_statements)}")
        return response

    except Exception as e:
        print(f"[Scraper] Endpoint error: {e}")
        return JSONResponse({"detail": "Event import unavailable"}, status_code=502)

# ============================================================
# LISTING PAGE CRAWLERS — for discovery / public_hackathons
# ============================================================

class CrawledHackathon(BaseModel):
    name: str = ""
    platform: str = ""
    banner_url: str = ""
    description: str = ""
    start_date: str = ""
    end_date: str = ""
    registration_deadline: str = ""
    submission_deadline: str = ""
    prize_pool: str = ""
    tags: List[str] = Field(default_factory=list)
    source_url: str = ""
    status: str = "open"


class CrawlResponse(BaseModel):
    platform: str
    count: int = 0
    hackathons: List[CrawledHackathon] = Field(default_factory=list)
    error: str = ""


DEVFOLIO_EXTRACT = r"""() => {
    // Devfolio uses subdomain links like https://code-recet-3.devfolio.co/
    const allLinks = document.querySelectorAll('a[href*=".devfolio.co"]');
    const results = [];
    const seen = new Set();

    // Also grab any links that contain h3 tags (hackathon card pattern)
    const h3Links = document.querySelectorAll('a:has(h3)');
    const combined = new Set([...allLinks, ...h3Links]);

    combined.forEach(card => {
        try {
            const href = card.href || '';
            if (!href || seen.has(href)) return;

            // Skip non-hackathon links
            const hostname = new URL(href).hostname;
            if (hostname === 'devfolio.co' || hostname === 'www.devfolio.co') return;
            if (!hostname.endsWith('.devfolio.co')) return;
            // Skip common non-hackathon subdomains
            if (['api', 'docs', 'blog', 'app'].some(s => hostname.startsWith(s + '.'))) return;


            const nameEl = card.querySelector('h3, h2, [class*="name"], [class*="title"]');
            const name = nameEl ? nameEl.textContent.trim() : '';
            if (!name || name.length < 3) return;
            seen.add(href);

            // Walk up to the card container to find banner and other data
            const container = card.closest('div') || card.parentElement?.closest('div') || card;

            const imgEl = container.querySelector('img') || card.querySelector('img');
            const banner = imgEl ? (imgEl.src || imgEl.getAttribute('data-src') || '') : '';

            const descEl = container.querySelector('p') || card.querySelector('p');
            const description = descEl ? descEl.textContent.trim().substring(0, 500) : '';

            const allText = (container.textContent || card.textContent || '');

            // Extract prize
            let prize = '';
            const prizeMatch = allText.match(/[\u20B9$\u20AC\u00A3]\s*[\d,]+(?:\.\d+)?(?:\s*(?:Lakhs?|Lacs?|Crores?|K|k|L|M))?/);
            if (prizeMatch) prize = prizeMatch[0].trim();

            // Extract dates like "Mar 25 - 27, 2026" or "Runs from ..."
            let startDate = '';
            let endDate = '';
            const dateMatch = allText.match(/((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2})(?:\s*[-\u2013]\s*(\d{1,2}))?(?:[,\s]+(\d{4}))?/i);
            if (dateMatch) {
                const year = dateMatch[3] || new Date().getFullYear().toString();
                startDate = dateMatch[1] + ' ' + year;
                if (dateMatch[2]) {
                    const month = dateMatch[1].split(/\s+/)[0];
                    endDate = month + ' ' + dateMatch[2] + ' ' + year;
                }
            }

            // Extract tags from spans/badges
            const tags = [];
            const tagEls = container.querySelectorAll('span, [class*="tag"], [class*="badge"], [class*="chip"], [class*="Pill"]');
            tagEls.forEach(el => {
                const t = el.textContent.trim();
                if (t && t.length > 1 && t.length < 50 && !t.includes('\u20B9') && !t.includes('$') && t !== name) {
                    tags.push(t);
                }
            });

            results.push({
                name,
                source_url: href,
                banner_url: banner,
                description,
                prize_pool: prize,
                start_date: startDate,
                end_date: endDate,
                tags: [...new Set(tags)].slice(0, 10),
            });
        } catch(e) {}
    });

    return results;
}"""


DEVPOST_EXTRACT = """() => {
    const cards = document.querySelectorAll('.hackathon-tile, a[data-hackathon-slug], [class*="hackathon"]');
    const results = [];
    const seen = new Set();

    // Fallback: also try generic link approach
    const allLinks = document.querySelectorAll('a[href*=".devpost.com"]');
    const combined = [...cards, ...allLinks];

    combined.forEach(card => {
        try {
            let href = card.href || card.querySelector('a')?.href || '';
            if (!href.startsWith('http')) {
                const aEl = card.closest('a') || card.querySelector('a');
                if (aEl) href = aEl.href;
            }
            if (!href || seen.has(href)) return;
            if (href.endsWith('/hackathons') || href.endsWith('/hackathons/')) return;

            const nameEl = card.querySelector('h2, h3, .title, [class*="title"], [class*="name"]');
            const name = nameEl ? nameEl.textContent.trim() : (card.textContent || '').split('\\n')[0].trim().substring(0, 100);
            if (!name || name.length < 3) return;
            seen.add(href);

            const imgEl = card.querySelector('img');
            const banner = imgEl ? (imgEl.src || '') : '';

            const descEl = card.querySelector('.tagline, .description, p');
            const description = descEl ? descEl.textContent.trim().substring(0, 500) : '';

            const allText = card.textContent || '';
            let prize = '';
            const prizeMatch = allText.match(/\\$\\s*[\\d,]+(?:\\.\\d+)?(?:\\s*(?:K|k|M|million))?/);
            if (prizeMatch) prize = prizeMatch[0].trim();

            // Dates
            let deadline = '';
            const dateMatch = allText.match(/(?:Submission|Deadline|Ends?)[:\\s]+([A-Za-z]+ \\d{1,2},?\\s*\\d{4})/i);
            if (dateMatch) deadline = dateMatch[1];

            const tags = [];
            card.querySelectorAll('.themes a, [class*="tag"], [class*="theme"]').forEach(el => {
                const t = el.textContent.trim();
                if (t && t.length > 1 && t.length < 50) tags.push(t);
            });

            results.push({
                name,
                source_url: href,
                banner_url: banner,
                description,
                prize_pool: prize,
                submission_deadline: deadline,
                tags: tags.slice(0, 10),
            });
        } catch(e) {}
    });

    return results;
}"""


UNSTOP_EXTRACT = """() => {
    const cards = document.querySelectorAll('[class*="card"], [class*="listing"], a[href*="/hackathons/"], a[href*="/competition/"]');
    const results = [];
    const seen = new Set();

    cards.forEach(card => {
        try {
            let href = card.href || '';
            if (!href.startsWith('http')) {
                const aEl = card.querySelector('a[href*="hackathon"], a[href*="competition"]');
                if (aEl) href = aEl.href;
            }
            if (!href || seen.has(href)) return;
            if (!href.includes('hackathon') && !href.includes('competition')) return;

            const nameEl = card.querySelector('h3, h2, .title, [class*="title"], [class*="name"], p.semi-bold');
            const name = nameEl ? nameEl.textContent.trim() : '';
            if (!name || name.length < 3) return;
            seen.add(href);

            const imgEl = card.querySelector('img');
            const banner = imgEl ? (imgEl.src || '') : '';

            const allText = card.textContent || '';

            let prize = '';
            const prizeMatch = allText.match(/(?:₹|INR|Rs\\.?)\\s*[\\d,]+(?:\\.\\d+)?(?:\\s*(?:Lakhs?|Lacs?|Crores?|K|k|L))?/i);
            if (prizeMatch) prize = prizeMatch[0].trim();

            const tags = [];
            card.querySelectorAll('[class*="chip"], [class*="tag"], [class*="badge"]').forEach(el => {
                const t = el.textContent.trim();
                if (t && t.length > 1 && t.length < 50 && !t.includes('₹')) tags.push(t);
            });

            const descEl = card.querySelector('p:not(.semi-bold)');
            const description = descEl ? descEl.textContent.trim().substring(0, 500) : '';

            results.push({
                name,
                source_url: href,
                banner_url: banner,
                description,
                prize_pool: prize,
                tags: tags.slice(0, 10),
            });
        } catch(e) {}
    });

    return results;
}"""


def plain_text(value):
    # Keep block boundaries while leaving inline emphasis inside the sentence.
    text = re.sub(r"<li\b[^>]*>", "\n- ", str(value or ""), flags=re.I)
    text = re.sub(r"</?(?:br|p|div|section|h[1-6]|ul|ol|li|tr|hr)\b[^>]*>", "\n", text, flags=re.I)
    text = unescape(re.sub(r"<[^>]*>", "", text))
    return "\n".join(line.strip() for line in text.splitlines() if line.strip())


def devfolio_description(row):
    """Use the organizer's overview in both the open feed and pasted URL imports."""
    body = ""
    for key in ("desc", "desc_overview", "tagline"):
        raw = row.get(key)
        if not isinstance(raw, str) or not raw.strip():
            continue
        # Preserve readable text and web links, never store executable markup.
        text = plain_text(raw[:30000])
        text = re.sub(r"!\[[^\]\n]*\]\([^)\n]*\)", "", text)
        text = re.sub(r"\[([^\]\n]+)\]\((https?://[^\s)]+)\)", r"\1: \2", text)
        text = re.sub(r"\[([^\]\n]+)\]\([^)\n]*\)", r"\1", text)
        lines = []
        for line in text.splitlines():
            line = line.strip()
            title = re.fullmatch(r"(?:#{1,6}\s+(.+)|\*\*(.+)\*\*|__(.+)__)", line)
            line = re.sub(r"^#{1,6}\s+", "", line)
            line = re.sub(r"^\*\s+", "- ", line)
            line = re.sub(r"(\*\*|__|~~|\x60)(.+?)\1", r"\2", line)
            line = re.sub(r"(?<!\w)([*_])([^\n]+?)\1(?!\w)", r"\2", line).strip()
            if not line or re.fullmatch(r"[-*_]{3,}", line):
                continue
            if title and len(line) <= 70 and not re.search(r"https?://|[.:?!]$", line):
                line += ":"
            lines.append(line)
        if lines:
            body = "\n".join(lines)
            break
    city = row.get("city")
    if isinstance(city, dict):
        city = city.get("name")
    if isinstance(city, str) and city.strip() and city.strip().casefold() not in body.casefold():
        body = (body + "\nLocation: " + city.strip()).strip()
    return body


def devpost_details(row):
    # The listing feed usually contains only facts, not the organizer's prose.
    # Never present the location alone as a complete description.
    overview = plain_text(row.get("description") or row.get("overview"))
    themes = ", ".join(t["name"] for t in row.get("themes", []) if t.get("name"))
    facts = [("Organized by", row.get("organization_name")), ("Themes", themes),
             ("Location", (row.get("displayed_location") or {}).get("location")),
             ("Submission period", row.get("submission_period_dates"))]
    return "\n".join(([overview] if overview else []) + [f"{label}: {value}" for label, value in facts if value])


def feed_event(platform, row):
    item = {}
    if platform == "Devfolio":
        row = row["_source"]
        settings = row.get("hackathon_setting") or {}
        item.update(name=row.get("name"), source_url=f"https://{row.get('slug', '')}.devfolio.co/",
                    start_date=row.get("starts_at"), end_date=row.get("ends_at"),
                    registration_deadline=settings.get("reg_ends_at"), banner_url=row.get("cover_img"),
                    description=devfolio_description(row))
    elif platform == "DevPost":
        dates = (row.get("submission_period_dates") or "").split(" - ")
        item.update(name=row.get("title"), source_url=row.get("url"), banner_url=row.get("thumbnail_url"),
                    end_date=parse_any_date(dates[-1]), submission_deadline=parse_any_date(dates[-1]), prize_pool=plain_text(row.get("prize_amount")),
                    description=devpost_details(row),
                    tags=[theme["name"] for theme in row.get("themes", []) if theme.get("name")])
    else:
        settings = row.get("regnRequirements") or {}
        item.update(name=row.get("title"), source_url=urljoin("https://unstop.com/", row.get("public_url") or ""),
                    banner_url=row.get("logoUrl2"), description=plain_text(row.get("details")),
                    start_date=row.get("start_date"), end_date=row.get("end_date"), registration_deadline=settings.get("end_regn_dt"))
    if not item.get("name") or detect_platform(item.get("source_url") or "") != platform:
        return None
    for field in ("start_date", "end_date", "registration_deadline", "submission_deadline"):
        item[field] = parse_any_date((item.get(field) or "")[:10])
    item["banner_url"] = urljoin(item["source_url"], item["banner_url"]) if item.get("banner_url") else ""
    item["description"] = (item.get("description") or "").strip()[:50000]
    return CrawledHackathon(platform=platform, **item).model_dump()


async def source_details(context, url, platform):
    parsed = urlparse(url)
    if platform == "Unstop":
        if parsed.hostname in {"www.unstop.com", "unstop.com"} and re.fullmatch(r"/o/[\w-]+/?", parsed.path):
            response = await context.request.get(url, max_redirects=0, timeout=5000)
            try:
                final = urljoin(url, response.headers.get("location", ""))
                if detect_platform(final) != "Unstop":
                    return {}
                parsed = urlparse(final)
            finally:
                await response.dispose()
        match = re.search(r"[-/](\d+)/?$", parsed.path)
        if not match:
            return {}
        response = await context.request.get("https://unstop.com/api/public/competition/" + match[1],
                                             headers={"Accept": "application/json"}, timeout=10000, max_redirects=0)
        try:
            if not response.ok:
                return {}
            row = (await response.json())["data"]["competition"]
        finally:
            await response.dispose()
        if not isinstance(row, dict) or str(row.get("id")) != match[1]:
            return {}
        text = plain_text(row.get("details"))
        event = feed_event(platform, row)
        if not event:
            return {}
        result = extract_all_from_text(text, platform)
        result.update({k: v for k, v in event.items() if v})
        settings = row.get("regnRequirements") or {}
        if settings.get("min_team_size") and settings.get("max_team_size"):
            result["team_size"] = {"min": settings["min_team_size"], "max": settings["max_team_size"]}
        result["scrape_success"] = True
        return result
    if platform == "DevPost":
        def match(events):
            for event in events:
                if not event:
                    continue
                source = urlparse(event["source_url"])
                if parsed.hostname == source.hostname and parsed.path.rstrip("/") == source.path.rstrip("/"):
                    return {**event, "scrape_success": True, "submission_deadline": event["end_date"],
                            "problem_statements": [{"track": "Theme", "title": tag} for tag in event["tags"]]}
            return {}

        # Closed events can still be imported from Devpost's public search.
        slug = (parsed.hostname or "").split(".")[0]
        response = None
        try:
            response = await context.request.get("https://devpost.com/api/hackathons",
                params={"search": slug.replace("-", " "), "per_page": 25}, timeout=5000, max_redirects=0)
            if response.ok:
                rows = (await response.json()).get("hackathons", [])
                event = match(feed_event(platform, row) for row in rows)
                if event:
                    return event
        except Exception as error:
            print(f"[Scraper] DevPost search unavailable ({type(error).__name__})")
        finally:
            if response is not None:
                await response.dispose()
        return match(await fetch_listings(context, platform))
    return {}


async def import_event(url, platform):
    if platform in ("Unstop", "DevPost"):
        context = await browser.new_context()
        try:
            details = await asyncio.wait_for(source_details(context, url, platform), timeout=14)
            if details:
                return details
        except Exception as error:
            print(f"[Scraper] {platform} structured details unavailable ({type(error).__name__})")
        finally:
            await context.close()
    return await scrape_with_playwright(url, platform)


async def fetch_listings(context, platform, complete_platforms=None):
    results = {}
    size = 25
    for page in range(1, 9):
        options = {"max_redirects": 0, "timeout": 10000}
        if platform == "Devfolio":
            options["timeout"] = 25000
            response = await context.request.post("https://api.devfolio.co/api/search/hackathons",
                data={"type": "application_open", "from": (page - 1) * size, "size": size}, **options)
        elif platform == "DevPost":
            response = await context.request.get("https://devpost.com/api/hackathons",
                params={"status[]": "open", "open_to[]": "public", "per_page": size, "page": page}, **options)
        else:
            response = await context.request.get("https://unstop.com/api/public/opportunity/search-result",
                params={"opportunity": "hackathons", "oppstatus": "open", "per_page": size, "page": page}, **options)
        try:
            if not response.ok:
                raise ValueError(f"Provider returned {response.status}")
            data = await response.json()
        finally:
            await response.dispose()
        if platform == "Devfolio":
            rows = data["hits"]["hits"]
            total = data["hits"].get("total")
            if isinstance(total, dict):
                total = total.get("value") if total.get("relation", "eq") == "eq" else None
        elif platform == "DevPost":
            rows = data["hackathons"]
        else:
            rows = data["data"]["data"]
        before = len(results)
        for row in rows:
            event = feed_event(platform, row)
            if event:
                results[event["source_url"]] = event
        if len(rows) < size or (platform == "Devfolio" and isinstance(total, int) and len(results) >= total):
            if complete_platforms is not None and results:
                complete_platforms.add(platform)
            break
        if len(results) == before:
            break
    return list(results.values())


async def crawl_listing_page(url: str, platform: str, extract_script: str, scroll_count: int = 5, wait_secs: int = 5, complete_platforms=None) -> List[dict]:
    """Generic listing page crawler: navigate, scroll to load lazy cards, extract."""
    global browser
    if browser is None:
        return []

    context = await browser.new_context(
        service_workers="block",
        user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        viewport={"width": 1920, "height": 1080},
    )

    try:
        try:
            events = await fetch_listings(context, platform, complete_platforms)
            if events or platform == "Devfolio":
                return events
        except Exception as error:
            if platform == "Devfolio":
                # Listing cards only carry taglines. Keep the last successful
                # overviews until the next run rather than replacing them.
                print(f"[Crawler] Devfolio feed unavailable ({type(error).__name__}), keeping previous listings")
                return []
            print(f"[Crawler] {platform} feed unavailable ({type(error).__name__}), reading listing page")
        await restrict_network(context)
        page = await context.new_page()
        print(f"[Crawler] Navigating to {url} ({platform})")
        navigation = await page.goto(url, wait_until="domcontentloaded", timeout=30000)
        if not navigation or not navigation.ok:
            return []
        await page.wait_for_timeout(wait_secs * 1000)

        # Scroll multiple times to trigger lazy loading
        for i in range(scroll_count):
            await page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            await asyncio.sleep(2)
            # Try clicking "Load More" / "Show More" buttons
            for selector in ['button:has-text("Load More")', 'button:has-text("Show More")', 'button:has-text("View More")', '[class*="load-more"]', '[class*="show-more"]']:
                try:
                    btn = page.locator(selector).first
                    if await btn.is_visible(timeout=500):
                        await btn.click()
                        await asyncio.sleep(2)
                except:
                    pass

        await page.evaluate("window.scrollTo(0, 0)")
        await asyncio.sleep(1)

        raw = await page.evaluate(extract_script)
        print(f"[Crawler] {platform}: extracted {len(raw)} entries")

        hackathons = []
        for item in raw:
            name = item.get("name", "").strip()
            source_url = item.get("source_url", "").strip()
            if not name or detect_platform(source_url) != platform:
                continue

            # Parse dates if present
            reg_deadline = ""
            if item.get("registration_deadline"):
                reg_deadline = parse_any_date(item["registration_deadline"])

            hackathons.append({
                "name": name,
                "platform": platform,
                "banner_url": item.get("banner_url", ""),
                "description": item.get("description", ""),
                "start_date": parse_any_date(item.get("start_date", "")),
                "end_date": parse_any_date(item.get("end_date", "")),
                "registration_deadline": reg_deadline,
                "submission_deadline": parse_any_date(item.get("submission_deadline", "")),
                "prize_pool": item.get("prize_pool", ""),
                "tags": item.get("tags", []),
                "source_url": source_url,
                "status": "open",
            })

        return hackathons
    except Exception as e:
        print(f"[Crawler] {platform} error: {e}")
        import traceback
        traceback.print_exc()
        return []
    finally:
        await context.close()


@app.post("/crawl/devfolio", response_model=CrawlResponse)
async def crawl_devfolio():
    results = await crawl_listing_page(
        url="https://devfolio.co/hackathons/open",
        platform="Devfolio",
        extract_script=DEVFOLIO_EXTRACT,
        scroll_count=5,
        wait_secs=6,
    )
    return CrawlResponse(platform="Devfolio", count=len(results), hackathons=[CrawledHackathon(**h) for h in results])


@app.post("/crawl/devpost", response_model=CrawlResponse)
async def crawl_devpost():
    results = await crawl_listing_page(
        url="https://devpost.com/hackathons?open_to[]=public&status[]=open",
        platform="DevPost",
        extract_script=DEVPOST_EXTRACT,
        scroll_count=4,
        wait_secs=5,
    )
    return CrawlResponse(platform="DevPost", count=len(results), hackathons=[CrawledHackathon(**h) for h in results])


@app.post("/crawl/unstop", response_model=CrawlResponse)
async def crawl_unstop():
    results = await crawl_listing_page(
        url="https://unstop.com/hackathons",
        platform="Unstop",
        extract_script=UNSTOP_EXTRACT,
        scroll_count=5,
        wait_secs=8,
    )
    return CrawlResponse(platform="Unstop", count=len(results), hackathons=[CrawledHackathon(**h) for h in results])


@app.post("/crawl/all")
async def crawl_all():
    """Crawl all platforms and return combined results."""
    print("\n[Crawler] === Starting full crawl ===")
    complete_platforms = set()
    devfolio, devpost, unstop = await asyncio.gather(
        crawl_listing_page("https://devfolio.co/hackathons/open", "Devfolio", DEVFOLIO_EXTRACT, 5, 6, complete_platforms),
        crawl_listing_page("https://devpost.com/hackathons?open_to[]=public&status[]=open", "DevPost", DEVPOST_EXTRACT, 4, 5, complete_platforms),
        crawl_listing_page("https://unstop.com/hackathons", "Unstop", UNSTOP_EXTRACT, 5, 8, complete_platforms),
    )
    all_results = devfolio + devpost + unstop
    if not all_results:
        raise HTTPException(502, "No provider returned listings")
    print(f"[Crawler] === Full crawl complete: {len(all_results)} hackathons ===")
    return {
        "total": len(all_results),
        "complete_platforms": sorted(complete_platforms),
        "by_platform": {
            "devfolio": len(devfolio),
            "devpost": len(devpost),
            "unstop": len(unstop),
        },
        "hackathons": all_results,
    }
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=int(os.getenv("PORT", "8000")))
