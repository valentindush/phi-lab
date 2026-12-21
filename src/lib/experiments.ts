/**
 * Every experiment in the lab. To add one: create its route under
 * src/app/experiments/<slug>/ and list it here. The header reads this.
 */
export interface Experiment {
  slug: string;
  name: string;
}

export const EXPERIMENTS: Experiment[] = [
  { slug: "vectors", name: "Vectors" },
  { slug: "motion", name: "Motion" },
];

export const experimentPath = (slug: string) => `/experiments/${slug}`;
