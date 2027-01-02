const base = import.meta.env.BASE_URL;

export const profile = {
  name: "Allen Francis",
  role: "B.Tech Computer Science and Engineering, minor in Electronics and Communication",
  college: "Viswajyothi College of Engineering and Technology",
  university: "APJ Abdul Kalam Technological University",
  place: "Muvattupuzha, Kerala, India",
  email: "allenfrancis2005@gmail.com",
  resume: `${base}allen-francis-resume.pdf`,
  links: [
    { label: "GitHub", href: "https://github.com/Allen73737" },
    { label: "LinkedIn", href: "https://linkedin.com/in/allen-francis-b1950a2b6" },
  ],
};

export type Field = "AI" | "Full stack" | "IoT" | "Mobile" | "Desktop" | "3D";
export const fields: Field[] = ["AI", "Full stack", "IoT", "Mobile", "Desktop", "3D"];
export type Project = {
  id: string;
  name: string;
  /** What it is, in a few words. */
  type: string;
  fields: Field[];
  /** How far along it is, in the CV's own terms. */
  status: "Live" | "Completed" | "Final development stage" | "Partially completed";
  role?: string;
  /** One line for posters and search. */
  line: string;
  about: string;
  /** What is in it. */
  parts: string[];
  stack: [group: string, tools: string][];
  code: { label: string; href: string }[];
  demo?: string;
  /** The architecture drawing. */
  diagram: [string, string, string];
  annotation: string;
  /** Written up in full only for the three the film is about. */
  study?: { contribution: string; system: string; decision: string; result: string };
};
const git = (repo: string, label = "GitHub") => ({ label, href: `https://github.com/Allen73737/${repo}` });

