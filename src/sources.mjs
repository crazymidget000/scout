// Public employer boards. Availability is checked at refresh, never assumed.
export const defaultSources = [
  ['greenhouse','stripe','Stripe'], ['greenhouse','airbnb','Airbnb'],
  ['greenhouse','cloudflare','Cloudflare'], ['greenhouse','hubspotjobs','HubSpot'],
  ['greenhouse','datadog','Datadog'], ['greenhouse','figma','Figma'],
  ['greenhouse','reddit','Reddit'], ['greenhouse','duolingo','Duolingo'],
  ['greenhouse','doordashusa','DoorDash'], ['greenhouse','coinbase','Coinbase'],
  ['greenhouse','brex','Brex'], ['greenhouse','affirm','Affirm'],
  ['greenhouse','sofi','SoFi'], ['greenhouse','robinhood','Robinhood'],
  ['greenhouse','instacart','Instacart'], ['greenhouse','lyft','Lyft'],
  ['greenhouse','warbyparker','Warby Parker'], ['greenhouse','gusto','Gusto'],
  ['greenhouse','chime','Chime'], ['greenhouse','block','Block'],
  ['ashby','plaid','Plaid'], ['lever','palantir','Palantir'],
  ['lever','spotify','Spotify'], ['lever','wealthfront','Wealthfront'],
  ['lever','netflix','Netflix'], ['lever','zoox','Zoox'],
  ['lever','mistral','Mistral AI'],
  ['greenhouse','verkada','Verkada'],
  ['greenhouse','mongodb','MongoDB'], ['greenhouse','toast','Toast'],
  ['greenhouse','samsara','Samsara'], ['greenhouse','okta','Okta'],
  ['greenhouse','asana','Asana'], ['ashby','notion','Notion'],
  ['greenhouse','pinterest','Pinterest'], ['greenhouse','discord','Discord'],
  ['greenhouse','twilio','Twilio'], ['greenhouse','gitlab','GitLab'],
  ['greenhouse','elastic','Elastic'], ['greenhouse','databricks','Databricks'],
  ['greenhouse','wayfair','Wayfair'], ['greenhouse','chewy','Chewy'],
  ['greenhouse','hellofresh','HelloFresh'], ['greenhouse','peloton','Peloton'],
  ['lever','ro','Ro'], ['greenhouse','oscar','Oscar Health'],
  ['greenhouse','flatironhealth','Flatiron Health'],
  ['greenhouse','flexport','Flexport'], ['greenhouse','spacex','SpaceX'],
  ['greenhouse','andurilindustries','Anduril'],
  ['lever','lendingclub','LendingClub'], ['lever','nielsen','Nielsen']
].map(([type,slug,company]) => ({id:`${type}:${slug}`,type,slug,company}));

export function validateSource(value) {
  if (!value || !['greenhouse','lever','ashby'].includes(value.type) || !/^[a-z0-9_-]{1,80}$/.test(value.slug || '') || typeof value.company !== 'string' || !value.company.trim() || value.company.length > 100) throw new Error('Choose Greenhouse, Lever or Ashby, a valid board ID, and a company name.');
  return {type:value.type,slug:value.slug,company:value.company.trim(),id:`${value.type}:${value.slug}`};
}
export function sourceURL(source) {
  validateSource(source);
  if(source.type==='ashby')return `https://api.ashbyhq.com/posting-api/job-board/${source.slug}?includeCompensation=true`;
  return source.type === 'greenhouse'
    ? `https://boards-api.greenhouse.io/v1/boards/${source.slug}/jobs?content=true`
    : `https://api.lever.co/v0/postings/${source.slug}?mode=json`;
}
