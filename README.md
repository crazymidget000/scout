# Scout

Scout is a local web app for resume-informed job discovery and application tracking. It connects public employer boards, compares reviewed profile evidence with detected JD requirements, and labels missing sponsorship information.

The interface uses a green, cool-gray and charcoal palette with locally served Manrope fonts. Font files and their SIL Open Font License are in `public/fonts/`; no external font requests are required. The December 3 visual refinement adapts the typography-led direction of the user's EliseAI careers reference. Browser visual QA remains outstanding; restart the local server after this update so the new font routes are available.

## Run locally on Windows

Use Node.js 22.13 or newer. In PowerShell, run:

```powershell
npm.cmd install
Copy-Item .env.example .env   # skip if .env already exists
```

**Add your own OpenRouter API key.** Open `.env` and set `OPENROUTER_API_KEY=` to a key from [openrouter.ai](https://openrouter.ai/keys). The repository does not include a key, and AI requests are billed to the account that owns the key. Without a key, Scout still starts and lists public jobs, but AI resume drafting and match scoring show a "key is not configured" message. See [Secrets and development](#secrets-and-development) for details.

```powershell
npm.cmd start
```

Open http://127.0.0.1:3000. Use this same address each time because browser storage is scoped to the address. Stop the server with Ctrl+C. Restart it after backend changes.

```powershell
npm.cmd test
node scripts/refresh-jobs.mjs
```

The refresh command contacts the configured employer APIs and writes only public job data to the ignored `.data/` directory. Public board ingestion needs no API key; AI and optional email delivery require their own server-side configuration.


## Evidence-based match scoring (December 7)

Candidate retrieval now uses job-function title aliases and responsibility phrases before career-level fit and resume word overlap. It does not use the old qualification percentage to choose the first 25. Current function families cover finance, strategy, data analytics, AI/ML, software, product management, marketing and sales; other roles retain title matching. This is bounded rule-based retrieval, not full semantic search. Unreviewed results keep this retrieval order, and selecting Find my matches again reviews the next uncached batch. Completed evidence scores sort globally within the retrieved pool.

The current UI uses scoreMode=evidence. AI first extracts requirements from the full JD without receiving the resume. A second AI request reviews the fixed requirements against numbered, reviewed profile evidence. Source references and completeness are validated before deterministic code calculates experience 40%, industry/domain 30%, education 20%, skills 10%. Absent categories are excluded, unknown evidence earns zero, and failed reviews remain unscored. Explicitly preferred and general soft criteria remain visible without adding points. The main score and qualification panels now use the same review. The old rule score is only an internal retrieval heuristic, never the displayed match score in this mode.

For tenure, code checks the stated JD minimum and cited numeric duration or dated intervals, merges overlaps, and enforces the shortfall rule. Reviewed total tenure alone cannot establish relevant tenure. Source-valid quotations do not prove the AI's semantic interpretation: role boundaries, alternatives and missing requirements still need manual evaluation.

A search checks up to 25 additional candidates in batches of five. Completed reviews sort globally before pagination. At a positive threshold, unchecked jobs remain in the review queue even though they are not displayed as matches. Completing a batch refreshes the global results without automatically launching another 25-job cycle. Cache keys include the reviewed evidence and full JD, expire after one hour and reset on server restart. The existing 20-request/hour budget remains: uncached JD extraction plus profile review uses two requests per batch. The full catalog is not AI-scored at once.

Email preview and delivery now score a bounded shortlist of up to 25 jobs with the same evidence matcher and threshold. Preview therefore consumes AI credits. Incomplete reviews prevent delivery instead of falling back to rule percentages. Keep the local server running for scheduled mail. Mail provider setup and actual inbox delivery remain unverified.

Verification: the new automated cases cover cited evidence, numeric tenure bounds, missing evidence, cache invalidation, partial skill support and global API ordering. A live synthetic three-year investment banking profile completed the DashPass review and received full tenure credit. This was a synthetic check, not verification of the user's actual profile. Earlier live responses failed validation and stayed unscored. The model can still omit or misclassify requirements; no recommendation-accuracy claim follows from this smoke test.

The earlier implementation notes below describe historical versions and do not override this workflow.

## Global relevance and local email updates (December 6)

All matching candidates are scored and sorted before pagination. The optional minimum-relevance filter is applied to the entire result set. The sidebar defaults to relevance ordering; optional AI only breaks relevance ties within the original first ten, so lower relevance never moves above higher relevance. Scores may still be low on later pages: use the minimum filter to exclude them. Refreshing the source catalog or changing the profile can change the order.

The requirements-v2 match score evaluates recognized JD requirements, with experience 40%, industry/domain 30%, education 20% and required skills 10%. Categories with no recognized required criteria are excluded and the remaining weights normalized. Within a category, recognized requirements count equally. Missing candidate evidence earns zero; no recognized categories means Unscored. This can yield a high score on a sparse JD, so always inspect qualification evidence. Scores are conservative rule estimates, not validated suitability probabilities.

Relevant tenure receives full credit at or above the requirement, proportional credit for smaller shortfalls, and zero if the shortfall exceeds two years or candidate tenure is below half the requirement. Total tenure is only an upper bound for specialized experience. The parser uses explicit relevant durations or dated entries with month precision and merges overlapping intervals; it does not add potentially overlapping declared durations. Unrecognized dates or relevance remain unknown. Title seniority is no longer a penalty, and title match contributes no points.

December 6 fix: when a resume line names the required domain (for example a "Corporate Finance Associate" title) but its dates sit on a neighboring line, the nearest date range within two lines is attached to that entry. Dates further away are not borrowed. Within the skills category, each JD requirement counts once: skills named in the same bullet are averaged, and bullet markers no longer create duplicate checks.

Industry/domain uses a finite vocabulary with evidence from reviewed text; unfamiliar industry language remains a review limitation. Degree comparison checks reviewed completion level and, where recognized, field of study; an unverified alternative experience path stays unknown. Listed skills receive partial credit unless usage evidence is recognized. Neither this rule estimate nor the separate AI interpretations prove eligibility.

Cards display one plain number, such as 75. Per-card relevance explanations were removed; gap highlights and qualification checks remain. The scoring explanation is a collapsed footer at the bottom of the page. AI qualification coverage is no longer displayed as a second percentage; its per-criterion checks and quotations remain available. Matching and email thresholds use the same requirements-v2 score. AI checks do not silently change page order. This implementation does not claim full semantic scoring or validation of the new weights.

### Email setup and usage

Email updates supports daily (24 hours), every three days (72 hours), and weekly (168 hours), starting from when settings are saved. The threshold is **Relevance**, not AI qualification coverage. Only verified-open catalog jobs at or above the threshold are included, up to ten per digest. Previously accepted job IDs are excluded; no qualifying new jobs means no email. This is a single-user, single-server local scheduler, not cloud scheduling.

1. Configure a Resend account and a permitted/verified sender, following the [official send-email documentation](https://resend.com/docs/api-reference/emails/send-email). Set RESEND_API_KEY and SCOUT_EMAIL_FROM in the ignored local .env file. SCOUT_EMAIL_TO is an optional default recipient. Never put these values in frontend code or Git.
2. Restart with npm.cmd start. In Discover, open **Email updates**, enter your email, frequency and threshold, and consent to storing a reviewed profile snapshot on this computer. Save the subscription. Saving does not immediately send.
3. **Preview digest** shows up to ten matches from the cached catalog. **Send digest now** refreshes sources and attempts a real send; it consumes email-provider quota. It says "accepted" only after the provider returns a receipt, which is not confirmation of inbox delivery.
4. Keep the computer awake and Scout running. The scheduler checks due subscriptions every minute; after downtime, it checks once on restart instead of sending a backlog of missed intervals. A sender/API key is required even though the recipient is an Outlook address.
5. **Pause** stops future delivery. Save again to resume or update the stored profile after changing it. **Delete subscription** clears its profile, recipient and sent-job history from the subscription file. Clear workspace also clears the subscription. The optional default recipient in .env is a separate setting.

Digests use the saved roles, location and sponsorship preferences. Search text, employer dropdown, saved jobs and dismissed jobs are not subscription filters. The provider receives only the recipient and digest (public job titles, employers, relevance scores and application links), not resume text. The local subscription file contains the reviewed profile in plaintext, is ignored by Git and is not served as a web asset; this remains a private loopback app. Do not expose it publicly.

Delivery attempts persist their payload and idempotency key before sending. Failed/uncertain requests reuse that payload on retry; retries older than 23 hours stop for review because provider idempotency expires after 24 hours. Check the provider receipt before deleting an uncertain subscription and creating another, to avoid a duplicate. No live email has been sent or inbox delivery verified during implementation; tests use mocked delivery and synthetic recipients.

## Resume workflow

1. Open Resume and choose a PDF of up to 10 MB and 20 pages.
2. PDF.js reads text in your browser. Select **Extract details with AI** to send that text through OpenRouter and draft structured work experience and education with evidence quotations. Local skill suggestions remain available without AI.
3. Review and correct the text, work experience and education, then enter desired roles and optional location. Confirm total tenure and completed degree level yourself. AI does not save or apply the draft automatically. Use **Review saved resume with AI** to revisit an existing upload.
4. Confirm before using the profile for matching. A new upload does not replace the existing profile until confirmation.

The original PDF and reviewed profile are stored in this browser's IndexedDB. Reviewed resume text and profile fields are sent to the local loopback server for requirements comparison, without server-side profile persistence unless you explicitly enable email updates. Email updates store a reviewed profile snapshot and recipient locally in the ignored .data/subscription.json file; the PDF is never stored by the server. The PDF stays in the browser. Visible job cards automatically send the confirmed profile and recognized basic-qualification bullets through OpenRouter to a model provider. Resume extraction and optional shortlist ranking also send the relevant text. Basic email, phone and web-link patterns are redacted before sending, but names, organizations and other identifying information may remain. Requests require providers declaring no collection and zero data retention; this is a routing policy, not an independent guarantee. Scanned PDFs have no OCR fallback; applicants can correct the text manually after uploading. Password-protected PDFs must be unlocked before use. Some unusual PDF fonts/layouts can affect extraction.

Use Resume to download the saved PDF, replace it, or clear this browser's Scout data. Clearing data requires confirmation and removes the local resume, profile, tracker, and dismissal history. This is a single-user local workspace, not an authenticated service. Data does not synchronize across browsers or devices. Do not expose this server publicly.

## Live jobs and source coverage

- Greenhouse, Lever and Ashby adapters connect a configurable employer list in `src/sources.mjs`.
- The Sources page shows each board's status, opening count, public endpoint, last successful check, and errors. It can add more employer board IDs, up to 100 boards in this local version.
- Employers may move platforms or retire their board addresses. Failed boards remain visible; a configured board is not proof of active coverage.
- The list includes international roles and many seniority levels. Search and location preferences narrow the feed. Location matching is currently literal text matching; geographic aliases and remote eligibility need further work.
- Jobs refresh on demand and when a request finds the cache older than 24 hours. With an existing snapshot, search returns the last-checked listings immediately and refreshes sources in the background, with a visible refresh notice. Use Find my matches again after refresh to load the updated snapshot. An initial empty workspace still waits for its first ingestion. This requires the local app to be running and used; regular discovery has no unattended scheduler. Optional email subscriptions refresh sources when a digest is due while the local server is running.
- Requests run with four concurrent fetches, per-request timeouts, and a one-minute manual refresh cooldown.
- Failed boards retain previously checked jobs for up to seven days, labeled status unverified. Successful refreshes remove absent postings. Saved records are retained and labeled closed or unverified when checked.
- Deduplication uses employer identity and application URL, preserves requisition query parameters, and ignores common tracking parameters. Similar titles alone are never merged. Different URLs for the same opening may still require review.
- Original employer/ATS application links open separately and never mark an application as submitted. No auto-apply.
- Missing salary and posting dates are explicitly unknown. A source update timestamp is not presented as a posting date.
- Sponsorship classification is conservative and rule-based. Explicit negative statements show their evidence. Ambiguous or positive conditional language remains unknown in this baseline; applicants should verify the full posting.

Public API documentation: [Greenhouse](https://docs.greenhouse.io/job-board.html), [Lever](https://github.com/lever/postings-api). PDF extraction: [Mozilla PDF.js](https://mozilla.github.io/pdf.js/getting_started/).

## Matching and tracking

Search sorts all filtered candidates by the same rule-based relevance score before pagination. Optional AI only breaks equal-score ties in the first ten candidates. Qualification checks show batch progress separately and never reorder an individual page. Saved-job status reconciliation runs when opening My tracker, rather than blocking the initial discovery results. The catalog snapshot is reused between requests and invalidated on source refresh/addition; a cold server still loads and normalizes the disk cache once.

Filing-history checks do not use the language model. A page-level check runs up to two employers concurrently, shows partial progress and applies employer/title-specific evidence directly to visible cards. It no longer reruns job search or AI ranking when finished. Each employer can still require up to three sequential remote requests, and source/network latency remains. The configured model affects AI ordering and qualification checks, not the H-1B source. No model change was made for this optimization.

The corner score now shows rule-based Relevance (see below). AI qualification checks separately show evidence for hard basic qualifications without displaying a second score. Every recognized qualification bullet is checked against the reviewed resume, work history and education. Supported = 1, partial = 0.5, unknown or gap = 0; hard bullets have equal weight. Soft skills and preferred qualifications are excluded. Unknown is not proof of a missing qualification. No recognized section, unavailable AI, or invalid output means no score. The score is not eligibility or hiring probability. Standalone skills inputs and the optional per-card AI review button have been removed. Explicit mandatory technical qualifications in the JD can still be checked against resume evidence.

Desired roles filter titles before ranking. Finance / financial and FP&A title variants are normalized. **Explore related roles** now supports curated directions across AI/ML, data, software, product/project management, finance, marketing, sales/customer success, design, operations/strategy, HR, security/cloud, and healthcare/life sciences. Common Chinese field terms are also recognized. These are finite, local suggestions, not personalized AI career advice or an exhaustive occupation directory. For example, `AI` offers Machine Learning Engineer, AI Engineer, Applied Scientist, AI Product Manager and Research Engineer, each with an explanation. Review the explanation, choose **Add role**, then **Find my matches** to save and apply the updated role list. **Remove role** or editing the list removes that direction on the next search. Leaving a suggestion unselected ignores it. Suggestions do not establish qualifications. The legacy broad adjacent-role setting no longer expands searches. Desired roles still use title-token matching, with comma-separated alternatives supported. No related titles means no results, rather than silently showing unrelated roles. Saved jobs stay accessible when preferences change.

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

### When a qualification score is unavailable

Cards distinguish **Checking**, **Paused**, **Retry**, and **Unscored** from a numeric score. A pause is not evidence of poor fit. The actual cause is retained on affected cards: local hourly budget, two requests already running, provider rate limiting, key/credits/permissions, connectivity, or invalid output. Where known, the retry time is shown. **Retry unchecked jobs** retries unfinished checks in the current view without reranking the shortlist or discarding completed scores. Find my matches also respects known cooldowns. Missing requirements can legitimately remain unscored.

Simultaneous qualification requests share in-flight checks for the same job/profile, and changing only search preferences does not discard qualification evidence for unchanged resume fields. The 20-attempt/hour limit remains in place; it has not been raised to hide failures. Account balance and provider outages still require their actual cause to be resolved. A synthetic live qualification smoke check succeeded on December 3, 2026 (one job, two hard criteria, 50% evidence coverage); this verifies that request only, not the entire catalog or earlier failures.

Evaluation of AI versus baseline matching, broader semantic candidate retrieval, Google/email sign-in, cloud persistence, explicit feedback learning, production notification delivery while the computer is off, and detailed experience/salary filters remain future work. Local email digests are implemented but require mail-provider configuration and a real delivery check. AI reranks a limited candidate shortlist and can review individual roles; it does not semantically rank the full live catalog.

### Jobs found elsewhere

Open **My tracker → Add a job from another site**. Enter a title, company and HTTPS link, plus optional notes and an application status. Entries persist in this browser alongside catalog jobs, even without a resume. Duplicate exact links (ignoring fragments) are rejected; different tracking URLs may still refer to the same opening. Statuses and notes are editable; entries can be removed.

These jobs are labeled **Added by you**. Scout does not fetch their links, assess their qualifications, check filing history, or verify availability/sponsorship. Opening a link does not change application status. Automatic catalog qualification checks also skip closed or unverified saved postings until they are verified open again.

## Coursework

Presentation materials: December 7, 2026. Showcase and reproducible code: December 11, 2026. Evaluation target: 100 to 300 postings and 3 to 5 synthetic or consented profiles; compare top-10 relevance and explanation grounding. Do not measure time saved. Maintain the timesheet separately. The human-only debrief must be written by Allison without AI assistance.

### Reproducible evaluation preparation

`evaluation/dataset.json` freezes 150 public cached postings, sampled deterministically across five title groups (30 each). `evaluation/profiles.json` contains five explicitly synthetic profiles. `evaluation/annotations.json` has 750 unjudged profile/job pairs and the relevance rubric. The snapshot preserves original check times and source links; these are historical listings, not a new live availability check. It is a bounded convenience sample, not a representative labor-market benchmark.

Run the offline comparison without an API key:

```powershell
node scripts/evaluate.mjs
```

Each run writes a new JSON file under `evaluation/runs/`. It records the keyword baseline and current Scout rule rankings. Complete relevance labels from 0 to 3 with reasons before interpreting metrics; `null` is unjudged and metrics remain pending until the whole profile's pool is labeled. Precision@10 uses a fixed denominator of 10, so returning fewer than 10 candidates is visible. nDCG@10 uses the fully judged pool for its ideal ordering. The initial offline run returned 10/10/9/10/3 rule candidates for finance/AI/data/product/marketing respectively; this is a candidate-count observation, not a quality score.

The optional LLM condition uses only synthetic profile text and public snapshot JDs, consumes credits, and makes up to five ranking requests:

```powershell
node --env-file-if-exists=.env scripts/evaluate.mjs --ai
```

This condition has not been run as part of the initial offline evaluation. It reorders the same rule top ten, so Precision@10 cannot improve relative to that shortlist; order-sensitive nDCG can change. The frontend no longer applies page-level qualification sorting. This runner's optional AI condition still measures raw shortlist reranking, whereas the application now uses AI only to break relevance ties; do not report that condition as an evaluation of the current complete UI ordering. Review stored explanations and quotations manually and record grounding findings separately; the runner leaves `humanGroundingReview` unset. No AI-vs-baseline quality conclusion is established yet.

`node scripts/prepare-evaluation.mjs` creates the snapshot from an existing `.data/catalog.json` only when no snapshot exists. It refuses to overwrite the frozen dataset. Keep the supplied snapshot for reproduction; intentionally archive it before constructing a new study.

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

The compact layout revision reduces headline size, card padding, sidebar spacing and JD line spacing while retaining Manrope and the green/gray/charcoal palette. The JD formatter now attaches standalone bullet markers to the following text and groups adjacent items, including legacy cached descriptions. Verified against the cached Verkada capital-markets posting reported in the screenshot; empty list items are no longer produced. Source HTML continues to render as text rather than executable markup.

Cards show at most two qualification highlights, with complete explanations and quotes behind a disclosure. Filters and source-connection errors are collapsed by default. The green/gray palette remains, with a smaller editorial header, lighter cards, compact navigation and quieter metadata. Missing logos use a consistent company-initial fallback. The icon fetcher now checks official-site icon declarations and Apple touch icons, not just /favicon.ico.

Repaired HubSpot (hubspotjobs) and Ro (Lever), and added the documented [Ashby public posting API](https://developers.ashbyhq.com/docs/public-job-posting-api) for Plaid and Notion. Unlisted Ashby jobs are excluded. Other broken feeds retain honest status and cached-job warnings under Connections need attention; no successful connection is assumed.

Incomplete qualification responses no longer discard successful jobs. A bounded retry covers only missing or invalid jobs; unresolved checks have no score and are not cached as successes. The browser distinguishes failed checks from jobs not yet checked.


Role filtering now checks commercial occupation intent before matching title terms. For example, Account Executive, AI Sales does not qualify for the target AI, and Account Executive, Financial Services does not qualify for finance. Selecting Account Executive or a matching sales direction explicitly still permits those jobs. This finite occupation guard is not a complete semantic role classifier; titles with unfamiliar wording may still need review. The guard is shared by discovery and email digests, while saved tracker entries remain accessible.