export const projects: Project[] = [
  {
    id: "smridge",
    name: "SMRIDGE",
    type: "Smart food management",
    fields: ["IoT", "AI", "Full stack", "Mobile"],
    status: "Live",
    role: "Team lead, backend and AI",
    line: "A fridge that knows what is inside it, and what to cook.",
    about:
      "An IoT food-management system: a smart refrigerator prototype, a mobile app, a web dashboard and AI-assisted food features.",
    parts: [
      "ESP32 streams for temperature, humidity, gas and weight",
      "A real-time Socket.IO dashboard",
      "REST services secured with JWT",
      "Recipe suggestions grounded in OpenFoodFacts data, with a multi-model Llama fallback",
    ],
    stack: [
      ["Frontend", "Flutter, React"],
      ["Backend", "Node.js, Express, REST APIs, Socket.IO"],
      ["Database and auth", "MongoDB, JWT"],
      ["AI and data", "Groq API, Llama models, RAG, OpenFoodFacts"],
      ["Hardware", "ESP32, temperature, humidity, gas and weight sensing"],
    ],
    code: [git("smridge_web")],
    demo: "https://smridge.vercel.app",
    diagram: ["ESP32 sensors", "Node.js backend", "Admin dashboard"],
    annotation: "TEMPERATURE · HUMIDITY · GAS · WEIGHT",
    study: {
      contribution:
        "I co-led a team of four and owned the backend and AI architecture, from sensor telemetry to recipe suggestions.",
      system:
        "I built a seven-endpoint REST API secured with JWT. The Socket.IO dashboard tracks temperature, humidity, gas, and weight. For recipe suggestions, the retrieval pipeline uses OpenFoodFacts to ground the model’s responses.",
      decision:
        "I chose a three-model Llama fallback chain through Groq rather than depending on one model. It added routing complexity but gave recipe generation another model to try when a rate limit was reached.",
      result:
        "The dashboard surfaced four sensor streams and the recipe pipeline included three fallback models. The next thing I’d test is how often a fallback is needed and whether the recipe stays useful after the switch.",
    },
  },
  {
    id: "joblerix",
    name: "Joblerix",
    type: "AI-assisted job portal",
    fields: ["Full stack", "AI"],
    status: "Live",
    role: "Lead developer, backend",
    line: "One hiring platform. Three sides of the door.",
    about: "A multi-role recruitment platform for administrators, employers and job seekers.",
    parts: [
      "Role-based access for three kinds of user",
      "Job and candidate matching, résumé optimisation and cover letters",
      "A career coach for candidates, candidate insights for employers",
      "Semantic search and interview scheduling",
    ],
    stack: [
      ["Frontend", "React"],
      ["Backend", "Node.js, Express"],
      ["Database and auth", "MongoDB, JWT"],
      ["AI", "Groq API, Llama fallback workflow, semantic search"],
      ["Real-time", "Socket.IO"],
    ],
    code: [git("job_portal07")],
    demo: "https://job-portal07-l6kl.vercel.app",
    diagram: ["React frontend", "Express + JWT", "MongoDB"],
    annotation: "ADMIN · EMPLOYER · JOB SEEKER",
    study: {
      contribution:
        "I owned the backend and role-based access control and built AI tools for candidates and employers.",
      system:
        "A React frontend connects to a Node.js and Express backend backed by MongoDB. Groq-powered features include job matching, résumé and cover-letter tools, and an employer copilot with semantic search.",
      decision:
        "I separated permissions by role instead of treating every authenticated user alike. That meant maintaining distinct permission rules, but kept the three workflows separate.",
      result:
        "The implementation includes three roles, candidate and employer AI features, and real-time interview scheduling. I’d next compare suggested matches with a recruiter’s shortlist.",
    },
  },
  {
    id: "voltiq",
    name: "VoltIQ",
    type: "Smart energy analytics",
    fields: ["Full stack"],
    status: "Live",
    role: "Individual project",
    line: "Finds the appliance behind the bill.",
    about: "A full-stack energy analytics application for appliance-wise electricity monitoring.",
    parts: [
      "Appliance and session tracking",
      "Interactive dashboards and live usage charts",
      "Automated report generation",
      "JWT authentication",
    ],
    stack: [
      ["Frontend", "React"],
      ["Backend", "Java, Spring Boot, REST APIs"],
      ["Database", "PostgreSQL"],
      ["Persistence and security", "JPA/Hibernate, Flyway, JWT"],
    ],
    code: [git("VoltIQ")],
    demo: "https://volt-iq-three.vercel.app",
    diagram: ["PostgreSQL", "Spring Boot", "React dashboard"],
    annotation: "APPLIANCE USAGE · CHARTS · REPORTS",
    study: {
      contribution:
        "I built the Spring Boot backend, the React dashboard, and the reporting workflow independently.",
      system:
        "The React dashboard presents usage charts and connects to a Spring Boot backend with JWT authentication and PostgreSQL storage.",
      decision:
        "I chose to surface appliance-level usage rather than only one total. That makes the interface more detailed, but lets the reader inspect which appliance a reading belongs to.",
      result:
        "I implemented interactive dashboards, live usage charts, and automated reports. These reports show usage, not proof of energy savings.",
    },
  },
  {
    id: "notteodo",
    name: "NOTtEodo",
    type: "Personal productivity ecosystem",
    fields: ["Mobile", "Full stack", "AI", "3D"],
    status: "Completed",
    line: "Everything you carry in your head, packed in one box.",
    about:
      "A privacy-focused personal organiser for notes, tasks, habits, expenses, wardrobe, moodboards, voice memos, focus sessions and travel. A companion website carries the documentation and the app download.",
    parts: [
      "A mobile app that mixes Bento and Swiss Editorial layouts, and works local-first",
      "NODO, an AI assistant that knows the context",
      "Budget envelopes, habit heatmaps and home-screen widgets",
      "A website with a 3D product story, an in-browser app simulator and a secured admin portal",
    ],
    stack: [
      ["Mobile", "Flutter, Dart, Android"],
      ["Website", "Next.js 16, React 19, TypeScript, Tailwind CSS"],
      ["3D and interaction", "Three.js, React Three Fiber"],
      ["Backend and data", "Supabase, Supabase SSR"],
      ["Tooling", "pnpm, design tokens and content shared between app and site"],
    ],
    code: [git("NOTtEodo", "App code"), git("NOTtEodo_web", "Website code")],
    diagram: ["Flutter app", "Supabase", "Next.js site"],
    annotation: "NOTES · HABITS · BUDGETS · TRAVEL",
  },
  {
    id: "detecto",
    name: "Detecto",
    type: "Fraud and scam detection",
    fields: ["AI", "Full stack"],
    status: "Final development stage",
    line: "It reads the message before you take the bait.",
    about:
      "A fraud and scam analysis system that assesses text, images, screenshots, URLs, QR codes, email metadata and websites, and explains each result with a confidence score.",
    parts: [
      "NLP, OCR, machine-learning classification and threat intelligence in one assessment",
      "Confidence scores with explainable results",
      "Web application, API gateway and AI service",
      "A browser extension and developer SDKs",
    ],
    stack: [
      ["Frontend", "React 18, Vite, TypeScript"],
      ["Backend and API", "Node.js, Express, TypeScript, MongoDB"],
      ["AI service", "Python, FastAPI, OCR, NLP, ML classification, YARA"],
      ["Security", "URL and domain analysis, threat intelligence, SSRF safeguards"],
      ["Browser and SDK", "Manifest V3, Python SDK, JavaScript/TypeScript SDK"],
    ],
    code: [git("Detecto_Web")],
    diagram: ["Web + extension", "API gateway", "Python AI service"],
    annotation: "TEXT · IMAGE · URL · QR · EMAIL",
  },
  {
    id: "pexveth",
    name: "PexVeth",
    type: "AI engineering platform",
    fields: ["AI", "Desktop"],
    status: "Final development stage",
    line: "Chat, studio and API, wired into one machine.",
    about:
      "A unified AI engineering platform in three parts: PexVeth AI Chat, PexVeth Studio, an agentic development environment, and PexVeth API, an API hub. It is designed for local and cloud models together.",
    parts: [
      "Chat across several AI providers",
      "Project editing, code intelligence, terminal and Git workflows",
      "Agent proposals that the user reviews before they apply",
      "A local API gateway that speaks the OpenAI format",
    ],
    stack: [
      ["Desktop and UI", "Tauri 2, React, TypeScript"],
      ["Local runtime", "Rust"],
      ["Backend", "Fastify, Node.js"],
      ["Models", "OpenAI-compatible APIs, Ollama, LM Studio, hosted providers"],
      ["Tooling", "pnpm"],
    ],
    code: [git("PexVeth")],
    diagram: ["Tauri desktop", "Fastify gateway", "Local + cloud AI"],
    annotation: "CHAT · STUDIO · API",
  },
  {
    id: "leknowde",
    name: "LeKnowde",
    type: "Repository intelligence",
    fields: ["AI", "Full stack"],
    status: "Final development stage",
    line: "Every codebase is a library. This one has an index.",
    about:
      "A self-hostable platform that analyses software repositories and turns their structure into something you can explore.",
    parts: [
      "Indexes files, symbols, imports, routes, entities and dependencies",
      "Builds architecture graphs and flags risk and change impact",
      "Hybrid search and a RAG assistant that cites its sources",
      "Documentation grounded in evidence, policy guardrails and exports",
    ],
    stack: [
      ["Frontend", "Next.js 15, React 19, TypeScript, Tailwind CSS"],
      ["Backend", "Go, Gin"],
      ["AI and code analysis", "Python, FastAPI, Tree-sitter, LiteLLM, Groq, Gemini"],
      ["Data", "PostgreSQL, SQLite"],
      ["Quality", "Documented API tests and browser smoke tests"],
    ],
    code: [git("Leknowde")],
    diagram: ["Next.js app", "Go + Gin API", "Python analysis"],
    annotation: "INDEX · GRAPH · SEARCH · CITE",
  },
  {
    id: "zynckle",
    name: "Zynckle",
    type: "Collaborative research workspace",
    fields: ["Full stack", "AI"],
    status: "Final development stage",
    line: "Many hands. One page. No collisions.",
    about:
      "A collaborative workspace for project planning, real-time documentation, code exploration and research.",
    parts: [
      "Documents that several people edit at once, using Yjs CRDTs",
      "Tasks, Kanban boards and natural-language capture",
      "A RAG assistant that knows the workspace and cites its sources",
      "LaTeX authoring and PDF generation, code editing and role-based workspaces",
    ],
    stack: [
      ["Frontend", "React 18, TypeScript, Vite, Tailwind CSS"],
      ["Editor and collaboration", "Tiptap, Yjs, CodeMirror 6"],
      ["Backend", "Java 17, Spring Boot 3.4, Spring Security"],
      ["Database", "H2, PostgreSQL, JPA, Flyway"],
      ["Documents", "Native Java vector-PDF engine"],
    ],
    code: [git("zynckle")],
    diagram: ["Tiptap + Yjs", "Spring Boot", "PostgreSQL"],
    annotation: "WRITE · PLAN · CODE · PUBLISH",
  },
  {
    id: "astryx",
    name: "Astryx",
    type: "AI desktop assistant",
    fields: ["AI", "Desktop"],
    status: "Completed",
    line: "Say it out loud. The PC does the rest, once you approve.",
    about:
      "A Windows desktop AI assistant with an Electron HUD and a Python backend. Sensitive actions always ask first.",
    parts: [
      "Voice interaction with local speech processing",
      "Routing across several AI providers",
      "A coding workspace that explains and reviews code, with agent-assisted changes",
      "Desktop automation through approved actions, task replay, and optional phone control through Telegram",
    ],
    stack: [
      ["Desktop UI", "Electron, React 18, Zustand"],
      ["Backend", "Python, FastAPI, WebSockets"],
      ["Local memory", "ChromaDB"],
      ["Voice", "PyAudio, voice activity detection"],
      ["AI and automation", "Groq, Gemini, OpenRouter, Windows automation/COM"],
    ],
    code: [git("astryx-ai-assistant")],
    diagram: ["Electron HUD", "FastAPI + sockets", "Windows actions"],
    annotation: "LISTEN · ROUTE · ASK · ACT",
  },
  {
    id: "aquasentinel",
    name: "AquaSentinel",
    type: "River health intelligence",
    fields: ["AI", "Full stack", "3D"],
    status: "Completed",
    line: "Somebody should keep watch over the Periyar.",
    about:
      "An environmental monitoring concept for the Periyar River Basin, with an interactive 3D view of the river. Its clean-up and emergency-alert workflows are simulated.",
    parts: [
      "Water-quality telemetry across several parameters",
      "Interactive 3D river visualisation",
      "Water-quality classification, anomaly and risk analysis",
      "Predicted trajectories, with simulated remediation and alerts",
    ],
    stack: [
      ["Frontend", "React, TypeScript, Vite, Tailwind CSS"],
      ["Visualisation", "Three.js"],
      ["Backend", "Python, Flask"],
    ],
    code: [git("AquaSentinel---water-quality-ai-agent")],
    diagram: ["Water telemetry", "Flask analysis", "3D river"],
    annotation: "MEASURE · CLASSIFY · PREDICT",
  },
  {
    id: "packsmart",
    name: "PackSmart AI",
    type: "Travel packing assistant",
    fields: ["AI"],
    status: "Completed",
    line: "Tell it where you are going. It tells you what to bring.",
    about:
      "A packing assistant that ranks what to bring from the destination, weather, purpose, activities and luggage limits.",
    parts: [
      "Weighted scoring and quantity rules",
      "Every item marked essential, recommended or optional",
      "Checklist progress with text and Markdown exports",
      "A documented suite of 19 Pytest tests",
    ],
    stack: [
      ["Application", "Python 3.11, Streamlit"],
      ["Testing", "Pytest"],
      ["Document export", "ReportLab"],
    ],
    code: [git("PackSmartAi")],
    diagram: ["Trip details", "Weighted scoring", "Packing list"],
    annotation: "ESSENTIAL · RECOMMENDED · OPTIONAL",
  },
  {
    id: "mountaineer-mallu",
    name: "Mountaineer Mallu",
    type: "Hiking community",
    fields: ["Full stack"],
    status: "Completed",
    line: "From Kerala to the Alps, in Malayalam.",
    about:
      "A community platform concept for Malayalam speakers who hike, built around shared experiences in the European Alps.",
    parts: [
      "A visually rich web experience",
      "Real-time and community features",
      "A full-stack architecture with Redis and Docker",
    ],
    stack: [
      ["Frontend", "React, TypeScript, Vite, Tailwind CSS"],
      ["Backend and real-time", "Node.js, Socket.IO"],
      ["Data and infrastructure", "MongoDB, Redis, Docker"],
    ],
    code: [git("mountaineer_mallu")],
    diagram: ["React frontend", "Node + Socket.IO", "MongoDB + Redis"],
    annotation: "HIKES · PEOPLE · STORIES",
  },
  {
    id: "fs1x",
    name: "FS1 X",
    type: "Smartwatch companion",
    fields: ["Mobile", "IoT", "AI"],
    status: "Partially completed",
    line: "The watch stays the same. The phone learns to talk to it.",
    about:
      "An independent Android companion for the Fastrack Revoltt FS1 Pro smartwatch. It does not replace or modify the watch firmware, and its hardware features are at different stages of validation.",
    parts: [
      "Talks to the watch over Bluetooth Low Energy",
      "A watch-face studio",
      "Productivity and fitness tools on the phone, and access to selected watch data",
      "Optional AI tools through providers the user sets up",
    ],
    stack: [
      ["Platform", "Android SDK"],
      ["Connectivity", "Bluetooth Low Energy"],
      ["Languages", "Kotlin/Java"],
      ["AI providers", "Gemini, Groq, OpenRouter"],
    ],
    code: [git("FS1X")],
    diagram: ["Smartwatch", "Bluetooth LE", "Android app"],
    annotation: "FACES · FITNESS · FOCUS",
  },
  {
    id: "alphin",
    name: "Alphin Francis",
    type: "Robotics engineer’s portfolio",
    fields: ["Full stack", "3D"],
    status: "Completed",
    line: "A portfolio with an arm you can move.",
    about:
      "A portfolio website for a robotics and automation engineer, built around a custom robotic arm drawn in 3D on a canvas.",
    parts: [
      "An interactive inverse-kinematics lab",
      "English and German, recruiter mode and an in-browser CV viewer",
      "An admin studio that reads résumés with PDF text extraction and OCR",
      "Versioned publishing, enquiries and real-time chat",
    ],
    stack: [
      ["Frontend", "React 18, TypeScript, Vite, Tailwind CSS"],
      ["Visuals and motion", "HTML5 Canvas, Motion, Lenis"],
      ["Documents and OCR", "pdfjs-dist, Tesseract.js"],
      ["Backend and hosting", "Back4App / Parse Server, Netlify"],
    ],
    code: [git("alphin-portfolio-web")],
    demo: "https://alphinfrancis.netlify.app",
    diagram: ["Canvas + React", "Parse Server", "Admin studio"],
    annotation: "JOINTS · ANGLES · REACH",
  },
];
export const cover = (i: number) => `${base}project-${i}.webp`;

