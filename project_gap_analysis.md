# Scout：Proposal 与期末提交要求差距核对

核对日期：2026-12-03（America/New_York）。这是内部工作清单，不是 Showcase Report 或 Human-only Debrief。已包含外部录入、多领域岗位建议、评分错误恢复和评估准备更新。

## 结论

Proposal 的 floor 核心流程已有实现：可编辑的简历档案、有限来源的职位、匹配解释、sponsorship 不确定性标注和基础 tracker。当前最重要的缺口是**可复现的推荐质量评估、展示材料和完整提交包**，不是继续增加所有 ceiling 功能。

“已有实现”不等于验收完成。最新运行 `npm.cmd test`，61 项通过、0 失败，新增多领域建议、错误原因/冷却时间、重复请求合并及评估指标测试。浏览器验收此前因 `The browser access host is unavailable` 未完成。12 月 3 日用合成档案执行了一次小规模真实资格检查，1 个职位完成、2 项硬要求、50% 证据分数；先前沙箱内连接失败，授权的沙箱外检查成功。这不能追溯证明用户此前是哪种失败，也不能代表整页/全库通过。没有刷新外部职位源或检查 Canvas。

## 核对依据与范围

- [Proposal 原文转存](proposal.md)：原始 Word 中的计划，包括 floor/ceiling、时间估算和评估承诺。
- [老师 Presentation & Report 要求原文转存](presentation_report_requirements.md)：评分重点、交付物与截止日期。
- [README](README.md)、[项目访谈记录](project_interview_notes.md)、[AGENT.md](AGENT.md)、`server.mjs`、`src/`、`public/`、`test/` 和项目文件清单。
- 外部 `../Final Project/` 文件夹中确认存在 proposal、要求文档和 timesheet。没有审阅 timesheet 的填写内容，也没有核验校外存储或 Canvas；下文“未发现”不代表用户没有在其他位置完成。
- 原始文档转存保留历史表述；最新实现状态及后续访谈变更只在本清单中说明，不倒改 proposal。

## 1. Proposal 承诺与当前实现

| 项目 | 状态 | 证据与剩余事项 |
| --- | --- | --- |
| 可编辑 applicant profile | 已实现，待浏览器验收 | `public/resume.js`、`public/profile-store.js`、`public/app.js`：PDF 文本提取、AI 草稿提取、人工校正与确认，浏览器 IndexedDB 保存。扫描 PDF 没有 OCR；可以在上传后手动纠正文稿。 |
| 有限来源的职位发现 | 已实现，有覆盖限制 | `src/sources.mjs`、`src/ingestion.mjs`：Greenhouse、Lever、Ashby 雇主级来源、标准化、去重、关闭/不可验证状态。仍需在演示前实测连接；不能将配置来源数等同于成功覆盖数。 |
| 匹配与可解释结果 | 部分实现 | `src/matching.mjs`、`src/profile-fit.mjs`、`src/ai.mjs`、`src/qualifications.mjs`：规则排序、AI shortlist 排序、逐项资格证据与引用。存在实现不代表解释正确或比 baseline 更有效，需人工评估。 |
| Semantic matching | 部分实现，与原计划有范围差异 | `src/shortlist.mjs` 只让 LLM 重排 baseline 前 10 个候选；前端再按当前页资格证据评分排序。没有全职位库的向量/语义检索。报告应准确描述为有限候选 LLM 重排与资格检查。Sentence Transformers 是 proposal 的候选资源，不是必须使用的技术。 |
| Sponsorship uncertainty | 已实现，需样本验收 | JD 的明确否定、未知状态和历史 LCA 证据分开显示。`src/h1b-history.mjs`、`src/h1bdata-client.mjs`；历史记录不能证明当前职位提供 sponsorship。 |
| 基础 application tracker | 已实现，待浏览器验收 | `public/app.js`：Saved、Applied、Interviewing、Offer、Rejected，备注、保存与移除；打开申请链接不会自动标为 Applied。 |
| 100–300 职位 × 3–5 profiles 的评估 | 准备完成，正式评价未完成 | `evaluation/dataset.json` 已固定 150 个缓存职位，`profiles.json` 有 5 个合成档案。`annotations.json` 有 750 个待判断条目，尚未填写人工相关性标签。 |
| Keyword baseline 对照与 unsupported claims 检查 | 离线基线已跑；质量结论待完成 | `scripts/evaluate.mjs` 已输出关键词/规则排名至 `evaluation/runs/`；质量指标保持 null，不把缺失标签当 0。可选 LLM 条件尚未运行；解释 grounding 审阅未完成。不比较 time saved。 |
| Ceiling：更广覆盖、每日个性化更新、更细推荐、简历 tailoring | 部分或未实现 | 覆盖已扩至三种 ATS；真正每日摘要/通知、全库语义候选检索、简历改写建议未实现。这些不应全部变成提交前的阻塞项。 |
| Teaching staff consultation | 未核验 | 原 proposal Q3.2 填写 N/A；本次未发现后续会谈结论。可能已在项目外完成，需以实际记录为准。 |

