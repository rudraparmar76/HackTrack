export async function readRepository(raw: string, token: string, signal: AbortSignal) {
  const match = /^(?:https:\/\/github\.com\/)?([a-z0-9-]{1,39})\/([a-z0-9._-]{1,105})\/?$/i.exec(raw.trim());
  const repo = match?.[2].replace(/\.git$/i, "");
  if (!match || !repo || repo === "." || repo === ".." || repo.length > 100)
    throw Error("Enter owner/repository or its GitHub URL.");
  if (token && !/^github_pat_[a-zA-Z0-9_]{20,200}$/.test(token))
    throw Error("Use a fine-grained token limited to the selected repository.");
  const name = match[1] + "/" + repo;
  const response = await fetch("https://api.github.com/repos/" + name, {
    headers: {
      Accept: "application/vnd.github+json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (!response.ok)
    throw Error(
      response.status === 404
        ? "Repository not found. Check its name and your access."
        : "GitHub could not read this repository. Check permissions or try later.",
    );
  const data = await response.json();
  if (data.full_name?.toLowerCase() !== name.toLowerCase())
    throw Error("Check the current GitHub repository name.");
  const isPublic = data.private === false && data.visibility === "public";
  return {
    title: repo.replace(/[-_]/g, " "),
    solution: typeof data.description === "string" ? data.description.slice(0, 900) : "",
    stack: typeof data.language === "string" ? data.language : "",
    repository: isPublic ? "https://github.com/" + name : "",
    private: !isPublic,
  };
}