export const skills: [group: string, list: string][] = [
  ["Languages", "Java, Python, JavaScript, TypeScript, Dart, C, PHP"],
  ["Frontend and mobile", "React, Next.js, Flutter, HTML5, CSS3, Tailwind CSS, Framer Motion, Three.js"],
  ["Backend and APIs", "Node.js, Express, Java Spring Boot, FastAPI, Go, Gin, Fastify, REST APIs, WebSockets"],
  ["Databases", "PostgreSQL, MongoDB, SQLite, H2, Firebase, Supabase, Redis, ChromaDB"],
  ["AI", "LLM and API integration, RAG, semantic search, prompt engineering, OCR and NLP integration, model routing and fallback"],
  ["IoT and connectivity", "ESP32, sensor integration, Bluetooth Low Energy, Socket.IO, hardware–software integration"],
  ["Tools and platforms", "Git, GitHub, Docker, Vite, Tauri, Electron, Streamlit, Flyway, Netlify, Vercel"],
  ["Testing", "Pytest, documented API and browser smoke tests, debugging and validation"],
  ["Practices", "Object-oriented programming, role-based access control, database modelling, Agile workflows, modular application design"],
];

export const internship = {
  title: "Full Stack Development Intern",
  place: "ICT Academy of Kerala",
  when: "June – July 2025",
  points: [
    "Built full-stack applications with React, Node.js, Express and MongoDB in structured Agile sprints.",
    "Practised REST API development and integration across the frontend, backend and database layers.",
    "Took part in code reviews, and applied component-based architecture and state management.",
  ],
};
export const education: [when: string, what: string, where: string, mark: string][] = [
  ["2023 – 2027", "B.Tech, Computer Science and Engineering", `${profile.college}, Kerala`, "CGPA 7.80 / 10"],
  ["2023", "Class XII, CBSE", "Carmel CMI Public School, Vazhakulam", "85.4%"],
  ["2021", "Class X, CBSE", "Holy Trinity School, Palakkad", "91.6%"],
];
export const certificates: [what: string, from: string][] = [
  ["Data Science with Python", "SkillUp by Simplilearn, 2023"],
  ["Full Stack Web Development Training", "ICT Academy of Kerala, 2025"],
  ["Agentic AI, Generative AI, Modern AI, Prompt Engineering, Agile, React Frontend Development, GitHub Copilot", "Cognizant SkillSpring"],
];
export const leadership: [what: string, more: string][] = [
  ["President, KCYM", "St. George Forane Church, Vazhakulam. Youth coordination, event planning and community initiatives."],
  ["Event design co-lead", "Treasure Hunt, Tech Fest 2026."],
  ["Hackathons", "TCS HackQuest Season 11, and others."],
  ["Silver medal, 4 × 100 m relay", "CBSE Cluster State Athletics Meet. More medals at school, college and CBSE district level."],
];
export const interests: [what: string, more: string][] = [
  ["Football", "I follow it closely and play it for fun, always in a team."],
  ["New technology", "AI tools, emerging software, product design and UI/UX."],
  ["Languages", "English and Malayalam."],
];