## 2. 老师要求与提交缺口

| 交付物/评分项 | 当前证据 | 还需要完成 |
| --- | --- | --- |
| Presentation material，12 月 7 日周一晚 Canvas 提交 | 当前项目未发现 slides、演示 HTML 或视频材料 | 制作支持 5 分钟展示的材料，包含项目全貌与具体实例；准备 2 分钟 Q&A。若用 AI 视频，本人仍须至少讲 1 分钟。视频提交链接，不上传大文件。 |
| Showcase：Introduction | README 与 proposal 提供素材 | 整理面向外部读者的目标、用户问题与项目意义，形成无需口头讲解也能读懂的成品。 |
| Showcase：Methods and Results | 技术说明和实现已有，正式结果不足 | 写清资料流、来源边界、规则与 AI 的分工、评分含义；补实际截图、样例输出、评估表/图。不能用单元测试数量替代推荐质量结果。 |
| Showcase：Discussion | README 已列部分限制 | 基于实际评估写出判断、失败案例、限制、影响与后续工作。允许结果“不优于 baseline”，但必须准确报告。 |
| Reproducible Codebase | 代码、`package-lock.json`、`.env.example`、README 启动/测试说明已有 | 补固定评估数据、运行命令、模型/参数/日期记录、结果输出；在干净环境检查安装和复现流程。外部 API 的实时结果和忽略目录 `.data/` 不能作为唯一复现依赖。 |
| 可分享的完成品 | 本地应用可运行的说明已有；本次未核验远程仓库或部署 | 整理代码及报告交付路径，核对链接/附件可访问性。公开部署不是老师唯一允许的格式，也不要将当前仅限 loopback 的服务直接暴露公网。 |
| Human-only Debrief，约 1–2 页 | 当前项目未发现，未核验其他位置 | Allison 独立完成，作为单独 PDF/Word 提交。老师明确禁止此部分使用 AI；此清单仅记录提交要求，不代写、润色或提供反思正文。 |
| Timesheet | `../Final Project/Allison_Liu_1710 Final Project Time Sheet.xlsx` 存在 | 需要核对实际记录是否更新至项目结束，并随 final report 提交。Proposal 中的 20–30 小时只是估算，不能当作实际工时。 |
| Learning / effort / clear thinking / originality / output quality | 访谈、代码与测试提供过程证据 | 展示应呈现取舍及其理由、可验证的成果和完成度；AI 不能替本人填写学习反思。老师大致等权看待四个评分维度，并非只看功能数量。 |
| 12 月 11 日周五最终提交 | 未核验 Canvas | 提交 Showcase、可复现代码、单独 Debrief 和 timesheet；Showcase 多文件时打成一个 zip。小组一次提交即可，迟交每天扣 10%。 |

Showcase 可以是报告、详细仓库 README/页面、Notebook 或整合网站等，老师没有指定必须另写 Word 报告。现有 README 是技术基础，但尚缺完整评估结果、图示与自包含的展示叙事。公开材料应遵循项目 AI-assistance credit 要求。

## 3. 后续访谈中的产品承诺：与课程最低交付分开跟踪

以下是既有产品约定的缺口，不代表老师要求提交前全部补齐；也不因 proposal 的 floor 较小而自动取消。

