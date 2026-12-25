import { Plus } from "lucide-react";
import s from "./home.module.css";

const faqs = [
  [
    "Can I try HackTrack for free?",
    "Yes. Browse events and check public submission links without an account. Create a free account to save events, collaborate with your team and keep a history of your projects.",
  ],
  [
    "Can I track an event that isn’t in Discover?",
    "Yes. In Track New, paste an event link or organizer message, or import a PDF or screenshot. Review the extracted dates and rules before saving.",
  ],
  [
    "Can I use a private GitHub repository?",
    "Yes. Connect GitHub in Settings, grant the GitHub App access to the repository, then choose it in Progress. AI analysis is optional. When enabled, it sends filtered commit subjects and open task titles to Groq. Source files, diffs and commit bodies stay out of the report request.",
  ],
  [
    "Which deadlines sync to Google Calendar?",
    "Connect Google Calendar in Settings. New hackathons you own and edits to their dates sync automatically. For an older event, use Sync to Google Calendar in its workspace. You can pause automatic sync in Settings.",
  ],
  [
    "How do I find teammates?",
    "Open Find teammates in a tracked event, create a post and opt into matching. Compare skills, goals and shared hours. Workspace owners can invite a match directly from the post.",
  ],
  [
    "How should I use the AI feedback?",
    "Use it to brainstorm, test your scope or practice a pitch. Estimates and practice feedback are guides. Check the event’s published rules and judging criteria before you commit.",
  ],
  [
    "Does HackTrack register or submit for me?",
    "You register and submit through the organizer. HackTrack helps you check the requirements and records the stage you confirm. Keep your submission receipt from the organizer.",
  ],
  [
    "What can other people see on my Passport?",
    "Drafts stay private until you publish them. You choose whether to list a published case study on your public profile. You can unpublish it later.",
  ],
];

export default function FAQ() {
  return (
    <section id="faq" aria-labelledby="faq-title" className={s.faq + " " + s.wrap}>
      <div>
        <p className={s.eyebrow}>FAQ</p>
        <h2 id="faq-title">
          Good to <em>know.</em>
        </h2>
        <a href="https://github.com/rudraparmar76/HackTrack/issues" className={s.textLink}>
          Ask a question on GitHub
        </a>
      </div>
      <div>
        {faqs.map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <Plus size={20} aria-hidden />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
