import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

const link = z.object({ label: z.string(), href: z.string() });

const site = defineCollection({
  loader: file('src/content/site.yaml'),
  schema: z.object({
    name: z.string(),
    fullName: z.string(),
    title: z.string(),
    description: z.string(),
    skipLink: z.string(),
    navLabel: z.string(),
    pause: z.string(),
    play: z.string(),
    resume: link,
    reader: z.object({ download: z.string(), open: z.string(), close: z.string() }),
    nav: z.array(link),
    sections: z.object({ about: z.string(), work: z.string(), intro: z.string(), videos: z.string() }),
    guide: z.object({ heading: z.string(), text: z.string(), dismiss: z.string() }),
    hero: z.object({
      line: z.string(),
      yearOfStudy: z.string(),
      subline: z.string().includes('{year}'),
      primary: link,
      hint: z.string(),
      dismissHint: z.string(),
    }),
    video: z.object({
      heading: z.string(),
      nowShowing: z.string(),
      seeVideo: z.string(),
      proof: z.string().includes('{role}'),
      youtubeNote: z.string(),
      seeVideos: z.string(),
      showing: z.string(),
      showAll: z.string(),
      roleLabel: z.string(),
      publisherLabel: z.string(),
      play: z.string(),
      watchYoutube: z.string(),
      watchTiktok: z.string(),
    }),
    writing: z.object({ heading: z.string(), back: z.string() }),
    photography: z.object({ heading: z.string(), button: z.string(), href: z.url(), alt: z.string() }),
    about: z.object({
      heading: z.string(),
      text: z.string(),
      skillsHeading: z.string(),
      skillsHint: z.string(),
      skillsClose: z.string(),
      skillsOpen: z.string(),
      skills: z.array(z.object({
        id: z.enum(['community', 'filming', 'editing', 'writing', 'camera', 'analytics']),
        name: z.string(),
        evidence: z.string(),
        where: z.string(),
        match: z.array(z.string()).optional(),
      })),
      experienceHeading: z.string(),
      experience: z.array(z.object({ role: z.string(), organisation: z.string(), dates: z.string(), tag: z.string().optional(), detail: z.string() })),
      educationHeading: z.string(),
      education: z.array(z.object({ title: z.string(), place: z.string(), dates: z.string(), detail: z.string().optional() })),
      gamesHeading: z.string(),
      games: z.string(),
      toolsHeading: z.string(),
      tools: z.string(),
    }),
    contact: z.object({
      heading: z.string(),
      line: z.string(),
      email: z.email(),
      copy: z.string(),
      copyWhat: z.string(),
      copied: z.string(),
      emailLabel: z.string(),
      channels: z.array(link.extend({ handle: z.string(), note: z.string().optional() })),
      links: z.array(link),
    }),
    notFound: z.object({ heading: z.string(), text: z.string(), link: z.string() }),
  }),
});

const videos = defineCollection({
  loader: file('src/content/videos.yaml'),
  schema: ({ image }) =>
    z.object({
      order: z.number(),
      title: z.string(),
      publisher: z.string(),
      length: z.string().regex(/^\d+:\d\d$/),
      platform: z.enum(['youtube', 'tiktok']),
      videoId: z.string(),
      url: z.url(),
      role: z.string(),
      thumbnail: image(),
      featured: z.boolean().default(false),
      metrics: z.object({ source: z.string(), items: z.array(z.object({ value: z.string(), label: z.string() })) }).optional(),
    }),
});

const articles = defineCollection({
  loader: glob({ pattern: '*.md', base: 'src/content/articles' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      summary: z.string(),
      publisher: z.string(),
      date: z.coerce.date(),
      cover: image(),
      originalUrl: z.url().optional(),
    }),
});

export const collections = { site, videos, articles };
