/** Reviewed repository references. Match specific use cases, never a shared programming language alone.
 * Each entry contains a proposed demo and experiment, not a claim about a competitor's limitations.
 */
type Reference = [RegExp, string, string, string, string];
const library: Reference[] = [
  [
    /\b(?:budget(?:ing|s)?|expense (?:tracker|tracking|manager|management)|track (?:\w+ ){0,2}expenses|personal finance)\b/,
    "actualbudget/actual",
    "Personal budgeting",
    "Enter three expenses and show the remaining weekly budget.",
    "Simulate an unexpected bill and show which one change keeps the user within budget.",
  ],
  [
    /\b(?:personal finance|expense (?:tracker|tracking|manager|management)|track (?:\w+ ){0,2}expenses|manage (?:\w+ ){0,2}finances)\b/,
    "firefly-iii/firefly-iii",
    "Managing personal finances",
    "Categorize a sample transaction and show how it changes a spending limit.",
    "Show how an irregular paycheck changes the next seven days of spending.",
  ],
  [
    /\b(?:chat(?:bot| bot|ting)? (?:with|over) (?:\w+ ){0,2}(?:pdfs?|docs?|documents?)|(?:pdf|document|knowledge base) (?:chat|chatbot|assistant|qa|search)|rag (?:chatbot|assistant|search)|ask questions about (?:\w+ ){0,2}documents?)\b/,
    "khoj-ai/khoj",
    "Questions over personal documents",
    "Answer one question from one sample document and link to the source passage.",
    "Ask a question the document cannot answer. Show the refusal next to a supported answer.",
  ],
  [
    /\b(?:rag (?:chatbot|pipeline|engine|assistant|search)|retrieval augmented generation|document retrieval)\b/,
    "infiniflow/ragflow",
    "Retrieval for grounded answers",
    "Retrieve the most relevant paragraph from three sample documents.",
    "Show the effect of a conflicting source on the answer and let the user choose the authoritative version.",
  ],
  [
    /\b(?:chatbots?|chat bots?|conversational (?:ai|agent)|voice assistant|support bot)\b/,
    "RasaHQ/rasa",
    "Conversational assistants",
    "Handle one common question and one follow-up with a verifiable answer.",
    "Test an ambiguous question and show a clarification that prevents the wrong action.",
  ],
  [
    /\b(?:flashcards?|flash cards?|spaced repetition)\b/,
    "ankitects/anki",
    "Flashcards and spaced repetition",
    "Quiz a learner on five cards and resurface one mistake.",
    "Use a wrong answer to generate a contrasting example and test recall again.",
  ],
  [
    /\b(?:learning management|online courses?|course platform|learning platform)\b/,
    "moodle/moodle",
    "Online course delivery",
    "Take one learner from a short lesson to a scored question.",
    "Use an incorrect response to choose a different explanation and measure the second attempt.",
  ],
  [
    /\b(?:kanban|task (?:manager|tracker|management|board)|to do list|todo list|project management)\b/,
    "wekan/wekan",
    "Kanban task boards",
    "Move a task from pending to done and update the board.",
    "Simulate a missed dependency and surface the next unblocked task for the team.",
  ],
  [
    /\b(?:appointment|meeting|event|calendar) (?:booking|scheduler|scheduling|planner)|\bbook appointments?\b/,
    "calcom/cal.diy",
    "Booking and scheduling",
    "Pick an available slot and display a booking confirmation.",
    "Show how a cancelled slot can reach the next available person without a scheduling conflict.",
  ],
  [
    /\b(?:habit (?:tracker|tracking|builder)|track (?:\w+ ){0,2}habits)\b/,
    "HabitRPG/habitica",
    "Gamified habit tracking",
    "Log one habit for the day and update a progress view.",
    "Demo a missed day and offer a small recovery step instead of resetting the streak.",
  ],
  [
    /\b(?:(?:fitness|workout|weight|nutrition) (?:tracker|planner|log|tracking)|track (?:\w+ ){0,2}workouts)\b/,
    "wger-project/wger",
    "Workout and fitness tracking",
    "Log one activity and compare it with a personal goal.",
    "Show how the same goal adapts to a day with limited time or equipment.",
  ],
  [
    /\b(?:offline (?:map|maps|navigation)|route planner|hiking map)\b/,
    "organicmaps/organicmaps",
    "Offline maps and navigation",
    "Plot a start and destination on a small sample map.",
    "Simulate a blocked path and compare accessible alternate routes without network access.",
  ],
  [
    /\b(?:weather (?:forecast\w*|app|alerts?|dashboard|api)|forecast (?:the )?weather)\b/,
    "open-meteo/open-meteo",
    "Weather forecast data",
    "Show one forecast for one location using a saved response.",
    "Convert a forecast into a specific go or postpone decision and explain the threshold.",
  ],
  [
    /\b(?:resume|cv) (?:builder|generator|editor|maker)|\b(?:generate|build) (?:\w+ ){0,2}resumes?\b/,
    "reactive-resume/reactive-resume",
    "Resume creation",
    "Turn one sample profile into a formatted resume preview.",
    "Highlight claims without supporting project links before export.",
  ],
  [
    /\b(?:electronic (?:medical|health) records?|patient records?|hospital management|medical records?)\b/,
    "openemr/openemr",
    "Electronic health records",
    "Use a fictional patient to display one visit and a record update.",
    "Show how conflicting entries get flagged for human review using synthetic data.",
  ],
  [
    /\b(?:farming|crop|plant|gardening) (?:guide|advice|tips|assistant|database|recommendations?)\b/,
    "openfarmcc/OpenFarm",
    "Growing and gardening knowledge",
    "Look up a growing guide for one crop and location.",
    "Compare two planting choices under the same water constraint.",
  ],
  [
    /\b(?:collaborative drawing|whiteboard|diagram editor|diagramming)\b/,
    "excalidraw/excalidraw",
    "Sketching diagrams on a whiteboard",
    "Draw two connected shapes and export the result.",
    "Generate a keyboard-readable outline and test whether a teammate can follow the diagram without seeing it.",
  ],
  [
    /\b(?:speech (?:recognition|to text)|transcri(?:be|bing|ption) (?:audio|meetings|lectures)|audio transcription)\b/,
    "openai/whisper",
    "Speech transcription",
    "Transcribe a short public audio clip and show the text.",
    "Let the user replay one uncertain phrase and measure the time needed to correct it.",
  ],
  [
    /\b(?:personal knowledge base|note taking|notes app|note manager)\b/,
    "TriliumNext/Trilium",
    "Personal knowledge management",
    "Save two notes and link a related passage.",
    "Surface a contradiction between two notes with links back to each passage.",
  ],
  [
    /\b(?:photo (?:backup|library|management|storage)|image gallery)\b/,
    "immich-app/immich",
    "Photo and video management",
    "Organize three sample photos and retrieve one by date.",
    "Compare two near-duplicates and explain which detail would be lost by removing either.",
  ],
  [
    /\b(?:shorten (?:links|urls)|(?:url|link) shortener|link tracking)\b/,
    "dubinc/dub.link",
    "Short links and attribution",
    "Create one short link and show its destination.",
    "Preview where a link leads and show when it expires before a visitor follows it.",
  ],
  [
    /\b(?:api (?:testing|client|tester)|test (?:rest )?apis)\b/,
    "hoppscotch/hoppscotch",
    "API testing",
    "Run one request against a test endpoint and inspect the result.",
    "Replay a previous response to explain what changed after a breaking update.",
  ],
];
export const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

