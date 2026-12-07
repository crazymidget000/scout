> Source: [Allison_Liu_Final Project_ Proposal (2026).docx](<C:/Users/87912/Desktop/AI intro/Final Project/Allison_Liu_Final Project_ Proposal (2026).docx>)

> Converted to Markdown on December 2, 2026. Source wording is preserved; headings, spacing, hyperlinks, and tables are reformatted for readability. This is a source-document copy, not a revised proposal or a completion report. The original Word file is unchanged.

---

# CPSC 1710 Final Project: Proposal

Released: Thu 11/5/2026

Due: Thu 11/19 end of day



Submission: 

- 1 doc in Canvas. Suggested length: 2-3 pages of main text and figures. You may put additional information into an Appendix. 

- Each team member may submit the same work for this assignment, but do submit individually in Canvas for grading purposes. If your submission differs from your teammates, please note that here.

## Q1. Team project idea

Building on the brainstorming work in Homework 6:



### Q1.1. [10 pts] Elaborating on the "What": describe a floor and a ceiling version of what your vision might concretely look like.

Floor: what is the least ambitious version of your project that you can call a modest success.

Ceiling: if AI is doing all the delegated work really fast, what would be the final form of your project that you would be proud to share with the world?

Scout is a web app that helps new graduates discover relevant jobs and track applications.

The floor version would match an editable applicant profile with jobs from a limited set of sources, explain the matches, label sponsorship uncertainty, and provide a basic application tracker.

The ceiling version would offer broader coverage, daily personalized updates, more refined recommendations, and optional resume-tailoring suggestions.



### Q1.2. [10 pts] Elaborating on the "Why": how are you personally invested in this problem/project? Which aspects speak to your experiences and interests that will motivate you to pursue this project? Which AI techniques are you most excited about applying in this project?



As an international MBA student preparing to search for jobs in the United States, I spend considerable time checking multiple platforms and reviewing job requirements, especially sponsorship restrictions. I want Scout to reduce this repetitive work while remaining useful to applicants with different backgrounds. I am particularly interested in applying LLM-based information extraction, semantic matching, and evidence-based explanations.

### Q1.3. [10 pts] Elaborating on the "How": here, you may also want to research and estimate the risks and timelines.

I would first build a complete workflow connecting applicant profiles, job ingestion, basic ranking, and application tracking, then add semantic matching and AI explanations.

The main risks are limited source coverage, missing sponsorship information, and inaccurate AI outputs. I would address these through a bounded employer list, explicit uncertainty labels, and user-reviewable information. Resume tailoring and advanced notifications would remain stretch goals. I propose approximately three weeks of implementation and evaluation.

## Q2. Scoping the project, workload estimation, and division of labor.

### Q2.1. [10 pts] Perform some background research, and summarize your prelim findings. Are there many competitors already doing what you want? Are there a few components ready for you to grab and combine? Are there interesting resources that you hope to explore? If you have a technical/research focus, describe the current literature and benchmarks.

Existing products such as [Teal](https://help.tealhq.com/en/articles/12060992-using-the-job-matcher) and [Simplify](https://help.simplify.jobs/en/articles/2166608-use-your-job-matches) already offer matching and tracking, so Scout’s proposed emphasis is transparent recommendations and sponsorship uncertainty for new graduates.

[Greenhouse](https://docs.greenhouse.io/job-board.html) and [Lever](https://github.com/lever/postings-api) provide company-specific posting APIs to explore, while [Sentence Transformers](https://www.sbert.net/examples/sentence_transformer/applications/semantic-search/README.html) provides reusable semantic-search components. I would evaluate whether semantic matching improves recommendation relevance over a keyword baseline.

### Q2.2. [10 pts] Timeline. Break down the project into a few stages/phases/steps. Keep in mind the Final project requirements to present in class (Dec 8th and 10th) and submit a final report with code (Dec 11th). For each step, briefly describe how long you expect to spend on them in terms of active work hours and also total time span (in weeks).

| Phase | Dates | Active hours |
| --- | --- | --- |
| Finalize scope and verify one job source | Nov. 19-22 | 2-3 |
| Build profiles, job feed, and basic tracking | Nov. 23-29 | 8-12 |
| Add AI matching and conduct a small evaluation | Nov. 30-Dec. 4 | 5-7 |
| Fix issues, prepare presentation, and finish report | Dec. 5-11 | 5-8 |
| Total | About 3 weeks | 20-30 |



### Q2.3. [10 pts] Try to scope out the main part of the project a bit more with technical details (this is beyond logistics and formatting). This one is more open, and if you're prototyping it in HW6, please link/summarize here. If you need data and evaluation, describe the concrete datasets or options to explore. If later steps strongly depend on the success of earlier steps, describe those dependencies.

My HW6 work currently consists of product planning and interview notes, rather than a working prototype. Scout would extract an editable profile from a resume, normalize job postings, combine preference filters with semantic ranking, and generate explanations grounded in the profile and posting. I propose testing with 100–300 postings and 3–5 synthetic or consented profiles, comparing top-10 relevance against keyword matching and checking explanations for unsupported claims. Reliable job data is the first dependency; manual profile entry would provide a fallback if resume parsing fails.

### Q2.4. [10 pts] Briefly describe the expertise you have/ are needed on the team, and any prelim plans for division of labor.

I would contribute knowledge of the target users, define requirements, and evaluate recommendation usefulness. The main responsibilities would be divided into product/evaluation, data/backend, and frontend/AI integration, with AI assistance supporting implementation and debugging. I will handle these responsibilities sequentially.

## Q3. Project feedback

### Q3.1. [10 pts] AI consultation. Provide the context from all your answers above to a frontier AI model (higher effort mode), and ask for detailed feedback, and engage in a thorough discussion until you are on the same page with your AI: you should agree on a scope, and have a good understanding and agreement within that scope. Then, send this as a prompt in your AI chat, and paste the results here. 

Prompt: “Can you summarize the full chat chronologically in terms of effort I put into directing this discussion towards the development of this proposal? short bullets please without nested levels. Then, please summarize your assessment of the proposal in one paragraph, outlining any outstanding issues that could benefit from the attention of the teaching staff.”

 (If you are doing this across different chats across team members, feel free to merge but stay within reasonable length limits here.)

- I introduced Scout and explained my personal job-search challenges.

- I prioritized relevant job discovery, sponsorship transparency, and support for different applicant backgrounds.

- I deferred resume tailoring and requested that decisions and unanswered questions be saved.

- I supplied the assignment requirements and asked AI to develop, then shorten, the proposal.

**AI assessment:** Scout has a clear user need, but its scope should remain focused on discovery, explainable ranking, and basic tracking. The proposed baseline comparison would help demonstrate whether AI adds value. Teaching staff feedback would be useful on evaluation depth, feasible source coverage, and workload given the student’s capacity.

### Q3.2. [10 pts] Teaching staff consultation. Schedule a 15-min check-in with a member of our teaching staff (Khushi, Peter, Ziyao, Sue). We'll post meeting time slots on Ed Discussion. For a more productive consultation, send the responses to the above questions ahead of the meeting.

Please list significant points made during the meeting here.

N/A

## Q4. [Bonus 5 pts] 

Write down your individual learning goals for this final project, and the motivation behind this. This should be at least a few bullets (in your own words) or a paragraph in prose.

- Learn to turn a personal problem into a focused, testable AI product.

- Gain experience with information extraction, semantic matching, and grounded explanations.

- Learn to evaluate AI against a simple baseline and communicate uncertainty clearly.

- Improve my ability to direct and verify AI-assisted development.
