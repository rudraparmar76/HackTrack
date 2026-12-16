import unittest
from unittest.mock import AsyncMock

import app


class ExtractionTests(unittest.TestCase):
    def test_description_keeps_paragraphs_lists_and_links_separate(self):
        details = ("<p>Bring your <strong>best</strong> idea.</p><p>Build &amp; demo.</p>"
                   "<h3>Highlights:</h3><ul><li>Solo</li><li>Online</li></ul>"
                   "<p>https://example.test/demo</p><p>Quickstart guide: https://example.test/start</p>")
        self.assertEqual(app.plain_text(details),
                         "Bring your best idea.\nBuild & demo.\nHighlights:\n- Solo\n- Online\n"
                         "https://example.test/demo\nQuickstart guide: https://example.test/start")

    def test_distinct_deadlines_and_unknown_team(self):
        data = app.extract_all_from_text(
            "Registration deadline: April 2, 2027\nSubmission deadline: 2027-04-09", "DevPost")
        self.assertEqual(data["registration_deadline"], "2027-04-02")
        self.assertEqual(data["submission_deadline"], "2027-04-09")
        self.assertEqual(data["team_size"], {})

    def test_registration_is_not_a_submission_deadline(self):
        data = app.extract_all_from_text("Registration deadline: 2027-04-02", "Devfolio")
        self.assertEqual(data["submission_deadline"], "")

    def test_platform_and_source_match(self):
        self.assertEqual(app.detect_platform("https://demo.devpost.com/"), "DevPost")
        self.assertEqual(app.detect_platform("https://another.example/"), "Other")
        self.assertIsNone(app.feed_event("DevPost", {"title": "Example", "url": "https://example.org"}))

    def test_devfolio_dates(self):
        row = app.feed_event("Devfolio", {"_source": {"name": "Demo", "slug": "demo",
            "starts_at": "2027-01-02T04:30:00Z", "hackathon_setting": {"reg_ends_at": "2026-12-05T18:29:00Z"}}})
        self.assertEqual(row["start_date"], "2027-01-02")
        self.assertEqual(row["registration_deadline"], "2026-12-05")


class ProviderTests(unittest.IsolatedAsyncioTestCase):
    async def test_devfolio_stops_on_a_full_final_page(self):
        context = AsyncMock()
        response = context.request.post.return_value
        response.ok = True
        rows = [{"_source": {"name": f"Demo {i}", "slug": f"demo-{i}"}} for i in range(25)]
        response.json.return_value = {"hits": {"total": {"value": 25, "relation": "eq"}, "hits": rows}}
        complete = set()
        self.assertEqual(len(await app.fetch_listings(context, "Devfolio", complete)), 25)
        context.request.post.assert_awaited_once()
        self.assertEqual(complete, {"Devfolio"})

    async def test_unstop_import_reads_the_event_and_registration_period(self):
        context = AsyncMock()
        response = context.request.get.return_value
        response.ok = True
        response.json.return_value = {"data": {"competition": {
            "id": 42, "public_url": "hackathons/demo-42", "title": "Demo", "details": "<p>Rules</p>",
            "regnRequirements": {"end_regn_dt": "2027-02-01T18:00:00+05:30", "min_team_size": 1, "max_team_size": 3}
        }}}
        result = await app.source_details(context, "https://unstop.com/hackathons/demo-42", "Unstop")
        self.assertEqual(result["registration_deadline"], "2027-02-01")
        self.assertEqual(result["team_size"], {"min": 1, "max": 3})

    async def test_devpost_import_returns_submission_date(self):
        context = AsyncMock()
        response = context.request.get.return_value
        response.ok = True
        response.json.return_value = {"hackathons": [{"title": "Demo 2", "url": "https://demo-2.devpost.com/"},
            {"title": "Demo", "url": "https://demo.devpost.com/",
            "submission_period_dates": "Oct 30 - Dec 04, 2026", "prize_amount": "$<span>500</span>"}]}
        data = await app.source_details(context, "https://demo.devpost.com", "DevPost")
        self.assertEqual(data["name"], "Demo")
        self.assertEqual(context.request.get.await_args.kwargs["params"], {"search": "demo", "per_page": 25})
        self.assertEqual(data["submission_deadline"], "2026-12-04")
        self.assertEqual(data["registration_deadline"], "")
        self.assertEqual(data["prize_pool"], "$500")
