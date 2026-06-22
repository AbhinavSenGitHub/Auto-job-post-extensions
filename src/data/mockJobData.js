/**
 * Placeholder job used until a real data source (backend / popup form) is
 * wired into JobService.getJobData().
 */
export const mockJobData = {
  id: 1,
  title: 'Frontend Developer',
  company: 'Tech Corp',
  description:
    'We are looking for a passionate Frontend Developer to join our growing engineering team. You will build and maintain responsive, high-performance web applications using modern JavaScript frameworks, collaborate closely with designers and backend engineers, and help ship features that delight our users.\n\nResponsibilities:\n* Develop and maintain user-facing features with React.js\n* Manage application state using Redux Toolkit\n* Write clean, reusable, and well-tested JavaScript\n* Build responsive layouts with HTML and CSS\n\nRequirements:\n* Strong experience with React.js and modern JavaScript (ES6+)\n* Hands-on experience with Redux Toolkit\n* Solid understanding of HTML5 and CSS3\n* Good communication and problem-solving skills',
  location: 'Bengaluru',
  jobType: 'Full-time',
  experienceLevel: 'Mid-Senior level',

  // ---- Naukri first page (hiring.naukri.com) ----
  // Department + Role are dependent dropdowns. Role must belong to the chosen
  // Department; if the value below isn't in Naukri's list the engine falls back
  // to the first valid role option.
  department: 'Engineering - Software & QA',
  role: 'Software Development',
  // Work experience range (years) — two number inputs on the page.
  minExperience: '2',
  maxExperience: '5',
  // Annual salary — fixed pick-list dropdowns. Values MUST match Naukri's
  // option text exactly: "50,000".."90,000", then "1 lac", "1.25 lacs",
  // "1.5 lacs", "2 lacs", ... "5 lacs" ... "10 lacs".
  currency: 'INR',
  salaryMin: '5 lacs',
  salaryMax: '10 lacs',
  // Work mode pill: 'In office' | 'Hybrid' | 'Remote'.
  workMode: 'In office',

  // ---- Naukri page 2 (Preferred candidate details) ----
  // Skills — each is typed and added as a chip (picked from autocomplete, or
  // added as free text via Enter if no suggestion matches).
  skills: ['React.js', 'JavaScript', 'Redux', 'HTML', 'CSS'],
  // Educational qualification — top-level option, no specialization submenu.
  education: 'Any Graduate',
  // Candidate's industry to hire from (dropdown option text).
  preferredIndustry: 'IT Services & Consulting',

  // ---- Naukri page 3 (Job description) ----
  // "Job details" textarea — Naukri caps this at 250 chars (keep it short).
  naukriJobDetails:
    'Build and maintain responsive web apps with React.js, Redux, JavaScript, HTML and CSS. Collaborate with designers and backend engineers to ship user-facing features.',
  // "Add candidate profile details" — optional, max 200 chars.
  candidateProfile:
    'Strong React.js and modern JavaScript (ES6+), Redux Toolkit, HTML5 and CSS3. Good communication and problem-solving skills.',
  // "Perks and benefits" — optional, max 50 chars.
  perks: 'Health insurance, flexible hours, paid leave',

  // ---- Naukri page 4 (Screening questions) ----
  // How many of Naukri's "Suggested questions" to auto-add on that step.
  screeningQuestionCount: 3,
};
