type Link = { label: string; href: string }
type Profile = {
  name: string; role: string; college: string; email: string; resume: string; links: Link[];
  timeline: { period: string; title: string; place: string }[];
}

export const profile: Profile = {
  name: 'Allen Francis',
  role: 'B.Tech Computer Science & Engineering Student',
  college: 'Viswajyothi College of Engineering and Technology',
  email: 'allenfrancis2005@gmail.com',
  resume: `${import.meta.env.BASE_URL}allen-francis-resume.pdf`,
  links: [
    { label: 'GitHub', href: 'https://github.com/Allen73737' },
    { label: 'LinkedIn', href: 'https://linkedin.com/in/allen-francis-b1950a2b6' },
  ],
  timeline: [
    { period: '2025 · JUN–JUL', title: 'Full Stack Development Intern', place: 'ICT Academy of Kerala' },
    { period: '2023–2027', title: 'B.Tech, Computer Science and Engineering', place: 'Viswajyothi College of Engineering and Technology' },
  ],
}

export type Project = {
  id: string; name: string; type: string; problem: string; role: string; contribution: string; tech: string[];
  audience: string; system: string; decision: string; result: string; demo: string;
  diagram: [string, string, string]; annotation: string; palette: [string, string, string];
}

export const projects: Project[] = [
  {
    id: 'smridge', name: 'SMRIDGE', type: 'IoT / APPLIED AI',
    problem: 'Making fridge sensor data useful for food management and recipe suggestions.',
    role: 'Team co-lead · AI & backend',
    contribution: 'I co-led a team of four and owned the backend and AI architecture, from sensor telemetry to recipe suggestions.',
    tech: ['Node.js', 'ESP32', 'Socket.IO', 'Groq'],
    audience: 'We built a smart food management system that combines sensor readings with recipe suggestions and gives administrators a way to monitor the device.',
    system: 'I built a seven-endpoint REST API secured with JWT. The Socket.IO dashboard tracks temperature, humidity, gas, and weight. For recipe suggestions, the retrieval pipeline uses OpenFoodFacts to ground the model’s responses.',
    decision: 'I chose a three-model Llama fallback chain through Groq rather than depending on one model. It added routing complexity but gave recipe generation another model to try when a rate limit was reached.',
    result: 'The dashboard surfaced four sensor streams and the recipe pipeline included three fallback models. The next thing I’d test is how often a fallback is needed and whether the recipe stays useful after the switch.',
    demo: 'https://smridge.vercel.app', diagram: ['ESP32 sensors', 'Node.js backend', 'Admin dashboard'], annotation: 'TEMPERATURE · HUMIDITY · GAS · WEIGHT', palette: ['#0c0e1c', '#bbb7ff', '#96d6ff'],
  },
  {
    id: 'job-portal', name: 'Job Portal Application', type: 'FULL STACK / APPLIED AI',
    problem: 'Giving job seekers, employers, and administrators separate workflows in a shared hiring platform.',
    role: 'Lead developer · backend',
    contribution: 'I owned the backend and role-based access control and built AI tools for candidates and employers.',
    tech: ['React', 'Express', 'MongoDB', 'Groq'],
    audience: 'We built one application for job seekers, employers, and administrators, with tools that support different parts of the hiring process.',
    system: 'A React frontend connects to a Node.js and Express backend backed by MongoDB. Groq-powered features include job matching, résumé and cover-letter tools, and an employer copilot with semantic search.',
    decision: 'I separated permissions by role instead of treating every authenticated user alike. That meant maintaining distinct permission rules, but kept the three workflows separate.',
    result: 'The implementation includes three roles, candidate and employer AI features, and real-time interview scheduling. I’d next compare suggested matches with a recruiter’s shortlist.',
    demo: 'https://job-portal07-l6kl.vercel.app', diagram: ['React frontend', 'Express + JWT', 'MongoDB'], annotation: 'ADMIN · EMPLOYER · JOB SEEKER', palette: ['#0c0e1c', '#eeeae8', '#94caff'],
  },
  {
    id: 'voltiq', name: 'VoltIQ', type: 'FULL STACK / ENERGY ANALYTICS',
    problem: 'Making electricity use readable at the appliance level.',
    role: 'Individual project · full stack',
    contribution: 'I built the Spring Boot backend, the React dashboard, and the reporting workflow independently.',
    tech: ['Spring Boot', 'React', 'PostgreSQL', 'JWT'],
    audience: 'I built VoltIQ to help someone inspecting electricity usage see individual appliances rather than only an aggregate total.',
    system: 'The React dashboard presents usage charts and connects to a Spring Boot backend with JWT authentication and PostgreSQL storage.',
    decision: 'I chose to surface appliance-level usage rather than only one total. That makes the interface more detailed, but lets the reader inspect which appliance a reading belongs to.',
    result: 'I implemented interactive dashboards, live usage charts, and automated reports. These reports show usage, not proof of energy savings.',
    demo: 'https://volt-iq-three.vercel.app', diagram: ['PostgreSQL', 'Spring Boot', 'React dashboard'], annotation: 'APPLIANCE USAGE · CHARTS · REPORTS', palette: ['#0c0e1c', '#eeeae8', '#94caff'],
  },
]
