const choices=[
  {role:'Finance & Strategy',reason:'Combines financial analysis with business planning; review each posting for strategy experience.'},
  {role:'FP&A Analyst',reason:'Uses forecasting and budgeting, which can overlap with financial analyst work.'},
  {role:'Treasury Analyst',reason:'Focuses on cash and liquidity analysis; treasury-specific experience may be required.'},
  {role:'Investment Analyst',reason:'Uses financial research and valuation; investment-specific qualifications vary.'},
  {role:'Accounting Analyst',reason:'Uses financial reporting and reconciliation; accounting credentials may be required.'}
];
export const splitRoles = value => [...new Set(String(value||'').split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean))];
const families=[
  {match:/\b(finance|financial|fp\s*&\s*a|treasury|accounting|investment)\b|金融|财务|会计/i,choices},
  {match:/\b(ai|ml|artificial intelligence|machine learning|deep learning|llm|applied scientist)\b|人工智能|机器学习/i,choices:[
    ['AI Engineer','Builds applications using AI models; engineering and integration requirements vary.'],
    ['Machine Learning Engineer','Builds and deploys predictive models; often requires programming and model evaluation.'],
    ['Applied Scientist','Studies and tests modeling approaches; research or advanced-degree requirements may apply.'],
    ['AI Product Manager','Defines AI product goals and evaluates user value; product experience may be required.'],
    ['Research Engineer','Implements and evaluates research ideas; review the required research and software background.']
  ]},
  {match:/\b(data|analytics|analyst|business intelligence|statistics)\b|数据|分析/i,choices:[
    ['Data Analyst','Investigates data and communicates findings; SQL and reporting requirements vary.'],
    ['Data Scientist','Uses statistical modeling and experimentation to answer business questions.'],
    ['Analytics Engineer','Builds reliable analytical datasets; often requires SQL and data modeling.'],
    ['Business Intelligence Analyst','Develops dashboards and business reporting; domain expertise varies.']
  ]},
  {match:/\b(software|developer|programming|frontend|backend|full.?stack|web engineer)\b|软件|开发|程序员/i,choices:[
    ['Software Engineer','Builds and maintains software; check language and seniority requirements.'],
    ['Frontend Engineer','Develops user-facing interfaces, often with web frameworks and accessibility work.'],
    ['Backend Engineer','Develops APIs and services; database and distributed-system experience may be required.'],
    ['QA Engineer','Tests software behavior and reliability; automation requirements vary.']
  ]},
  {match:/\b(product|program manager|project manager)\b|产品|项目管理/i,choices:[
    ['Product Manager','Defines user needs and product priorities; industry and delivery experience vary.'],
    ['Product Analyst','Uses product data and experiments to assess customer behavior.'],
    ['Program Manager','Coordinates related work across teams; domain expertise may be required.'],
    ['Project Manager','Plans delivery, dependencies and timelines; review certification requirements.']
  ]},
  {match:/\b(marketing|growth|brand|content|communications|seo)\b|营销|市场|品牌/i,choices:[
    ['Growth Marketing Manager','Runs acquisition and retention experiments; channel experience may be required.'],
    ['Marketing Analyst','Measures campaigns and customer behavior using data.'],
    ['Content Strategist','Plans audience-focused content; writing and editorial experience vary.'],
    ['Product Marketing Manager','Connects product positioning with customer needs and go-to-market work.']
  ]},
  {match:/\b(sales|account executive|customer success|business development)\b|销售|客户成功/i,choices:[
    ['Account Executive','Manages sales opportunities and negotiations; industry requirements vary.'],
    ['Customer Success Manager','Supports customer adoption and retention; product knowledge may be required.'],
    ['Business Development Representative','Identifies and qualifies potential customers or partners.'],
    ['Solutions Engineer','Explains technical solutions to customers; technical and communication experience may be required.']
  ]},
  {match:/\b(design|designer|ux|ui|creative)\b|设计|用户体验/i,choices:[
    ['Product Designer','Designs product interactions and interfaces; a portfolio is often required.'],
    ['UX Researcher','Investigates user needs through research; methodological requirements vary.'],
    ['UX Designer','Designs user workflows and prototypes; review portfolio requirements.'],
    ['Visual Designer','Develops visual communication and interfaces; design-tool requirements vary.']
  ]},
  {match:/\b(operations|supply chain|logistics|procurement|consulting|consultant|strategy)\b|运营|供应链|咨询/i,choices:[
    ['Operations Analyst','Analyzes operational processes and identifies improvements.'],
    ['Supply Chain Analyst','Studies inventory and supply networks; industry knowledge may be needed.'],
    ['Business Analyst','Translates business problems into requirements and analysis.'],
    ['Strategy Analyst','Researches business options and supports planning; sector requirements vary.']
  ]},
  {match:/\b(human resources|hr|recruiter|recruiting|talent|people operations)\b|人力|招聘/i,choices:[
    ['Recruiter','Coordinates sourcing and hiring processes; specialization varies.'],
    ['People Operations Specialist','Supports employee processes and HR systems.'],
    ['HR Analyst','Analyzes workforce and HR operations data; review privacy and domain requirements.']
  ]},
  {match:/\b(security|cybersecurity|devops|cloud|infrastructure|site reliability)\b|网络安全|云计算/i,choices:[
    ['Security Analyst','Investigates security risks and incidents; technical credentials may be required.'],
    ['Cloud Engineer','Builds and operates cloud infrastructure; platform experience varies.'],
    ['Site Reliability Engineer','Improves service reliability through software and operations practices.'],
    ['DevOps Engineer','Develops deployment and operations workflows; tool requirements vary.']
  ]},
  {match:/\b(healthcare|clinical|biology|biotech|biomedical|life sciences)\b|医疗|生物/i,choices:[
    ['Clinical Research Coordinator','Coordinates research studies; clinical training or credentials may be required.'],
    ['Research Associate','Supports experiments and research; lab methods and degree requirements vary.'],
    ['Healthcare Analyst','Analyzes healthcare data and operations; domain knowledge may be required.']
  ]}
];
export function roleSuggestions(value){
  const seen=new Set();
  return families.filter(f=>f.match.test(String(value||''))).flatMap(f=>f.choices).map(row=>Array.isArray(row)?{role:row[0],reason:row[1]}:row).filter(row=>!seen.has(row.role)&&seen.add(row.role));
}
export function toggleSuggestedRole(value,role,accept){
  const roles=splitRoles(value).filter(x=>x.toLowerCase()!==role.toLowerCase());
  if(accept)roles.push(role);
  return roles.join(', ');
}
