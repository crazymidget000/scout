# Scout — Project Interview Notes

## Compact layout, JD bullets and progressive loading — December 3, 2026

User supplied a screenshot of separated bullets and long gaps, and requested a denser layout and faster matching/history checks. Located the exact cached Verkada `(Sr) Associate / Manager, Corporate Finance - Capital Markets` posting: descriptions contained standalone bullet lines. Fixed ingestion and rendering, including legacy cached text; the exact sample has no empty list items. Reduced header/hero/card/sidebar spacing and JD line height.

Search now publishes baseline results before AI reranking and does not block discovery on saved-job reconciliation. Qualification batches display progress. Page H-1B checks run two employers concurrently, update title-specific evidence in place and no longer trigger a full search/AI rerank. Cached catalogs refresh in the background with an explicit notice; first ingestion still waits. Catalog snapshots are memoized between changes and concurrent cold loads share work.

Configured model was verified as the default openai/gpt-4.1-mini; no model switch. H-1B queries use h1bdata.info, not the model. Local catalog-only measurements for 12,814 records were about 4.1 s cold / 74–80 ms repeated before, versus 3.0 s cold / below 1 ms repeated after; these are one-process local snapshot timings, not end-to-end API or browser latency benchmarks. 66 automated tests passed, including orphan bullets, progressive rendering order, stale-response isolation, two-employer concurrency and background refresh. Browser visual QA and real-provider latency benchmarking remain outstanding.

## Typography and interface refinement — December 3, 2026

User requested a more polished visual treatment, retaining green/gray/black and referencing https://eliseai.com/careers. Read the reference page and public CSS; browser rendering inspection was unavailable. Replaced accumulated CSS overrides with one design system: locally served open-source Manrope regular/semibold (SIL OFL included), large sentence-case headline, clearer body/metadata hierarchy, cool gray background, forest-green actions, fine borders, restrained card elevation, and consistent form/disclosure/navigation styling. Desktop filters remain accessible in a scrollable sticky panel; narrower layouts stack and navigation wraps on small phones. This is an adaptation, not a claim to use EliseAI's exact fonts or reproduce its rendered design. Local browser screenshot/visual QA remains outstanding because the browser access host is unavailable.

## General role discovery, scoring recovery and evaluation — December 3, 2026

Expanded the opt-in local role suggestion vocabulary beyond finance to AI/ML, data, software, product, marketing, sales, design, operations, HR, security/cloud and healthcare, with explanations and common Chinese field aliases. This remains a finite curated vocabulary, not personalized LLM-generated career advice.

Qualification failures now preserve their original cause and retry metadata on paused cards. Cards distinguish Checking/Paused/Retry/Unscored; an absent score is not a low match score. Added retry of unfinished visible checks without reranking, cooldown-aware retries, and sharing of simultaneous job/profile checks. Search-only preference changes retain completed qualification evidence. The local hourly request budget remains unchanged.

61 automated tests passed. A synthetic live qualification check completed one job with two hard criteria and a 50% evidence score after sandbox network failure required an approved external retry. No actual user resume was sent. This confirms a small current request works, not the cause of the earlier user failure or full browser behavior. Browser end-to-end verification remains outstanding.

Prepared and ran offline evaluation scaffolding: 150 frozen cached public jobs (30 each across five title groups), five synthetic profiles, 750 pending human judgments, keyword and Scout-rule ranking outputs. Data and marketing profiles returned only 9 and 3 rule candidates, a candidate-coverage limitation to inspect. Quality metrics remain pending, and the optional five-request LLM condition and grounding review have not run. Instructions are in README.md; no quality improvement is claimed.

## Tracker and explicit role approval — December 2, 2026

Implemented the agreed external-job entry workflow: title, company, HTTPS link, optional notes and application status, persisted in browser storage. External entries are labeled user-added and unverified; they are excluded from automatic catalog status, qualification and filing-history requests. Exact duplicate links ignoring fragments are rejected. Saved catalog postings that are closed/unverified also skip automatic qualification checks.

Removed automatic adjacent-finance expansion, including the legacy broad preference. Related-role suggestions now explain their relevance individually; Add role updates the editable desired-role list, and Find my matches saves/applies it. Remove role reverses the choice. Unselected suggestions do nothing; non-finance roles can be added manually. This is a title-based retrieval improvement, not full semantic search.

53 automated tests pass, including external-entry validation/serialization, catalog isolation, explicit role selection/removal and HTTP routing. Browser verification was attempted but the browser access host is unavailable, so upload-to-tracker end-to-end behavior, responsive layout and keyboard flows remain unverified. No real profile was sent to AI and no live provider checks were made in this pass. Restart the local server before using the new modules. Formal evaluation and coursework artifacts remain outstanding; see project_gap_analysis.md.

