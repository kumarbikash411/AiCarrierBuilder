export const JOB_CATEGORIES = [
  'All jobs', 'Full-time', 'Part-time', 'Freelance', 'Remote', 'Internships', 'Government', 'Bank jobs',
];

export const JOB_REGIONS = ['All regions', 'Global', 'India', 'US & Canada', 'UK & Europe', 'Australia & NZ', 'Gulf'];

const GENERAL = ['Full-time', 'Part-time', 'Remote', 'Internships'];

export const JOB_PLATFORMS = [
  { name: 'LinkedIn Jobs', region: 'Global', modes: GENERAL, search: 'linkedin' },
  { name: 'Indeed', region: 'Global', modes: GENERAL, search: 'indeed' },
  { name: 'Glassdoor', region: 'Global', modes: ['Full-time', 'Part-time', 'Remote'], search: 'glassdoor' },
  { name: 'Google Jobs search', region: 'Global', modes: GENERAL, search: 'google' },
  { name: 'Jooble', region: 'Global', modes: GENERAL, search: 'jooble' },
  { name: 'Adzuna', region: 'UK & Europe', modes: GENERAL, search: 'adzuna' },
  { name: 'ZipRecruiter', region: 'US & Canada', modes: GENERAL, search: 'ziprecruiter' },
  { name: 'Monster', region: 'US & Canada', modes: ['Full-time', 'Part-time', 'Remote'], search: 'monster' },
  { name: 'SimplyHired', region: 'US & Canada', modes: ['Full-time', 'Part-time', 'Remote'], search: 'simplyhired' },
  { name: 'Dice (technology)', region: 'US & Canada', modes: ['Full-time', 'Contract', 'Remote'], search: 'dice' },
  { name: 'Wellfound (startups)', region: 'Global', modes: ['Full-time', 'Internships', 'Remote'], search: 'wellfound' },
  { name: 'Handshake (students)', region: 'US & Canada', modes: ['Internships', 'Part-time', 'Full-time'], search: 'handshake' },
  { name: 'Snagajob', region: 'US & Canada', modes: ['Part-time', 'Full-time'], search: 'snagajob' },
  { name: 'Naukri', region: 'India', modes: ['Full-time', 'Part-time', 'Remote'], search: 'naukri' },
  { name: 'foundit', region: 'India', modes: ['Full-time', 'Part-time', 'Remote'], search: 'foundit' },
  { name: 'Apna', region: 'India', modes: ['Full-time', 'Part-time'], search: 'apna' },
  { name: 'WorkIndia', region: 'India', modes: ['Full-time', 'Part-time'], search: 'workindia' },
  { name: 'Internshala', region: 'India', modes: ['Internships', 'Part-time', 'Full-time'], search: 'internshala' },
  { name: 'Freshersworld', region: 'India', modes: ['Internships', 'Full-time'], search: 'freshersworld' },
  { name: 'TimesJobs', region: 'India', modes: ['Full-time', 'Part-time'], search: 'timesjobs' },
  { name: 'Shine', region: 'India', modes: ['Full-time', 'Part-time'], search: 'shine' },
  { name: 'Hirist (technology)', region: 'India', modes: ['Full-time', 'Contract'], search: 'hirist' },
  { name: 'IIMJobs (management)', region: 'India', modes: ['Full-time'], search: 'iimjobs' },
  { name: 'National Career Service', region: 'India', modes: ['Government', 'Full-time', 'Part-time'], search: 'ncs' },
  { name: 'Employment News', region: 'India', modes: ['Government'], search: 'employment-news' },
  { name: 'IBPS', region: 'India', modes: ['Bank jobs', 'Government'], search: 'ibps' },
  { name: 'SBI Careers', region: 'India', modes: ['Bank jobs', 'Government'], search: 'sbi' },
  { name: 'SSC', region: 'India', modes: ['Government'], search: 'ssc' },
  { name: 'UPSC', region: 'India', modes: ['Government'], search: 'upsc' },
  { name: 'Reed', region: 'UK & Europe', modes: GENERAL, search: 'reed' },
  { name: 'Totaljobs', region: 'UK & Europe', modes: ['Full-time', 'Part-time', 'Contract'], search: 'totaljobs' },
  { name: 'EURES (EU jobs)', region: 'UK & Europe', modes: ['Full-time', 'Part-time', 'Internships'], search: 'eures' },
  { name: 'StepStone', region: 'UK & Europe', modes: ['Full-time', 'Part-time'], search: 'stepstone' },
  { name: 'Canada Job Bank', region: 'US & Canada', modes: ['Full-time', 'Part-time', 'Government'], search: 'jobbank' },
  { name: 'SEEK', region: 'Australia & NZ', modes: ['Full-time', 'Part-time', 'Contract'], search: 'seek' },
  { name: 'Bayt', region: 'Gulf', modes: ['Full-time', 'Part-time'], search: 'bayt' },
  { name: 'GulfTalent', region: 'Gulf', modes: ['Full-time', 'Contract'], search: 'gulftalent' },
  { name: 'Naukrigulf', region: 'Gulf', modes: ['Full-time', 'Part-time'], search: 'naukrigulf' },
  { name: 'Remote OK', region: 'Global', modes: ['Remote', 'Full-time', 'Contract'], search: 'remoteok' },
  { name: 'We Work Remotely', region: 'Global', modes: ['Remote', 'Full-time', 'Contract'], search: 'weworkremotely' },
  { name: 'Remotive', region: 'Global', modes: ['Remote', 'Full-time', 'Contract'], search: 'remotive' },
  { name: 'Himalayas', region: 'Global', modes: ['Remote', 'Full-time', 'Contract'], search: 'himalayas' },
  { name: 'FlexJobs', region: 'Global', modes: ['Remote', 'Part-time', 'Full-time', 'Contract'], search: 'flexjobs' },
  { name: 'Working Nomads', region: 'Global', modes: ['Remote', 'Full-time', 'Contract'], search: 'workingnomads' },
  { name: 'Upwork', region: 'Global', modes: ['Freelance', 'Contract'], search: 'upwork' },
  { name: 'Fiverr', region: 'Global', modes: ['Freelance', 'Contract'], search: 'fiverr' },
  { name: 'Freelancer.com', region: 'Global', modes: ['Freelance', 'Contract'], search: 'freelancer' },
  { name: 'PeoplePerHour', region: 'UK & Europe', modes: ['Freelance', 'Contract'], search: 'peopleperhour' },
  { name: 'Guru', region: 'US & Canada', modes: ['Freelance', 'Contract'], search: 'guru' },
  { name: 'Contra', region: 'Global', modes: ['Freelance', 'Contract'], search: 'contra' },
  { name: 'Toptal', region: 'Global', modes: ['Freelance', 'Contract'], search: 'toptal' },
];

