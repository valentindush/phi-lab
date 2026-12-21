/**
 * Every experiment in the lab, grouped by subject. To add one: create its route under
 * src/app/experiments/<slug>/ and list it here. The header and the home page read this.
 */
export const SUBJECTS = [
  {
    id: "physics",
    name: "Physics",
    blurb: "How things move, and the vectors that describe it.",
  },
  {
    id: "chemistry",
    name: "Chemistry",
    blurb: "What substances are made of, and how much of each reacts.",
  },
] as const;

export type Subject = (typeof SUBJECTS)[number];
export type SubjectId = Subject["id"];

export interface Experiment {
  slug: string;
  name: string;
  subject: SubjectId;
  /** One line for the header menu and the home page. */
  blurb: string;
}

export const EXPERIMENTS = [
  {
    slug: "vectors",
    name: "Vectors",
    subject: "physics",
    blurb: "Add, subtract and multiply them, in two and three dimensions.",
  },
  {
    slug: "motion",
    name: "Motion",
    subject: "physics",
    blurb: "Watch it move, scrub through time, and read the graphs.",
  },
  {
    slug: "reactions",
    name: "Reactions",
    subject: "chemistry",
    blurb: "Weigh out formulas, balance equations, and see what runs out.",
  },
] as const satisfies Experiment[];

export type ExperimentSlug = (typeof EXPERIMENTS)[number]["slug"];

export const experimentsIn = (subject: SubjectId): Experiment[] =>
  EXPERIMENTS.filter((e) => e.subject === subject);

export const experimentPath = (slug: string) => `/experiments/${slug}`;

/** The experiment a path belongs to, if any. */
export const experimentAt = (pathname: string): Experiment | undefined =>
  EXPERIMENTS.find((e) => pathname === experimentPath(e.slug) || pathname.startsWith(`${experimentPath(e.slug)}/`));