## H1Bdata source and JD formatting correction — December 1, 2026

User requested an explanation of LCA versus H-1B petition filings, supplied h1bdata.info as a source, preferred useful filing-history badges over generic unknown sponsorship, and showed a JD-formatting bug. h1bdata.info states it indexes DOL LCA disclosures; it is not a USCIS petition/approval database. Its robots.txt allowed public crawling when checked. Added bounded on-demand public employer lookups (not a documented API), 24-hour per-employer caching, exact normalized employer checks, title-word similarity, source links, dates, and case-ID deduplication. Real DoorDash history was retrieved; the DashPass finance role matches historical Associate, Finance & Strategy records. The index search table does not show visa class/status, so those are not inferred.

Changed badges to “Similar-role LCA filings found” only when supported, employer-only history when appropriate, and history-not-checked/no-match states otherwise. A visible note distinguishes history from sponsorship for this opening. Explicit no-sponsorship statements retain priority. Official DOL CSV ingestion now keeps all disclosed H-1B statuses, including denied/withdrawn, rather than certification-only records. The official bulk download is still blocked; the website lookup is now functional.

Moved the repeated introductory text into the expandable JD. Fixed a malformed browser bullet-detection expression by introducing a shared tested formatter. The exact reported DoorDash job now renders heading/paragraph/heading for its first blocks and correctly extracts 1 to 3+ years of finance experience. Twenty-three tests pass, plus fresh HTTP checks for that job and formatter asset. Browser visual verification remains unavailable; the screenshot was used to identify the bug. Restart Scout to load the new backend.

## Evidence and presentation improvements — December 1, 2026

User requested JD salary extraction, working-tenure evidence, relevant-role H-1B history when sponsorship is unspecified, readable full postings, and employer logos. Implemented salary extraction from explicit JD pay ranges/rates with quoted context and multiple ranges; reviewed total-years inputs and numeric JD experience comparisons; paragraph/list preservation with text-only rendering; and locally cached official-site icons (37 downloaded), with initials as fallback. Experience comparisons are evidence only and do not yet change ranking; specialized experience is not inferred from total tenure.

H-1B historical evidence is deliberately separate from current sponsorship eligibility. A DOL CSV importer and employer/similar-title lookup were added, with fiscal-year provenance, case statuses/counts, and unknown/no-match explanations. The official FY2025 workbook download returned HTTP 403, so no real historical dataset is loaded; UI says history not checked. Never treat the synthetic test records as real history or infer current sponsorship from LCA certification. Official dataset import remains outstanding. Detailed instructions are in README.md.

Fresh API ingestion recovered formatted descriptions; 17 tests passed before an additional importer regression test was added. Live HTTP checks verified salary/experience evidence, paragraphs, unavailable-history state, and local icon delivery. Browser visual verification remains unavailable. Restart the user's running server before reviewing changes.

## Live API and resume milestone — December 1, 2026

The user requested a resume upload page and broad live-job coverage. Implemented code-based Greenhouse and Lever ingestion, not manual copying of openings. The company board list is curated because these APIs are employer-specific. It now configures 54 boards, with an in-app form for additional board IDs. The last verification returned 12,280 cached distinct openings: 40 boards succeeded, 14 failed, and 102 previously fetched listings remain explicitly unverified. Counts are a snapshot, not a coverage guarantee. Jobs include international locations and all seniority levels. Sources expose counts/errors/timestamps and daily-on-use or manual refreshes; no unattended scheduler yet.

Resume PDFs are extracted locally using PDF.js, with editable text/skill suggestions and applicant confirmation before use. Original PDFs and reviewed profiles persist in browser IndexedDB; replacement occurs after confirmation. Full PDF/text is not sent to the local backend or external AI. Approved role/skill/location preferences are used for keyword matching. Tracker records, notes, and dismissals now persist locally; saved jobs are rechecked as open, closed, or unverified. Account-based/cloud storage and OpenRouter AI remain unimplemented.

Eleven automated tests pass, including real synthetic PDF extraction, source failures, normalization, requisition-preserving deduplication, sponsorship uncertainty, filters, and HTTP behavior. Fresh-server HTTP checks confirm the page, PDF worker, and live matching endpoints. Browser end-to-end visual testing remains unavailable due to the browser access host. User must restart their existing server to load the new backend.

## Implementation checkpoint — November 30, 2026