type Example = { repo: string; description: string; overlap: string; origin: "library" | "search" };
export function references(idea: string) {
  const text = normalize(idea);
  const found = library
    .filter(([pattern]) => pattern.test(text))
    .sort(([a], [b]) => text.search(a) - text.search(b));
  const examples: Example[] = found
    .slice(0, 3)
    .map(([pattern, repo, description]) => ({
      repo,
      description,
      overlap: text.match(pattern)![0],
      origin: "library",
    }));
  return { examples, core: found[0]?.[3], angle: found[0]?.[4], size: library.length };
}

const common = new Set(
  "with from have that this which build using based smart powered platform mobile tool system user users project application website solution react python nextjs nodejs javascript software create help make simple assistant management tracker open source online learning machine".split(
    " ",
  ),
);
const terms = (s: string) => [
  ...new Set(
    normalize(s)
      .split(" ")
      .filter((w) => w.length >= 4 && !common.has(w))
      .map((w) => w.replace(/s$/, "")),
  ),
];

export async function comparePublic(idea: string, keywords: string) {
  const local = references(idea);
  const examples = local.examples;
  let search: "off" | "checked" | "unavailable" = "off";
  if (keywords) {
    try {
      const url = new URL("https://api.github.com/search/repositories");
      url.searchParams.set("q", keywords + " in:name,description fork:false archived:false stars:>=1");
      url.searchParams.set("per_page", "12");
      const response = await fetch(url, {
        headers: { Accept: "application/vnd.github+json", "User-Agent": "HackTrack-Idea-Check" },
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw Error();
      const data = (await response.json()) as { items: unknown[]; incomplete_results: boolean };
      if (!Array.isArray(data.items) || data.incomplete_results) throw Error();
      const query = terms(idea);
      const seen = new Set(examples.map((e) => e.repo.toLowerCase()));
      const more: Example[] = [];
      for (const item of data.items.slice(0, 12)) {
        const {
          full_name: repo,
          description,
          fork,
          archived,
          private: restricted,
        } = item as Record<string, unknown>;
        if (
          fork ||
          archived ||
          restricted ||
          typeof repo !== "string" ||
          !/^[a-z\d][a-z\d-]{0,38}\/[\w.-]{1,100}$/i.test(repo) ||
          /\/\.{1,2}$/.test(repo) ||
          typeof description !== "string" ||
          seen.has(repo.toLowerCase())
        )
          continue;
        const words = terms(repo.split("/")[1] + " " + description.slice(0, 260));
        const shared = query.filter((t) => words.includes(t));
        if (shared.length < 2 || !terms(keywords).some((t) => shared.includes(t))) continue;
        seen.add(repo.toLowerCase());
        more.push({
          repo,
          description: description.slice(0, 200),
          overlap: shared.slice(0, 4).join(", "),
          origin: "search",
        });
      }
      examples.push(
        ...more.sort((a, b) => b.overlap.split(",").length - a.overlap.split(",").length).slice(0, 3),
      );
      search = "checked";
    } catch {
      search = "unavailable";
    }
  }
  return { ...local, search };
}
