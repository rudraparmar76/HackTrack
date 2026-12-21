import { Plus } from "lucide-react";
import s from "./home.module.css";

const faqs = [
  [
    "Can I try HackTrack for free?",
    "Yes. Browse events and check public submission links without an account. Create a free account to save events, collaborate with your team and keep a history of your projects.",
  ],
  [
    "Can I track an event that isn’t in Discover?",
    "Yes. Choose Track New and paste the organizer’s link. Review the imported dates and rules, or fill them in yourself if the site can’t be read.",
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
