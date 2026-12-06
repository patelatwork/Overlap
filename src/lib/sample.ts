import type { UserProfile } from "./types";

/** Fictional demo persona so reviewers can try the full flow in one click. */
export const SAMPLE_PROFILE: UserProfile = {
  name: "Aarav Mehta",
  email: "",
  headline: "Final-year Computer Science student at IIT Bombay",
  city: "Mumbai",
  education: [{ school: "IIT Bombay", degree: "B.Tech", field: "Computer Science", year: 2026 }],
  experience: [
    { company: "Flipkart", title: "Software Engineering Intern" },
    { company: "Razorpay", title: "Backend Intern" },
  ],
  skills: ["Go", "TypeScript", "React", "Node.js", "Python", "PostgreSQL", "Kafka", "Docker"],
  interests: ["fintech", "developer tools", "payments", "open source"],
  projects: [
    { name: "LedgerLite", summary: "a UPI expense tracker used by 2,000 students across 3 campuses" },
    { name: "pgwatch-lite", summary: "an open-source Postgres slow-query visualiser with 400 GitHub stars" },
  ],
  achievements: ["Winner, Smart India Hackathon 2024 (out of 500+ teams)"],
  goal: "backend engineering internship",
  sectors: ["fintech", "devtools"],
  stages: ["growth", "series-b"],
  cities: ["Bengaluru", "Mumbai"],
  pitch: "I like owning backend systems end to end and shipping fast.",
};

export const SAMPLE_CV_TEXT = `Aarav Mehta
Mumbai
EDUCATION
Indian Institute of Technology Bombay, B.Tech Computer Science, 2026
EXPERIENCE
Software Engineering Intern | Flipkart | May 2025 - Jul 2025
Backend Intern, Razorpay, 2024
PROJECTS
LedgerLite - UPI expense tracker used by 2,000 students across 3 campuses
pgwatch-lite - open-source Postgres slow-query visualiser, 400 GitHub stars
SKILLS
Go, TypeScript, React, Node.js, Python, PostgreSQL, Kafka, Docker
ACHIEVEMENTS
Winner, Smart India Hackathon 2024 (out of 500+ teams)`;