| 产品约定 | 当前缺口 |
| --- | --- |
| Google/email 登录、账户与删除账户 | 当前仅本地单用户；有浏览器数据清除，没有真实账户认证、云持久化或账户删除流程。 |
| 每日新匹配摘要、提醒与已知 deadline 提示 | 当前是按需/使用时超过 24 小时刷新；没有无人值守调度、上次访问以来新职位摘要或通知投递。刷新不等于通知。 |
| 外部职位手动录入 | 已实现 title/company/HTTPS link、状态和备注录入，保存在本地 tracker；不抓取该链接、不参与自动 AI/目录状态检查。待浏览器验收。 |
| 申请日期、联系人及提醒 | 当前保存职位快照、状态和备注，没有完整日期/联系人/提醒字段与工作流。 |
| 明确 dismissal feedback 影响排序 | 已有 dismiss/undo；没有原因收集或基于明确反馈的调整。无反馈的 dismiss 不改排序，符合 guardrail。 |
| Adjacent roles 逐项解释并经申请人批准 | 已取消默认扩展。建议覆盖 AI、数据、软件、金融、产品、营销、销售、设计、运营、HR、安全/云和医疗等方向；是有限的本地词库，不是个性化 AI 建议。逐项解释/添加/移除，Find my matches 保存。未知领域仍可手动添加岗位，待浏览器验收。 |
| 更完整的 must-have / unknown 筛选 | 有 location 和明确 no-sponsorship 筛选；尚无完整薪资、经验、remote 等约束及“隐藏不可验证资格”筛选。确认的经验不足目前也不必然排除职位。 |
| 全面的跨来源重复合并 | 已按雇主/申请 URL 等去重，但相同职位使用不同 URL 时仍可能重复；未证明实现了保留全部来源链接的统一卡片。 |
| 移动端、键盘与完整交互验收 | 有响应式布局与部分无障碍标记；本次未实际检验窄屏、键盘、PDF→匹配→保存→重开→清除的端到端流程。 |

## 4. 评估应如何补齐

在评估前仍需浏览器验收：上传合成 PDF → 人工确认 → 搜索 → 添加/移除相关岗位 → 保存目录职位；手动添加外部职位 → 更改状态/备注 → 重新打开确认保留 → 移除；确认外部职位不出现 AI/来源检查错误。另需检查窄屏、键盘导航和测试浏览器数据清除。不要用真实用户数据执行删除测试。

以下流程已完成数据冻结、合成 profiles 和离线排序脚本；人工标注、LLM 比较及解释审阅尚未完成，不能报告推荐质量提升。

1. 固定 100–300 个公开职位快照和 3–5 个合成或经同意的 profiles。保存抓取时间、来源、职位 ID/JD，覆盖不同角色背景和正反案例；不提交真实简历或密钥。
2. 明确比较对象：proposal 的简单 keyword baseline、当前规则/证据 baseline、当前 LLM 重排/最终显示排序是不同方法。固定相同资料、过滤条件与候选池，分别导出结果，记录模型、prompt/代码版本、失败与 fallback。
3. 人工制定并应用相关性标签，尽可能隐藏排序方法；报告每个 profile 及总体结果。可以报告 Precision@10，并使用 nDCG@10 等能反映位置变化的指标。
4. **特别注意：当前 LLM 仅重排 baseline 前 10 项，集合完全相同，所以单看这一步的 Precision@10 不会变化。** 可以用顺序敏感指标评价重排；若要证明 top-10 入选集合更好，需要比较更大的共同候选池或准确评估前端最终页内排序，不能把这些不同步骤混为一谈。
5. 人工审阅解释：检查引用是否准确、结论是否被简历和 JD 支持、是否误把 unknown 当作不满足/满足、是否误把历史 LCA 当成当前 sponsorship。记录 unsupported-claim 的分子/分母及具体错误例子。引用存在不等于推理正确。
6. 保存评估输入、脚本、标签、输出和复现命令，报告 API 失败/限流和样本局限。前端每页最多 25 个职位资格检查与每小时请求限制会影响实测，应明确记录，而不是把未检查项目算作成功。

## 5. 建议的剩余工作顺序

- **12 月 2–4 日：** 冻结展示范围，完成小规模固定数据评估、必要问题修复及浏览器验收；保存可复现结果与演示用截图。
- **12 月 5–7 日：** 完成并计时排练 5 分钟 presentation，准备失败时可用的截图或录屏，于 12 月 7 日周一晚提交材料。
- **12 月 8 日或 10 日：** 按课程安排展示；实际个人场次尚未核验。
- **12 月 8–11 日：** 完成 Showcase 的方法、结果、讨论与复现说明，检查附件/链接。Allison 独立完成 Human-only Debrief，并核对 timesheet，于 12 月 11 日提交。

优先完成评估和交付材料。登录、云同步、通知、全库语义检索和 tailoring 可在最终报告中明确列为未完成/未来工作；若选择继续开发，应避免挤占评估、验收和提交时间。
