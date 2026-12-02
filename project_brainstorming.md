1. Tagline
 “Personalized job matching and an application tracker for new grads.”

2. Major user journeys
A. As a job seeker setting up for the first time
I sign up and upload my resume (PDF). Scout pulls out my skills, education and experience, and I fix anything it got wrong. I set preferences: roles (e.g., “data analyst, PM”), locations or remote, visa sponsorship needed, start date, and salary floor. I land on my feed of openings ranked by fit. Each card shows a match score and a one-line reason.

B. As a job seeker browsing daily
I open my feed and see new matches since yesterday/several days ago. I click a posting and see the full description, a “Why this fits / What you’re missing” breakdown, and the deadline. I save it, dismiss it (“not interested: too senior”), or mark it applied. Dismissals feed back into future ranking.

C. As a job seeker tracking applications
I open my tracker board (Saved → Applied → Interviewing → Offer / Rejected). I drag a card to “Interviewing,” add a note (“Recruiter call 11/5 with Jane”), and set a reminder. Later I get an email: “Deadline in 2 days for Stripe New Grad SWE; you saved this but haven’t applied.”

D. As a job seeker preparing to apply
On a saved job I click “Tailor for this role.” Scout suggests 3–4 resume bullet rewrites that emphasize relevant experience, plus a list of keywords from the posting that my resume doesn’t cover. I copy the ones I like.

E. As an admin 
I log into an admin dashboard and see which job sources were ingested today and whether any failed. I can flag or remove spam or expired postings, and I can view aggregate stats (most-saved companies, average applications per user) to check whether the recommendations are useful.

3. Core features (MVP)
What it includes:
	Profile and resume parsing: Auth, resume upload, editable structured profile (skills, experience, preferences)
	Job ingestion: Scheduled pull from public, legal APIs: Greenhouse and Lever public job boards (per company), Adzuna, USAJobs, or the Hacker News “Who’s Hiring” thread. Deduplicate, normalize, and expire old postings.
	Ranked recommendation feed: Hard filters (location, sponsorship, seniority) plus a fit score, with save and dismiss actions
	Application tracker	Kanban board with statuses, notes, dates and contacts per application
	Deadline reminders: Email digest of new top matches and upcoming deadlines

What we’d skip for the MVP:
	Auto-apply. It’s legally and ethically messy, and quality would be poor.
	Scraping LinkedIn or Indeed. It violates their terms of service and breaks often. Stick to public APIs.
	A native mobile app. A responsive web app is enough.
	Messaging or networking between users, and referral matching.
	Full cover-letter generation. It’s a stretch goal.

4. AI feature: “Fit Explainer + Tailor”
What the LLM does for users: for each job, it reads your profile and the job description and tells you, in plain language, how well you fit, why, and what to change on your resume.
