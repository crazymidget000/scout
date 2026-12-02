# Scout

Scout is a local web app for resume-informed job discovery and application tracking. It connects public employer boards, compares reviewed profile evidence with detected JD requirements, and labels missing sponsorship information.

## Run locally on Windows

Use Node.js 22.13 or newer. In PowerShell, run:

```powershell
npm.cmd install
npm.cmd start
```

Open http://127.0.0.1:3000. Use this same address each time because browser storage is scoped to the address. Stop the server with Ctrl+C. Restart it after backend changes.

```powershell
npm.cmd test
node scripts/refresh-jobs.mjs
```

The refresh command contacts the configured employer APIs and writes only public job data to the ignored `.data/` directory. No API key is needed for current features.

## Resume workflow

1. Open Resume and choose a PDF of up to 10 MB and 20 pages.
2. PDF.js reads text in your browser. Select **Extract details with AI** to send that text through OpenRouter and draft structured work experience and education with evidence quotations. Local skill suggestions remain available without AI.
3. Review and correct the text, work experience and education, then enter desired roles and optional location. Confirm total tenure and completed degree level yourself. AI does not save or apply the draft automatically. Use **Review saved resume with AI** to revisit an existing upload.
4. Confirm before using the profile for matching. A new upload does not replace the existing profile until confirmation.

The original PDF and reviewed profile are stored in this browser's IndexedDB. Reviewed resume text and profile fields are sent to the local loopback server for requirements comparison, without server-side profile persistence. The PDF stays in the browser. Visible job cards automatically send the confirmed profile and recognized basic-qualification bullets through OpenRouter to a model provider. Resume extraction and optional shortlist ranking also send the relevant text. Basic email, phone and web-link patterns are redacted before sending, but names, organizations and other identifying information may remain. Requests require providers declaring no collection and zero data retention; this is a routing policy, not an independent guarantee. Scanned PDFs have no OCR fallback; applicants can correct the text manually after uploading. Password-protected PDFs must be unlocked before use. Some unusual PDF fonts/layouts can affect extraction.

Use Resume to download the saved PDF, replace it, or clear this browser's Scout data. Clearing data requires confirmation and removes the local resume, profile, tracker, and dismissal history. This is a single-user local workspace, not an authenticated service. Data does not synchronize across browsers or devices. Do not expose this server publicly.

## Live jobs and source coverage

- Greenhouse, Lever and Ashby adapters connect a configurable employer list in `src/sources.mjs`.
- The Sources page shows each board's status, opening count, public endpoint, last successful check, and errors. It can add more employer board IDs, up to 100 boards in this local version.
- Employers may move platforms or retire their board addresses. Failed boards remain visible; a configured board is not proof of active coverage.
- The list includes international roles and many seniority levels. Search and location preferences narrow the feed. Location matching is currently literal text matching; geographic aliases and remote eligibility need further work.
- Jobs refresh on demand and when a request finds the cache older than 24 hours. This requires the local app to be running and used; there is no unattended scheduler.
- Requests run with four concurrent fetches, per-request timeouts, and a one-minute manual refresh cooldown.
- Failed boards retain previously checked jobs for up to seven days, labeled status unverified. Successful refreshes remove absent postings. Saved records are retained and labeled closed or unverified when checked.
- Deduplication uses employer identity and application URL, preserves requisition query parameters, and ignores common tracking parameters. Similar titles alone are never merged. Different URLs for the same opening may still require review.
- Original employer/ATS application links open separately and never mark an application as submitted. No auto-apply.
- Missing salary and posting dates are explicitly unknown. A source update timestamp is not presented as a posting date.
- Sponsorship classification is conservative and rule-based. Explicit negative statements show their evidence. Ambiguous or positive conditional language remains unknown in this baseline; applicants should verify the full posting.