export const JOB_SUGGESTIONS = {
  'All jobs': ['Java Developer', 'Customer Support', 'Data Analyst', 'Sales Associate'],
  'Full-time': ['Java Developer', 'Full Stack Developer', 'Data Analyst', 'Customer Support'],
  'Part-time': ['Customer Support', 'Tutor', 'Retail Assistant', 'Data Entry', 'Delivery Partner'],
  Freelance: ['Web Developer', 'Graphic Designer', 'Content Writer', 'Video Editor', 'Virtual Assistant'],
  Remote: ['Remote Java Developer', 'Remote Customer Support', 'Virtual Assistant', 'Content Writer'],
  Internships: ['Software Engineering Intern', 'Marketing Intern', 'Data Analyst Intern', 'Design Intern'],
  Government: ['SSC CGL', 'UPSC', 'Railway Recruitment', 'State Government Jobs'],
  'Bank jobs': ['SBI PO', 'IBPS PO', 'Bank Clerk', 'RBI Assistant'],
};

const slug = (value) => encodeURIComponent(value.trim().toLowerCase().replace(/\s+/g, '-'));

export function buildJobSearchUrl(platform, keywords, location = '') {
  if (platform.url) return platform.url;
  const q = encodeURIComponent(keywords.trim());
  const loc = encodeURIComponent(location.trim());
  const safeSlug = slug(keywords);
  switch (platform.search) {
    case 'linkedin': return `https://www.linkedin.com/jobs/search/?keywords=${q}&location=${loc}`;
    case 'indeed': return `https://www.indeed.com/jobs?q=${q}&l=${loc}`;
    case 'glassdoor': return `https://www.glassdoor.com/Job/jobs.htm?sc.keyword=${q}`;
    case 'google': return `https://www.google.com/search?q=${q}+jobs`;
    case 'jooble': return `https://jooble.org/SearchResult?ukw=${q}&loc=${loc}`;
    case 'adzuna': return `https://www.adzuna.com/search?q=${q}`;
    case 'ziprecruiter': return `https://www.ziprecruiter.com/jobs-search?search=${q}&location=${loc}`;
    case 'monster': return `https://www.monster.com/jobs/search?q=${q}&where=${loc}`;
    case 'simplyhired': return `https://www.simplyhired.com/search?q=${q}&l=${loc}`;
    case 'dice': return `https://www.dice.com/jobs?q=${q}&location=${loc}`;
    case 'wellfound': return `https://wellfound.com/jobs?query=${q}`;
    case 'handshake': return `https://app.joinhandshake.com/stu/postings?query=${q}`;
    case 'snagajob': return `https://www.snagajob.com/search?q=${q}&l=${loc}`;
    case 'naukri': return `https://www.naukri.com/${safeSlug}-jobs`;
    case 'foundit': return `https://www.foundit.in/search/${safeSlug}-jobs`;
    case 'apna': return `https://apna.co/jobs?search=${q}`;
    case 'workindia': return 'https://www.workindia.in/';
    case 'internshala': return `https://internshala.com/internships/keywords-${safeSlug}/`;
    case 'freshersworld': return 'https://www.freshersworld.com/jobs';
    case 'timesjobs': return `https://www.timesjobs.com/candidate/job-search.html?searchType=personalizedSearch&txtKeywords=${q}`;
    case 'shine': return `https://www.shine.com/job-search/${safeSlug}-jobs`;
    case 'hirist': return `https://www.hirist.tech/`;
    case 'iimjobs': return 'https://www.iimjobs.com/';
    case 'ncs': return `https://www.ncs.gov.in/job-seeker/SearchJobs.aspx?search=${q}`;
    case 'employment-news': return 'https://www.employmentnews.gov.in/';
    case 'ibps': return 'https://www.ibps.in/';
    case 'sbi': return 'https://sbi.co.in/web/careers/current-openings';
    case 'ssc': return 'https://ssc.gov.in/';
    case 'upsc': return 'https://www.upsc.gov.in/recruitment/recruitment-advertisement';
    case 'reed': return `https://www.reed.co.uk/jobs/${safeSlug}-jobs`;
    case 'totaljobs': return `https://www.totaljobs.com/jobs/${safeSlug}`;
    case 'eures': return 'https://eures.europa.eu/index_en';
    case 'stepstone': return `https://www.stepstone.com/jobs/${safeSlug}`;
    case 'jobbank': return `https://www.jobbank.gc.ca/jobsearch/jobsearch?searchstring=${q}&locationstring=${loc}`;
    case 'seek': return `https://www.seek.com.au/jobs?keywords=${q}&where=${loc}`;
    case 'bayt': return `https://www.bayt.com/en/international/jobs/?q=${q}`;
    case 'gulftalent': return `https://www.gulftalent.com/jobs?search=${q}`;
    case 'naukrigulf': return `https://www.naukrigulf.com/${safeSlug}-jobs`;
    case 'remoteok': return `https://remoteok.com/remote-${safeSlug}-jobs`;
    case 'weworkremotely': return `https://weworkremotely.com/remote-jobs/search?term=${q}`;
    case 'remotive': return `https://remotive.com/remote-jobs?search=${q}`;
    case 'himalayas': return `https://himalayas.app/jobs?search=${q}`;
    case 'flexjobs': return `https://www.flexjobs.com/search?search=${q}`;
    case 'workingnomads': return `https://www.workingnomads.com/jobs?search=${q}`;
    case 'upwork': return `https://www.upwork.com/nx/search/jobs/?q=${q}`;
    case 'fiverr': return `https://www.fiverr.com/search/gigs?query=${q}`;
    case 'freelancer': return `https://www.freelancer.com/jobs/?keyword=${q}`;
    case 'peopleperhour': return `https://www.peopleperhour.com/freelance-jobs?keywords=${q}`;
    case 'guru': return `https://www.guru.com/d/jobs/skill/${safeSlug}/`;
    case 'contra': return 'https://contra.com/jobs';
    case 'toptal': return 'https://www.toptal.com/freelance-jobs';
    default: return 'https://www.google.com/search?q=' + q + '+jobs';
  }
}