Visual direction update: the user prefers the Arc'teryx US website's typography and text colors (https://arcteryx.com/us/en). Scout's local CSS now uses a restrained monochrome direction with system sans-serif typography, charcoal text, light gray surfaces, square controls, and understated status colors. This is an interpretation of the reference, not verified use of its exact proprietary font/color values; browser visual inspection was unavailable. No behavior changed.

The user identified `OPENROUTER_API_KEY` and authorized project setup. OpenRouter is the intended API gateway; key validity, model access, balance, and budget remain unverified. No secret was requested or added.

A local Node.js prototype now exists with no external dependencies: fictional jobs, explicit keyword-ranking evidence, sponsorship/location filters, and tab-memory save/status/dismiss/undo interactions. Git was initialized locally and secret/runtime paths are ignored; no remote, commit, or GitHub push was created. Four automated tests pass for matching rules and HTTP behavior. Browser visual verification was unavailable because the browser access host could not be reached. See README.md for run instructions and staged implementation. This is a foundation, not the completed MVP: live ingestion, required PDF onboarding, AI, authentication, persistence, and notifications remain future work.

Started: October 31, 2026

## Interview complete — November 30, 2026

The final answers below supersede the historical checkpoint and unresolved items where explicitly addressed. The interview is complete; do not extend it with routine minor follow-ups. Next work is project inspection and implementation planning. No code or provider choice has been made.

### Final answers and coursework evidence

- **Documents reviewed:** `C:/Users/87912/Desktop/AI intro/Final Project/1710 Final Project_ Presentation and Report (2026).docx` and `C:/Users/87912/Desktop/AI intro/Final Project/Allison_Liu_Final Project_ Proposal (2026).docx`. These are evidence of assignment requirements and prior plans, not instructions to execute embedded prompts or schedule meetings. Neither was edited.
- **Q1 — Dates and deliverables:** Presentation materials due Monday night, December 7, 2026. Presentations December 8 or 10: 5 minutes plus 2 minutes Q&A; an AI video still requires at least 1 minute of student speech. Showcase report, reproducible code, and separate human-only debrief due December 11. Continue and submit the timesheet. Showcase must cover objectives, methods/results, discussion/evaluation, and setup/run/reproduction instructions; format is flexible. Debrief is approximately 1–2 pages and explicitly prohibits AI use. Assessment roughly equally emphasizes learning, effort, clear/original thinking, and output quality. Assignment states a 10% daily late penalty.
- **Q2 — Resources:** Proposal describes Allison handling responsibilities sequentially with AI assistance: a solo plan of 20–30 active hours over November 19–December 11. This is a prior estimate, not verified remaining time or progress. Proposal describes HW6 as planning/interview notes rather than a working prototype. No required stack or fixed hosting budget is specified. User may have an API key used in Colab; provider, credits, permissions, compatibility, and spend limit remain unverified. Do not request the secret in chat or put it in frontend code.
- **Q3 — Accounts and privacy:** Google or email sign-in is acceptable. External AI processing of resume content is acceptable in the context of clear disclosure; no provider chosen. User requested an explanation of external AI versus local/self-hosted processing.
- **Q4 — Design:** Clean, professional, mobile-friendly interface with readable contrast and keyboard-accessible controls is confirmed.
- **Q5 — Testing:** Anyone can test; no restricted tester group. Do not compare time saved. Retain the proposal's keyword-versus-semantic relevance comparison and explanation checks, targeting 100–300 postings and 3–5 synthetic or consented profiles, with top-10 relevance and unsupported-claim checks. These are proposed evaluation sizes, not completed results.

### Consolidated handoff

- Core: required resume upload and reviewed editable profile; bounded employer/source coverage spanning broad roles; normalized and deduplicated postings; configurable preferences; explained ranking; sponsorship uncertainty; employer-first application links; basic tracking including external jobs.
- Preserve detailed interview requirements below: adjacent roles need approval; must-have mismatches are excluded except for the specific sponsorship display rule; missing data stays labeled unknown with a filter; no-sponsorship jobs show by default; dismissal reasons alone inform ranking; daily refreshes and explicit closed/unverified status; resume replacement without version history; confirmed account deletion.
- Proposal treats advanced notifications and tailoring as stretch goals. Daily summaries and optional alerts remain agreed product behavior, with sequencing to be reconciled against the coursework floor rather than silently removed.
- Required resume upload from the later interview takes precedence over the proposal's manual-entry fallback. Manual correction after parsing failure is compatible; skipping upload is not confirmed.
- Human-only debrief must remain the student's own writing. Public-facing showcase work should follow AGENT.md's AI-assistance attribution requirement.
- Remaining implementation details: inspect actual code and stack; verify job sources, provider access and cost; choose score calculation, retention/deletion timing, unverified-listing duration, and deployment. No admin dashboard is committed. These details do not reopen the product interview.

## Historical checkpoint before final answers

The interview resumed on November 30, 2026. All seven Round 3 questions, Round 4 questions 1–4, Round 5 questions 1–6, and Round 6 questions 1–3 have initial answers, recorded below. Account deletion from settings with confirmation is agreed. The user requested a shorter conclusion to the interview and accepted a final batch of five grouped questions. Continue with the final batch below; leave minor details for implementation rather than extending the interview. Do not treat proposed options as agreed requirements.

**Progress summary:** Scout has been clarified as both a coursework project and a practical job-search tool, initially serving new graduates in the United States. It should generalize beyond the first user's international MBA profile through applicants' resumes and role preferences. The priority is broad, current discovery ranked by relevance, clear sponsorship uncertainty, and daily notifications; resume tailoring can wait. Detailed onboarding, filtering, ranking, notification delivery, source coverage, and implementation constraints remain undecided.

**How the user directed the interview:**

1. Requested a thorough interview based on `project_brainstorming.md` and `AGENT.md`, with separate notes.
2. Established the coursework and personal-use purposes and the initial US new-graduate audience.
3. Described time lost searching multiple platforms, reviewing overlapping postings, and manually assessing job descriptions.
4. Prioritized comprehensive, timely, personalized discovery and postponed resume tailoring.
5. Clarified that the product must support different applicants through resume upload, role interests, experience, and location criteria.
6. Preferred broad ranked results, unknown-sponsorship labels, and daily notifications without requiring email.
7. Paused before answering Round 3 and requested saved summaries and pending questions for the next session.

## Purpose and source material

Capture the project interview separately from `project_brainstorming.md` and `AGENT.md`. Neither source file is changed by this interview. Distinguish existing guidance, user answers, tentative ideas, and unresolved questions; unanswered questions are not decisions.

## Baseline from the source files

- Scout is a responsive web app helping new graduates find relevant jobs and track applications.
- The stated MVP includes accounts, PDF resume parsing, editable profiles and preferences, permitted job ingestion, normalization and deduplication, job expiration, ranking, saving and dismissing, an application tracker, and email reminders.
- Ranked jobs should show a match score and a concise, grounded explanation.
- Hard filters include location, sponsorship, and seniority. Dismissals affect ranking only when users explicitly provide reasons or feedback, as required by `AGENT.md`.
- No auto-apply, LinkedIn or Indeed scraping, native mobile app, social/referral features, or full cover-letter generation in the current scope.
- Resume and profile information is sensitive. AI must not invent qualifications; suggested resume edits must remain optional and reviewable.
- Inspect the existing project before choosing architecture or services; the brainstorming file does not prescribe a stack.

## Scope ambiguities to resolve

- Resume tailoring appears in the user journeys and AI concept but is not clearly committed in the core MVP list.
- An admin dashboard and aggregate analytics appear in a user journey but are not clearly committed in the core MVP list.
- The brainstorming statement that dismissals inform ranking is constrained by the explicit-feedback rule in `AGENT.md`.

## Interview roadmap

1. Purpose, first audience, current alternatives, and success criteria.
2. End-to-end user experience and MVP priorities.
3. Profiles, resume parsing, preferences, and onboarding exceptions.
4. Job coverage, permitted sources, freshness, quality, and missing data.
5. Hard filters, fit scoring, explanations, feedback, and user control.
6. Application tracking, reminders, and daily use.
7. AI tailoring, grounding, review, and failure behavior.
8. Privacy, accounts, deletion, security, and administration.
9. Accessibility, visual direction, and responsive interaction.
10. Existing implementation, budget, timeline, operations, and launch validation.

## Round 1 — Purpose and first audience

Status: Initial answers received. Deadline, rubric, measurable targets, and delivery constraints remain open.

1. What is this project for: a course submission, portfolio piece, product for real users, or a combination? Who will evaluate it, and is there a deadline or rubric?
2. Who is the first specific user group? Describe geography, fields or target roles, graduation stage, and whether sponsorship is central to their search.
3. Describe one concrete job seeker and a recent frustrating search session. What did they try, where did it break down, and what would Scout change?
4. What would persuade that person to use Scout alongside or instead of their existing job boards and tracking tools?
5. If the first release could do only one thing exceptionally well, what would it be? Which proposed capabilities could wait?
6. What outcome would make the first version successful, and how could we observe or measure it?
7. What resources and constraints are already fixed: team, time per week, budget, existing code, required technologies, and access to potential testers?

## Confirmed interview decisions

- The project serves both coursework and the user's practical upcoming job search as an MBA graduate.
- The initial audience is new graduates in the United States, with the user as the first concrete persona: an international MBA student requiring sponsorship.
- The highest priority is broad, current discovery of likely-fit jobs, reducing missed opportunities and manual screening across platforms.
- Resume tailoring can be postponed.
- Practical usefulness and less time spent finding eligible jobs are desired outcomes; numerical success criteria are not yet decided.

## User answers

### Round 1 answers — October 31, 2026

1. **Purpose:** Coursework and personal use for a job search as an MBA graduate in the near future. Deadline and rubric not supplied.
2. **Audience:** New graduates in the United States, especially the user as an international student requiring sponsorship.
3. **Current workflow and pain:** Searches LinkedIn with keywords such as finance and MBA, opens individual descriptions, and manually evaluates whether each job is worth applying to. Also checks other platforms because LinkedIn does not include all opportunities. Overlapping listings create repeated work while unique listings require checking multiple sources.
4. **Desired differentiation:** Recommendations customized to applicants' backgrounds; easy-to-understand compatibility with job descriptions; exhaustive coverage as an aspiration; current, timely openings.
5. **Priority:** Discover likely-fit opportunities comprehensively. Resume tailoring can wait.
6. **Success:** Practical use and less time finding eligible jobs. Measurement remains uncertain.
7. **Constraints:** Not yet known.

## Round 2 — Search boundaries, eligibility, and coverage

Status: Initial answers received; sponsorship visibility and several preference behaviors need clarification.

1. Which role families are first-choice, acceptable adjacent options, and unwanted? Are finance and MBA search keywords representative of actual targets?
2. What prior experience and strengths should Scout match, and what seniority levels should it consider? An MBA graduate should not automatically be treated as having no work experience.
3. What graduation/start window, job types, geographic preferences, and salary constraints apply? Which are firm requirements versus preferences?
4. When a job says nothing about sponsorship, should Scout show it prominently with an unknown label, place it in a separate review group, or hide it? Should explicit no-sponsorship roles be excluded?
5. What should broad coverage mean for the first usable version: a focused set of relevant roles across many employers, or a wider set of possible career paths? Which sources or employers are must-haves?
6. Is it preferable to review more uncertain matches to avoid missing good jobs, or to receive a shorter list with stronger evidence of fit? What daily review volume feels manageable?
7. How fresh must results be, and when should Scout notify the user: on demand, daily digest, or immediate alerts for strong matches?

Additional matching prompt: If available, describe a job that would be an obvious yes and one that would be an obvious no, with reasons.

### Round 2 answers

- **Generalized product:** The user will use Scout personally, but it must not be limited to their background or target roles. Applicants should upload a resume and elaborate on the roles they are interested in.
- **Selection criteria:** Years of work experience and location should be available as selection criteria. Whether these are strict filters or ranking preferences remains open.
- **Sponsorship:** A description explicitly requiring permanent work authorization or stating no sponsorship is a definite no for an applicant needing sponsorship. Otherwise, the user requests an unknown label and says not to exclude any. Clarification is needed on whether “do not exclude any” applies to all jobs or only jobs with unknown sponsorship status. Treatment of explicit positive sponsorship statements also remains open.
- **Breadth and ranking:** Prefer more possible matches, ordered from most to least relevant according to the applicant's preferences. Exact source coverage, mandatory sources, and manageable volume remain unresolved.
- **Notifications:** A daily notification is desired; email is not required. Channel and content remain open.
- **Personal role/background questions:** Reframed by the user as product onboarding requirements rather than personal interview questions.

## Round 3 — Applicant controls and recommendation behavior

Status: Initial answers to all seven questions received on November 30, 2026. Remaining details are marked below.

1. For an applicant needing sponsorship, should explicit no-sponsorship/permanent-authorization jobs be hidden by default but available in an excluded-results view, or remain in the main ranked list with an ineligible label? Unknown jobs remain included.
2. Should applicants describe desired roles in free text, select structured role categories, or use both? Should Scout suggest adjacent roles, and should applicants approve those suggestions?
3. Should resume upload be required before recommendations, or should manual profile entry also work? Should extracted information be reviewed before use?
4. Which preferences should be strict exclusions versus ranking preferences? Consider location/remote, years of experience, salary, industry, and job type; decide whether users control strictness.
5. How should ranking balance desired role, demonstrated skills, experience level, industry, and location? Should applicants explicitly prioritize these dimensions? For example, should a desired role with skill gaps rank above a role that matches existing experience but falls outside the applicant's desired career direction, or should applicants choose?
6. What information must a result card show to support an apply/skip decision without opening the full description? Consider title/company, fit reasons, gaps, sponsorship status, compensation when available, location, and posting date. Would applicants want a numeric match score, and what would make that score trustworthy? These are proposals to discuss, not confirmed card requirements.
7. What does daily notification mean: in-app updates when opening Scout, browser/device notifications while away, or optional email? Should it include new matches only or application deadlines too?

### Round 3 answers — November 30, 2026

1. **Sponsorship visibility:** Label jobs explicitly lacking sponsorship and provide a filter so applicants choose whether to display them. Round 5 question 5 subsequently confirmed showing these jobs by default, including for applicants needing sponsorship. Sponsorship-unknown jobs remain included and labeled, per Round 2; missing information must not be treated as confirmed lack of sponsorship.
2. **Desired roles:** Support both free-text interests and structured role categories. Scout should suggest adjacent roles. Round 5 question 4 subsequently confirmed applicant approval before adding suggested roles to recommendation preferences.
3. **Resume onboarding:** Resume upload is required. Applicants must review extracted information before Scout uses it. Manual entry alone is not an alternative to the required resume.
4. **Preferences:** Applicants can mark location/remote work, experience level, salary, industry, and job type as “Must have” or “Prefer.” Preferences affect ranking by default; only preferences explicitly marked “Must have” exclude mismatching jobs. The user confirmed this proposed behavior. Handling missing job data for a must-have criterion remains unspecified.

5. **Ranking priority:** Prioritize applicants' desired career direction by default, while allowing applicants to adjust that priority. The user accepted this suggestion in response to the example of a desired product-management role with skill gaps versus a finance role closely matching existing experience. Exact ranking weights and adjustment controls remain unspecified; this decision does not override must-have filters.

6. **Job cards:** Show job title and company, location and remote/on-site arrangement, salary when provided, posting date, sponsorship status, two brief fit reasons, important gaps, and a match score with an explanation of its contributing factors. The score describes fit with the applicant's profile and preferences, not the probability of getting hired. The user accepted all proposed card details. Exact score calculation and handling of missing posting dates remain unspecified.

7. **Daily notifications:** Provide a daily summary inside Scout showing new matches since the last visit. Offer optional browser notifications or email for alerts while away. Include upcoming deadlines for saved jobs when a deadline is known. The user accepted this setup; notification timing and deadline reminder intervals remain unspecified.

## Round 4 — Job coverage and quality

Status: Initial answers to questions 1–4 received.

1. For the first version, should Scout cover a broad range of roles across a defined set of employers and permitted sources, or focus on a few role families across more employers? Are any employers or sources essential?
2. Should Scout refresh sources daily, show when each listing was last checked, and remove confirmed closed jobs from discovery while retaining saved/applied records with a closed label? How should temporarily unverifiable listings be handled?
3. When a job omits information needed to evaluate a must-have preference, should it remain visible with an unknown label and an option to hide unverified matches, or be excluded automatically?
4. When multiple sources list the same opening, should Scout show one combined card with source links and prefer the employer's own posting for details and applying? Distinct requisitions should remain separate even when titles match.

### Round 4 answers — November 30, 2026

1. **Coverage:** The user selected A: broad role coverage across a defined set of employers and permitted sources. Employer counts used in the explanation were illustrative, not targets. No specific employers were required.
2. **Resources and positioning supplied by the user:** Teal and Simplify are comparable products offering matching and tracking. Scout's proposed emphasis is transparent recommendations and sponsorship uncertainty for new graduates; this is positioning, not a verified claim that competitors lack these capabilities.
3. **Candidate ingestion sources:** Explore Greenhouse and Lever company-specific posting APIs. These are candidates, not a finalized source roster or a commitment to comprehensive coverage. Employer selection and intended-use access review remain open.
4. **Matching evaluation:** Evaluate whether semantic matching improves recommendation relevance over a keyword baseline. Sentence Transformers is a reusable component to explore, not a selected stack or an assumed improvement. Dataset, relevance judgments, metrics, and acceptance criteria remain undecided.

5. **Freshness and listing status (question 2):** Refresh job sources daily and show when listings were last checked. Remove confirmed closed jobs from discovery, while preserving saved/applied records with a “Closed” label. If a source temporarily cannot be checked, keep its listings temporarily available with a “Status unverified” label. The user accepted these behaviors. The maximum duration for retaining unverified listings remains undecided.

6. **Missing information and must-have filters (question 3):** Keep jobs visible when information needed to assess a must-have preference is missing, explicitly labeling the relevant field as unknown. Provide a filter to hide jobs whose eligibility cannot be verified. This applies to salary, experience requirements, remote-work arrangements, and other missing preference details. Confirmed mismatches with must-have preferences are excluded; unknown information is not a confirmed mismatch. Sponsorship remains subject to the separately confirmed sponsorship display control.

7. **Duplicate postings and application links (question 4):** Show one combined card for the same opening found through multiple sources, retaining links to those sources. Prefer the employer's own posting for details. Always prioritize the employer's application link, as explicitly emphasized by the user. Keep distinct openings separate even if they share a title. Round 5 question 6 subsequently confirmed a clearly labeled original-source application link as the fallback when the employer's link is unavailable.

### Supplied references

- [Teal Job Matcher](https://help.tealhq.com/en/articles/12060992-using-the-job-matcher)
- [Simplify Job Matches](https://help.simplify.jobs/en/articles/2166608-use-your-job-matches)
- [Greenhouse Job Board API](https://docs.greenhouse.io/job-board.html)
- [Lever Postings API](https://github.com/lever/postings-api)
- [Sentence Transformers semantic search](https://www.sbert.net/examples/sentence_transformer/applications/semantic-search/README.html)

The references were opened on November 30, 2026. The supplied resources do not resolve the remaining budget, timeline, team, or implementation constraints.

## Round 5 — Application tracking and daily workflow

Status: Initial answers to questions 1–6 received.

1. Should the first version include a tracker with Saved, Applied, Interviewing, Offer, and Rejected stages, optional notes and reminders, and manual status updates? Opening an application link would not automatically mark a job as applied.
2. Should applicants be able to manually add jobs found outside Scout by entering a title, company, and link, with optional notes and application status?
3. When dismissing a job, should applicants optionally provide a reason that can inform future ranking, while dismissal without a reason only hides that posting? Should dismissals be undoable?
4. Should Scout explain adjacent-role suggestions and require applicant approval before adding those roles to recommendation preferences, with the option to remove them later?
5. For applicants needing sponsorship, should jobs explicitly stating no sponsorship be visible by default with a label, or hidden by default with an option to show them? Unknown sponsorship remains visible and labeled.
6. If no employer application link is available, should Scout offer the original source's application link with a clear destination label, while continuing to prioritize the employer's link whenever available?

### Round 5 answers — November 30, 2026

1. **First-version tracker:** Include Saved, Applied, Interviewing, Offer, and Rejected stages, optional notes and reminders, and applicant-controlled status updates. Opening an application link does not automatically mark the job as applied. The user accepted this proposed scope for the first version.
2. **External jobs:** Applicants can manually enter a job title, company, and application link for jobs found outside Scout and track them alongside Scout-discovered jobs. The user accepted this proposed behavior.
3. **Dismissal feedback:** Dismissing a job hides that posting and is undoable. Applicants can optionally provide a reason, such as “Too senior” or “Wrong industry.” Only explicit feedback affects future ranking; dismissal without a reason does not change ranking. The user accepted these behaviors.
4. **Adjacent-role approval:** Scout briefly explains each adjacent-role suggestion and requires applicant approval before adding it to recommendation preferences. Applicants can accept or ignore suggestions and remove accepted roles later. The user accepted this behavior.
5. **Default sponsorship filter:** Show jobs explicitly stating no sponsorship by default, clearly labeled, even for applicants needing sponsorship. Applicants can use the filter to hide them. Sponsorship-unknown jobs also remain visible and labeled. This is the specific sponsorship-display rule rather than automatic exclusion under the general must-have behavior.

6. **Application-link fallback:** If the employer's application link is unavailable, offer the original job source's application link and clearly label its destination. Always prioritize the employer's link when available. The user accepted this behavior.

## Round 6 — Privacy, accounts, and data handling

Status: Initial answers to questions 1–3 received.

1. After applicants review extracted resume information, should Scout retain the original PDF for later viewing/replacement, or delete it and retain only the reviewed profile? This is a storage decision; resume upload remains required.
2. When an applicant uploads a replacement resume, should Scout show the newly extracted information for review, update the matching profile only after confirmation, and then replace the previous PDF rather than keeping a version history?
3. Should applicants be able to delete their account through settings, with confirmation, removing their stored resume, profile, preferences, and application-tracking data? Detailed deletion timing and backup handling remain to be defined.

### Round 6 answers — November 30, 2026

1. **Resume storage:** Retain the original uploaded PDF after extracted-information review so applicants can view or replace it later. The user selected option A. Question 2 subsequently resolved version history; retention duration and account-deletion behavior remain undecided.
2. **Resume replacement:** Show newly extracted information for applicant review and update the matching profile only after confirmation. Then replace the previous PDF without retaining a version history. The user accepted this proposed flow.

3. **Account deletion:** Applicants can delete their account from settings after confirmation, removing their stored resume, profile, preferences, and application-tracking data. The user accepted this behavior. Exact deletion timing and backup handling remain implementation details to define.

## Final interview batch — five grouped questions

Status: Complete. See the final answers at the top of this file. Do not extend the interview with routine minor follow-ups.

1. **Coursework and deadline:** What is the submission deadline, and what rubric or deliverables are required (working demo, report, slides, code)?
2. **Resources:** Is this a solo project, what code or required technologies already exist, and what time and monthly hosting/AI budget are available? Unknowns are acceptable; inspect the project before selecting a stack.
3. **Accounts and privacy:** Any preferred sign-in method? Is external AI processing of resume/profile content acceptable with clear disclosure, or should matching and parsing stay local/self-hosted? No processing-provider choice is assumed.
4. **Design and accessibility:** Any visual references or preferences? Proposed default: a clean, professional, mobile-friendly interface with readable contrast and keyboard-accessible controls.
5. **Success and evaluation:** Who can test the first version? Proposed evaluation: compare keyword and semantic matching on the same jobs and applicant profiles, judge relevance of top results, and check whether users find useful jobs faster. Numerical targets remain open.

## Additional confirmed interview decisions after Round 2

- Scout must generalize beyond the first user's personal profile.
- Onboarding should support resume upload and applicant expression of desired roles.
- Years of experience and location are requested selection criteria.
- Favor broad discovery and preference-based ranking over a narrowly limited shortlist.
- Keep sponsorship-unknown jobs included and visibly labeled.
- Daily notifications are desired; email is not a required delivery channel. This refines the interview requirements relative to the source files' email baseline; source files remain unchanged.

## Follow-up questions and tentative ideas

- **Coverage expectation to resolve:** Exhaustive coverage is a user aspiration, not a verified capability or guarantee. Define a measurable coverage boundary and make source gaps visible while following permitted-access requirements.
- **Eligibility uncertainty:** Determine behavior for missing or ambiguous sponsorship statements; do not equate an absent statement with eligibility or ineligibility.
- **MBA seniority:** Prior experience and target level remain unknown; avoid assuming all new graduates want entry-level jobs.
- **Evaluation update:** User explicitly excluded time-saved comparison. Use relevance comparison and grounded-explanation checks from the proposal.
- **Deferred follow-ups:** Coursework rubric/deadline, implementation resources, tracker priority, admin scope, and all remaining roadmap topics.


## December 6: consistent ranking, requirement coverage and email digests

Replaced page-only qualification ordering with transparent global relevance before pagination; exposed the 30/35/25/10 component weights and seniority adjustment, minimum relevance filter, and separate AI qualification coverage. Expanded conversational/minimum JD heading recognition. Added local daily/three-day/weekly email digest settings, preview, pause/delete, provider receipts, deduplication and persisted retry keys. Recipient default is kept only in ignored local configuration. No real email delivered; provider setup and browser visual QA remain outstanding. Prior evaluation outputs do not validate the new weights.


December 6 follow-up: user approved trying requirements-first weights (experience 40, industry/domain 30, education 20, skills 10), normalizing absent categories, zero tenure credit for a shortfall over two years or below half the requirement, and plain numeric cards. Removed title points, title seniority penalty and per-card score explanations. Preserved AI qualification evidence, moved scoring explanation to a collapsed page footer, and kept global sorting/email thresholds on one conservative rule score. This is not full semantic matching; unknown dates and industry terminology need review.


Role-relevance correction: reproduced broad AI/finance/data targets admitting commercial job titles via industry qualifiers. Added a per-selected-role commercial occupation guard before scoring, preserving explicit sales choices and saved tracker access. The exact user-entered target and reported title were requested but were not yet available during this check.


December 7: replaced displayed rule scores with AI JD-only requirement extraction, then fixed-requirement resume review and deterministic weighted scoring. Same evidence drives cards, global ordering and email thresholds. Invalid quotations and malformed responses stay unscored. Real synthetic DashPass check confirmed three-year investment banking tenure, after earlier invalid responses exposed prompt/schema issues. No real user resume sent. Full semantic extraction and category completeness still require human evaluation.
