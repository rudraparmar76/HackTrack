const { test } = require("node:test");
const assert = require("node:assert/strict");
const { canonicalEvent, enrichListings, providerDetails, eventText, hack2SkillText } = require("../dist/overviews");

const paragraph = "Collaborate with student developers at our weekend hackathon to create new tools for the community.";
test("platform overviews preserve full text and links but exclude unrelated page content", () => {
  const body = paragraph.repeat(40);
  const html = '<nav>Menu</nav><h2 class="wp-block-heading">About the Event</h2>' +
    '<p class="wp-block-paragraph">' + body + '</p><script>hidden</script>' +
    '<ul class="wp-block-list"><li>Build &amp; demo</li></ul><footer>Footer</footer>';
  assert.equal(eventText(html, "Internshala"), "About the Event:\n" + body + "\n- Build & demo");
  assert.equal(eventText('<article id="challenge-description">' + body +
    '</article><article id="challenge-requirements">Submit <a href="https://example.org/">here</a></article>', "DevPost"),
    body + "\nSubmit here https://example.org/");
  assert.equal(eventText('<title>Just a moment...</title>' + html, "Internshala"), "");
  assert.equal(eventText('<section id="about"><p>' + paragraph + '</p></section>', "MLH"), paragraph);
  assert.equal(hack2SkillText({sections:[{type:"ABOUT",category:[{data:[
    {description:"<style>hidden</style><p>Text</p>"}, {isHidden:true,description:"secret"}]}]}]}), "Text");
});

test("pasted links normalize known aliases only and never fetch arbitrary hosts", async t => {
  assert.equal(canonicalEvent("https://demo.devpost.com/rules?ref=any"), "https://demo.devpost.com/");
  assert.equal(canonicalEvent("https://www.unstop.com/hackathons/demo-31/?ref=1"), "https://unstop.com/hackathons/demo-31");
  t.mock.method(global, "fetch", async (url, opts) => {
    assert.equal(url, "https://www.mlh.com/events/demo");
    assert.equal(opts.redirect, "error");
    const props = {event:{slug:"demo", name:"Demo", websiteUrl:"https://demo.org", descriptionHtml:"<p>Full details</p>"}};
    return new Response('<script data-page="app">' + JSON.stringify({props}) + '</script>');
  });
  for (const url of ["https://internshala.com.invalid/competitions/a", "https://other.org", "https://127.0.0.1/"]) {
    assert.equal(await providerDetails(url), undefined);
  }
  const event = await providerDetails("https://www.mlh.com/events/demo/prizes");
  assert.equal(event.source_url, "https://demo.org/");
  assert.equal(event.description, "Full details");
});

test("an unavailable page cannot overwrite a previous full overview with a location", async t => {
  const row = { platform: "DevPost", description: "Online", source_url: "https://demo.devpost.com/" };
  t.mock.method(global, "fetch", async () => new Response("Verification", { status: 403 }));
  await enrichListings([row], new Map([[row.source_url, paragraph]]), 0);
  assert.equal(row.description, paragraph);
});