Public API documentation: [Greenhouse](https://docs.greenhouse.io/job-board.html), [Lever](https://github.com/lever/postings-api). PDF extraction: [Mozilla PDF.js](https://mozilla.github.io/pdf.js/getting_started/).

## Matching and tracking

The corner score shows AI evidence coverage of hard basic qualifications. Every recognized qualification bullet is checked against the reviewed resume, work history and education. Supported = 1, partial = 0.5, unknown or gap = 0; hard bullets have equal weight. Soft skills and preferred qualifications are excluded. Unknown is not proof of a missing qualification. No recognized section, unavailable AI, or invalid output means no score. The score is not eligibility or hiring probability. Standalone skills inputs and the optional per-card AI review button have been removed. Explicit mandatory technical qualifications in the JD can still be checked against resume evidence.

Desired roles now filter titles before ranking. Finance / financial and FP&A title variants are normalized. Optional adjacent finance roles are included by default; turn the checkbox off to narrow the list. Other desired roles use title-token matching, with comma-separated alternatives supported. No related titles means no results, rather than silently showing unrelated roles. Saved jobs stay accessible when preferences change.

Choose **AI ranking of top 10 related candidates** under Result order, then select **Update matches**. Scout first applies employer, keyword, sponsorship and location filters, retrieves related titles, and orders the pool using title relevance, reviewed experience, explicit tenure shortfalls, and relevant finance-domain evidence. Roles with senior titles are demoted for applicants who confirm fewer than three years of experience. AI reranks only the first 10 candidates against the reviewed profile; remaining jobs retain baseline order. The per-card AI rank includes an explanation and source quotations selected by validated sentence indices. AI reads at most 9,000 characters of each candidate JD. This limited shortlist is not a full-catalog semantic ranking, and may omit better candidates.

AI shortlist results are cached in server memory for reuse for one hour, bounded to 20 entries. Changed profiles or candidate content invalidate reuse. Nothing is written to disk. Restarting clears the cache. Duplicate simultaneous requests share one provider call. Failed or invalid results explicitly fall back to the baseline and are not cached. Pages and unchanged queries reuse the same order. AI shortlist ordering is selected by default when configured. Each visible card automatically checks its qualification bullets in batches of up to five jobs. When that page finishes, its jobs are sorted by qualification-evidence score. This is page-level ordering, not a claim that every catalog job has received an AI review. New batches stop after a request error or when the view/profile changes.

The discovery feed supports employer/keyword filters and pages of 25 results. No-sponsorship jobs are visible by default. Location must-have filters retain unknown locations. Saving, statuses, notes, and dismissals persist in browser storage. Dismissal can be undone and does not modify ranking. Saved records remain accessible across filters and pages.

## Secrets and development

`.env.example` contains a blank key and a default model. Scout reads `OPENROUTER_API_KEY` and optional `OPENROUTER_MODEL` from local `.env`, which is excluded from Git. A blank model uses `openai/gpt-4.1-mini`. Do not put keys in browser JavaScript or commit resumes. Runtime files, uploads, logs, dependencies, and `.trash/` are ignored.

AI qualification requests run automatically for displayed jobs after a profile has been confirmed. Extraction and optional shortlist ranking run when selected, with a 60-second timeout, two concurrent requests maximum and 20 attempts per hour per server process. An incomplete qualification batch receives at most one additional request for only the missing or invalid jobs. Successful jobs are preserved. Provider/network failures are not automatically retried. API usage consumes credits. Qualification checks remain in page memory and a server-memory cache of up to 150 job/profile combinations, reused for one hour. Changed profile evidence or posting text invalidates reuse. No qualification cache is written to disk. Shortlist ordering and its evidence are temporarily cached in server memory; saved job snapshots may contain ranking evidence in local browser storage. Extracted fields are saved to browser storage only after review and confirmation.

`node --env-file-if-exists=.env scripts/check-openrouter.mjs` makes two small live requests with invented data to check extraction and comparison. It prints counts and model names only. Regular `npm.cmd test` uses mocked AI requests and never needs a key or consumes credits. Provider errors are sanitized, and invalid or ungrounded response quotes are rejected or marked for review. Exact quote checking cannot guarantee the AI interpretation is correct.

Integration references: [OpenRouter requests](https://learn.openrouter.ai/courses/first-request/make-a-request), [provider privacy routing](https://openrouter.ai/docs/guides/routing/provider-selection), and [GPT-4.1 Mini](https://openrouter.ai/openai/gpt-4.1-mini).

The server binds only to 127.0.0.1, limits served files, requires same-origin JSON mutation requests, and rejects non-local host headers. It is not production authentication or a deployment security review. Tests cover filtering, evidence, URL safety, source validation, deduplication, failure/expiration behavior, and HTTP routes. Browser visual/end-to-end verification may require manual testing when the browser automation host is unavailable.

## Remaining work

Evaluation of AI versus baseline matching, broader semantic candidate retrieval, Google/email sign-in, cloud persistence, explicit feedback learning, external-job entry, notification delivery, and detailed experience/salary filters remain future work. AI reranks a limited candidate shortlist and can review individual roles; it does not semantically rank the full live catalog.

## Coursework

Presentation materials: December 7, 2026. Showcase and reproducible code: December 11, 2026. Evaluation target: 100 to 300 postings and 3 to 5 synthetic or consented profiles; compare top-10 relevance and explanation grounding. Do not measure time saved. Maintain the timesheet separately. The human-only debrief must be written by Allison without AI assistance.

Drafted with assistance from Codex (OpenAI), under the direction of Allison.

## Salary, experience, posting layout and employer icons

Salary extraction now reads explicit compensation ranges and rates in the JD as well as structured API fields. Cards retain source wording and expose additional ranges, currencies, and units when stated. This deterministic extractor can still miss unusual formats; absence of an extracted value does not prove the employer omitted compensation.

Applicants can enter and review total years of work experience and completed education in Resume or Your search. Match evidence quotes numeric JD requirements and compares the stated figures. AI checks relevant tenure and industry experience, respects alternative qualifications, and leaves unsupported claims as needing review. Total tenure is not assumed to equal specialized tenure. These checks do not automatically exclude jobs.

Employer descriptions retain paragraphs and lists and are rendered through text nodes, not executable source HTML. Official-site icons are cached locally by `node scripts/fetch-employer-icons.mjs`; unavailable icons use initials. No applicant information is sent to a logo provider.

## Historical H-1B evidence

Current sponsorship status comes from the posting. Historical LCA data is a separate evidence panel and never changes unknown sponsorship to confirmed sponsorship. It matches normalized legal-employer names exactly, then compares job-title words conservatively. Subsidiaries, alternate names, and related roles with different titles may be missed. LCA certifications are not visa approvals, hires, or guarantees for a current opening.

The official DOL FY2025 disclosure download returned HTTP 403 during development. Direct official-file import remains available. Scout now also supports on-demand public search lookups at h1bdata.info, which indexes DOL LCA disclosures. Real DoorDash history has been checked and cached. Unit tests continue to use synthetic records.

To enable history using an official export:

1. Download the LCA disclosure workbook from https://www.dol.gov/agencies/eta/foreign-labor/performance and export its disclosure worksheet as UTF-8 CSV, preserving the column names.
2. Run `node scripts/import-h1b.mjs "C:/path/to/official-lca-export.csv" FY2025` (use the actual file's fiscal year, optionally such as FY2026_Q3).
3. Restart Scout or wait one minute for the local history cache to reload, then update matches.

The official-file importer keeps all disclosed H-1B case statuses, including denied and withdrawn records, deduplicates case IDs, and stores employer/title/status/SOC aggregates plus example case IDs in ignored `.data/h1b-history.json`. Withdrawal status is displayed. Dataset period and import date are shown; lack of a match is explicitly inconclusive. Do not substitute invented records or describe these aggregates as current sponsorship verification.


## Public filing-history lookups and revised card layout

For postings without an explicit sponsorship statement, the card now shows a history-specific badge instead of a generic sponsorship-unknown badge. Only matched records produce "Similar-role LCA filings found". Employer-only matches and unchecked history have different labels. A visible note still says that the JD does not confirm sponsorship. Explicit no-sponsorship statements retain priority.

History panels and checks are available on every role, including postings with explicit sponsorship statements. Use "Check h1bdata.info" inside the evidence panel, or "Check this page's filing history" to check distinct employers on the current results page. Cached employer records are reused for all that employer's roles. History never overrides an explicit no-sponsorship statement. This is a website lookup, not a documented API or an AI decision. The website published an unrestricted robots.txt at implementation time. Requests are limited to two concurrent employer checks, up to three exact-name variants (brand name, Inc, LLC), with a 24-hour per-employer cache. The lookup sends public employer names only. Subsidiaries with different names can be missed.

The parser verifies the table columns, retains case IDs and dates, and deduplicates case IDs across search names. Matching uses normalized employer names and similar title words, not a verified equivalence of teams, seniority, or openings. The search table does not provide visa class or case status, so these are not inferred. The badge deliberately says LCA filings. Original source and record links let applicants inspect the evidence.

`node scripts/check-h1bdata.mjs "DoorDash" "Associate, Finance & Strategy - DashPass"` can verify a specific public employer/title and cache its index. Existing cached history is also shown automatically in subsequent results.

The repeated JD introduction has moved into the expandable posting. A shared, tested formatter distinguishes headings, paragraphs, and actual bullet lines. It fixes the prior browser bug that interpreted ordinary lines as bullets.

`node --env-file-if-exists=.env scripts/check-ai-ranking.mjs` runs one live shortlist test with invented jobs and an invented profile. Regular tests cover title relevance, hard filters, cache invalidation, invalid AI output and fallback behavior without paid requests.

Automatic qualification checks recognize common basic/minimum qualification heading variants, including Required Skills and Experience and Who You Are. Unfamiliar headings fall back to explicit degree and experience requirement sentences outside preferred sections. Postings without explicit recognized criteria remain unassessed. Up to 25 bullets per job are checked by AI; extra bullets remain unknown in the denominator. Evidence is selected using validated profile-sentence indices. This ensures quotations come from the profile, but does not validate the AI interpretation. Requests remain subject to the 20-attempt hourly limit. `node --env-file-if-exists=.env scripts/check-qualifications.mjs` runs one synthetic live scoring check.

Navigation is now compact and sticky, with a solid background above job cards and horizontal overflow on narrow screens.

## Discovery usability revision

Cards show at most two qualification highlights, with complete explanations and quotes behind a disclosure. Filters and source-connection errors are collapsed by default. The green/gray palette remains, with a smaller editorial header, lighter cards, compact navigation and quieter metadata. Missing logos use a consistent company-initial fallback. The icon fetcher now checks official-site icon declarations and Apple touch icons, not just /favicon.ico.

Repaired HubSpot (hubspotjobs) and Ro (Lever), and added the documented [Ashby public posting API](https://developers.ashbyhq.com/docs/public-job-posting-api) for Plaid and Notion. Unlisted Ashby jobs are excluded. Other broken feeds retain honest status and cached-job warnings under Connections need attention; no successful connection is assumed.

Incomplete qualification responses no longer discard successful jobs. A bounded retry covers only missing or invalid jobs; unresolved checks have no score and are not cached as successes. The browser distinguishes failed checks from jobs not yet checked.
