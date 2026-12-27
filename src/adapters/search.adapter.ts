import {
  BlogRepository,
  ExperienceRepository,
  HighlightRepository,
  NoteRepository,
  PhotoRepository,
  ShortRepository,
} from '@models/repositories';
import { SITE_CONFIG } from '@models/site.model';
import { formatFullDate } from './format.adapter';

export interface SearchIndexItem {
  readonly id: string;
  readonly type: 'Page' | 'Blog' | 'Experience' | 'Highlight' | 'Note' | 'Short' | 'Photo' | 'Social';
  readonly title: string;
  readonly description: string;
  readonly href: string;
  readonly copyText?: string;
  readonly tags: readonly string[];
  readonly external: boolean;
}

export class SearchAdapter {
  static async resolveIndex(): Promise<readonly SearchIndexItem[]> {
    const [posts, experiences, highlights, notes, shorts, photos] = await Promise.all([
      BlogRepository.findAll(),
      ExperienceRepository.findAll(),
      HighlightRepository.findAll(),
      NoteRepository.findAll(),
      ShortRepository.findAll(),
      PhotoRepository.findAll(),
    ]);

    const items: SearchIndexItem[] = [
      {
        id: 'page:home',
        type: 'Page',
        title: 'Home',
        description: 'Introduction and links',
        href: '/',
        tags: [],
        external: false,
      },
      {
        id: 'page:experiences',
        type: 'Page',
        title: 'Experiences',
        description: "Things I've done",
        href: '/experiences',
        tags: [],
        external: false,
      },
      {
        id: 'page:blog',
        type: 'Page',
        title: 'Blog',
        description: 'Occasional thoughts',
        href: '/blog',
        tags: [],
        external: false,
      },
    ];

    if (highlights.length > 0) {
      items.push({
        id: 'page:highlights',
        type: 'Page',
        title: 'Highlights',
        description: 'Selected highlights, talks, and featured moments',
        href: '/highlights',
        tags: [],
        external: false,
      });
    }

    if (photos.length > 0) {
      items.push({
        id: 'page:photos',
        type: 'Page',
        title: 'Photos',
        description: 'A quiet photo log',
        href: '/photos',
        tags: [],
        external: false,
      });
    }

    if (shorts.length > 0) {
      items.push({
        id: 'page:shorts',
        type: 'Page',
        title: 'Shorts',
        description: 'Brief thoughts, snippets, and quick updates',
        href: '/shorts',
        tags: [],
        external: false,
      });
    }

    if (notes.length > 0) {
      items.push({
        id: 'page:notes',
        type: 'Page',
        title: 'Notes',
        description: 'Short dispatches, ideas in progress, and small discoveries',
        href: '/notes',
        tags: [],
        external: false,
      });
    }

    for (const post of posts) {
      items.push({
        id: `blog:${post.slug}`,
        type: 'Blog',
        title: post.title,
        description: post.description,
        href: `/blog/${post.slug}`,
        tags: post.tags,
        external: false,
      });
    }

    for (const exp of experiences) {
      const tags: string[] = [exp.category];
      if (exp.role !== undefined) tags.push(exp.role);
      items.push({
        id: `experience:${exp.id}`,
        type: 'Experience',
        title: exp.name,
        description: exp.description,
        href: `/experiences#${encodeURIComponent(exp.id)}`,
        tags,
        external: false,
      });
    }

    for (const hl of highlights) {
      items.push({
        id: `highlight:${hl.id}`,
        type: 'Highlight',
        title: hl.title,
        description: hl.description,
        href: `/highlights#${encodeURIComponent(hl.id)}`,
        tags: hl.category !== undefined ? [hl.category] : [],
        external: false,
      });
    }

    for (const note of notes) {
      items.push({
        id: `note:${note.slug}`,
        type: 'Note',
        title: note.title,
        description: formatFullDate(note.publishedAt),
        href: `/notes#${encodeURIComponent(note.slug)}`,
        tags: note.tags,
        external: false,
      });
    }

    for (const item of shorts) {
      items.push({
        id: `short:${item.slug}`,
        type: 'Short',
        title: item.title ?? formatFullDate(item.publishedAt),
        description: formatFullDate(item.publishedAt),
        href: `/shorts#${encodeURIComponent(item.slug)}`,
        tags: item.tags,
        external: false,
      });
    }

    for (const photo of photos) {
      items.push({
        id: `photo:${photo.id}`,
        type: 'Photo',
        title: photo.title,
        description: photo.caption ?? photo.location ?? '',
        href: `/photos#${encodeURIComponent(photo.id)}`,
        tags: photo.location !== undefined ? [photo.location] : [],
        external: false,
      });
    }

    const socialTagsById: Readonly<Record<string, readonly string[]>> = {
      github: ['github', 'code', 'social'],
      linkedin: ['linkedin', 'social'],
      x: ['x', 'twitter', 'social'],
      email: ['email', 'mail', 'contact', 'social'],
    };

    for (const social of SITE_CONFIG.socials) {
      if (social.id === 'rss') continue;
      const displayText = social.copyText ?? social.href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
      const baseItem = {
        id: `social:${social.id}`,
        type: 'Social' as const,
        title: social.label,
        description: displayText,
        href: social.copyText !== undefined ? '' : social.href,
        tags: socialTagsById[social.id] ?? ['social'],
        external: social.external,
      };
      items.push(
        social.copyText !== undefined ? { ...baseItem, copyText: social.copyText } : baseItem,
      );
    }

    return items;
  }
}
