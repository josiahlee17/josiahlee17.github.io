import { getCollection, getEntry } from 'astro:content';

/** Site copy, with {year} filled in from the single year-of-study field. */
export async function getSite() {
  const entry = await getEntry('site', 'main');
  if (!entry) throw new Error('src/content/site.yaml needs a "main" entry');
  const { data } = entry;
  const year = data.hero.yearOfStudy;
  const fill = (s: string) => s.replace('{year}', year);
  return {
    ...data,
    hero: { ...data.hero, subline: fill(data.hero.subline) },
    about: {
      ...data.about,
      education: data.about.education.map((e) => ({ ...e, detail: e.detail && fill(e.detail) })),
    },
  };
}

/** Newest first. Articles from the same day go by title. */
export const getArticles = async () =>
  (await getCollection('articles')).sort((a, b) => +b.data.date - +a.data.date || b.data.title.localeCompare(a.data.title));

export const formatDate = (date: Date) => date.toLocaleDateString('en-SG', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
