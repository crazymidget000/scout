# Project Guidelines

## Product

Scout is a responsive web app for helping new graduates find relevant jobs and track applications. Prioritize a clear, trustworthy job-search experience: ranked openings should show a match score and a concise explanation of the match.

## MVP Scope

- Support account setup, PDF resume upload and parsing, editable profile details, and job-search preferences.
- Ingest jobs from public, permitted sources; normalize, deduplicate, and expire postings.
- Rank jobs using hard filters (such as location, sponsorship, and seniority) and fit scoring. Support saving and dismissing jobs.
- Provide an application tracker with statuses, notes, dates, and contacts, plus email reminders for deadlines and relevant new matches.
- Keep the app responsive on the web. Do not add a native mobile app, social or referral features, or full cover-letter generation unless asked.

## Product Guardrails

- Do not build auto-apply or scrape LinkedIn or Indeed. Use public APIs or other sources that permit the intended access.
- Treat resumes and profile information as sensitive; follow the project's authentication, authorization, and data-handling patterns.
- Keep AI explanations grounded in the user's profile and the job posting. Never invent qualifications or experience; make suggested resume edits optional and reviewable.
- Make dismissals informative to ranking only when the user explicitly provides a reason or feedback.

## Implementation

- Before choosing libraries, services, or architecture, inspect the existing project and follow its established stack and conventions. The brainstorming notes do not prescribe a technical stack.
- Keep features within the MVP unless the user requests broader scope. Favor clear, accessible, responsive UI.
- Use the repository's existing build, lint, and test commands. Add or update focused tests for behavior changes.
- Keep `project_brainstorming.md` as product context; update it only when the user asks to change the product plan.

## File Deletion and Recovery

- Do not permanently delete files or bypass deletion-blocking rules
  through other commands, scripts, or APIs.
- Prefer the operating system's Recycle Bin or Trash when supported.
- If that is unavailable, move files to the `.trash/` directory at
  the project root.
- Never overwrite an existing item in `.trash/`. Use a unique suffix
  when necessary.
- Report the original path and recovery location after moving a file.
- If neither option is available, stop and explain the issue.
- Keep `.trash/` out of version control and deployment artifacts.
- Do not use `.trash/` to retain real users' resumes or profile data.
  These rules apply to development files; application data requires
  a separately defined retention and deletion policy.

## Attribution

- When drafting or substantially rewriting public-facing Scout
  documentation, presentations, or other publishable project
  materials, include a concise AI-assistance credit unless I
  explicitly request otherwise.
- Default wording:
  "Drafted with assistance from Codex (OpenAI), under the direction
  of Allison."
- Do not add this credit to routine code changes, commit messages,
  internal notes, or minor copyedits.
- Do not automatically insert credits into job cards, match
  explanations, or other app interface text. Discuss an appropriate
  location for an app-level disclosure with me first.
- Follow any additional AI-disclosure requirements for coursework.