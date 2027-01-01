import { randomBytes } from 'crypto';
import slugify from 'slugify';
import prisma from '../../../prisma/prisma-client';
import HttpException from '../../models/http-exception.model';
import { isPrismaError, isRecord } from '../../utils/prisma-error';
import articleMapper, { articlePreviewMapper } from './article.mapper';

type ArticleListQuery = {
  author?: unknown;
  tag?: unknown;
  favorited?: unknown;
  offset?: unknown;
  limit?: unknown;
};

type CreateArticleInput = {
  title?: string;
  description?: string;
  body?: string;
  tagList?: string[];
};

type UpdateArticleInput = {
  title?: string;
  description?: string;
  body?: string;
  tagList?: string[];
};

const MAX_INT32 = 2147483647;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_SLUG_ATTEMPTS = 5;

const articleInclude = {
  tagList: {
    select: {
      name: true,
    },
    orderBy: {
      name: 'asc' as const,
    },
  },
  author: {
    select: {
      username: true,
      bio: true,
      image: true,
      followedBy: {
        select: {
          id: true,
        },
      },
    },
  },
  favoritedBy: {
    select: {
      id: true,
    },
  },
};

const parseNonNegativeInt = (value: unknown): number | undefined => {
  if (typeof value === 'number') {
    if (Number.isInteger(value) && value >= 0 && value <= MAX_INT32) {
      return value;
    }
    return undefined;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) {
      return undefined;
    }
    const parsed = Number(trimmed);
    if (Number.isSafeInteger(parsed) && parsed <= MAX_INT32) {
      return parsed;
    }
  }

  return undefined;
};

const parseOffset = (value: unknown): number =>
  parseNonNegativeInt(value) ?? 0;

const parseLimit = (value: unknown): number => {
  const parsed = parseNonNegativeInt(value);
  if (parsed === undefined) {
    return DEFAULT_LIMIT;
  }
  return Math.min(parsed, MAX_LIMIT);
};

const parseFilterString = (value: unknown): string | undefined => {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || undefined;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === 'string' && item.trim()) {
        return item.trim();
      }
    }
  }

  return undefined;
};

const parsePositiveInt32Id = (value: number | string): number | undefined => {
  const parsed = parseNonNegativeInt(value);
  if (parsed === undefined || parsed <= 0) {
    return undefined;
  }
  return parsed;
};

const readRequiredTrimmedString = (value: unknown, field: string): string => {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new HttpException(422, { errors: { [field]: ["can't be blank"] } });
  }

  return value.trim();
};

const normalizeTagList = (tagList: unknown): string[] | undefined => {
  if (tagList === undefined) {
    return undefined;
  }

  if (!Array.isArray(tagList)) {
    throw new HttpException(422, {
      errors: { tagList: ['must be an array of strings'] },
    });
  }

  const normalized: string[] = [];
  const seen = new Set<string>();

  for (const rawTag of tagList) {
    if (typeof rawTag !== 'string') {
      throw new HttpException(422, {
        errors: { tagList: ['must contain only strings'] },
      });
    }

    const tag = rawTag.trim();
    if (tag && !seen.has(tag)) {
      seen.add(tag);
      normalized.push(tag);
    }
  }

  return normalized;
};

const buildArticleSlug = (title: string): string => {
  const slugBase = slugify(title, { lower: true, strict: true });
  const safeBase = slugBase || Buffer.from(title).toString('hex').slice(0, 12);
  const suffix = randomBytes(4).toString('hex');
  return `${safeBase}-${suffix}`;
};

const buildFindAllQuery = (query: ArticleListQuery) => {
  const queries: Array<Record<string, unknown>> = [];
  const author = parseFilterString(query.author);
  const tag = parseFilterString(query.tag);
  const favorited = parseFilterString(query.favorited);

  if (author) {
    queries.push({
      author: {
        username: {
          equals: author,
        },
      },
    });
  }

  if (tag) {
    queries.push({
      tagList: {
        some: {
          name: tag,
        },
      },
    });
  }

  if (favorited) {
    queries.push({
      favoritedBy: {
        some: {
          username: {
            equals: favorited,
          },
        },
      },
    });
  }

  return queries;
};

export const getArticles = async (query: ArticleListQuery, id?: number) => {
  const andQueries = buildFindAllQuery(query);
  const where = andQueries.length > 0 ? { AND: andQueries } : {};

  const articlesCount = await prisma.article.count({
    where,
  });

  const articles = await prisma.article.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: parseOffset(query.offset),
    take: parseLimit(query.limit),
    include: articleInclude,
  });

  return {
    articles: articles.map((article) => articlePreviewMapper(article, id)),
    articlesCount,
  };
};

export const getFeed = async (offset: unknown, limit: unknown, id: number) => {
  const where = {
    author: {
      followedBy: { some: { id } },
    },
  };

  const articlesCount = await prisma.article.count({
    where,
  });

  const articles = await prisma.article.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: parseOffset(offset),
    take: parseLimit(limit),
    include: articleInclude,
  });

  return {
    articles: articles.map((article) => articlePreviewMapper(article, id)),
    articlesCount,
  };
};

export const createArticle = async (article: CreateArticleInput, id: number) => {
  if (!isRecord(article)) {
    throw new HttpException(422, { errors: { article: ["can't be blank"] } });
  }

  const title = readRequiredTrimmedString(article.title, 'title');
  const description = readRequiredTrimmedString(
    article.description,
    'description'
  );
  const body = readRequiredTrimmedString(article.body, 'body');
  const tags = normalizeTagList(article.tagList) ?? [];

  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt += 1) {
    const slug = buildArticleSlug(title);

    try {
      const createdArticle = await prisma.article.create({
        data: {
          title,
          description,
          body,
          slug,
          tagList: {
            connectOrCreate: tags.map((tag: string) => ({
              create: { name: tag },
              where: { name: tag },
            })),
          },
          author: {
            connect: {
              id,
            },
          },
        },
        include: articleInclude,
      });

      return articleMapper(createdArticle, id);
    } catch (error) {
      if (isPrismaError(error, 'P2002') && attempt < MAX_SLUG_ATTEMPTS - 1) {
        continue;
      }
      if (isPrismaError(error, 'P2025')) {
        throw new HttpException(401, {
          errors: { token: ['is missing'] },
        });
      }
      throw error;
    }
  }

  throw new HttpException(500, {
    errors: { body: ['Failed to generate unique article slug'] },
  });
};

export const getArticle = async (slug: string, id?: number) => {
  const article = await prisma.article.findUnique({
    where: {
      slug,
    },
    include: articleInclude,
  });

  if (!article) {
    throw new HttpException(404, { errors: { article: ['not found'] } });
  }

  return articleMapper(article, id);
};

export const updateArticle = async (
  article: UpdateArticleInput,
  slug: string,
  id: number
) => {
  if (!isRecord(article)) {
    throw new HttpException(422, { errors: { article: ["can't be blank"] } });
  }

  const existingArticle = await prisma.article.findFirst({
    where: {
      slug,
    },
    select: {
      title: true,
      updatedAt: true,
      author: {
        select: {
          id: true,
          username: true,
        },
      },
    },
  });

  if (!existingArticle) {
    throw new HttpException(404, { errors: { article: ['not found'] } });
  }

  if (existingArticle.author.id !== id) {
    throw new HttpException(403, {
      errors: { article: ['forbidden'] },
    });
  }

  const title =
    article.title !== undefined
      ? readRequiredTrimmedString(article.title, 'title')
      : undefined;
  const description =
    article.description !== undefined
      ? readRequiredTrimmedString(article.description, 'description')
      : undefined;
  const body =
    article.body !== undefined
      ? readRequiredTrimmedString(article.body, 'body')
      : undefined;
  const normalizedTags = normalizeTagList(article.tagList);

  const shouldRegenerateSlug =
    title !== undefined && title !== existingArticle.title;
  const now = new Date();
  const nextUpdatedAt =
    existingArticle.updatedAt instanceof Date &&
    now.getTime() <= existingArticle.updatedAt.getTime()
      ? new Date(existingArticle.updatedAt.getTime() + 1)
      : now;

  const maxAttempts = shouldRegenerateSlug ? MAX_SLUG_ATTEMPTS : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const newSlug = shouldRegenerateSlug ? buildArticleSlug(title) : undefined;

    try {
      const updatedArticle = await prisma.article.update({
        where: {
          slug,
        },
        data: {
          ...(title !== undefined ? { title } : {}),
          ...(body !== undefined ? { body } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(newSlug ? { slug: newSlug } : {}),
          updatedAt: nextUpdatedAt,
          ...(normalizedTags !== undefined
            ? {
                tagList: {
                  set: [],
                  connectOrCreate: normalizedTags.map((tag: string) => ({
                    create: { name: tag },
                    where: { name: tag },
                  })),
                },
              }
            : {}),
        },
        include: articleInclude,
      });

      return articleMapper(updatedArticle, id);
    } catch (error) {
      if (isPrismaError(error, 'P2002') && attempt < maxAttempts - 1) {
        continue;
      }
      throw error;
    }
  }

  throw new HttpException(500, {
    errors: { body: ['Failed to generate unique article slug'] },
  });
};

export const deleteArticle = async (slug: string, id: number) => {
  const existingArticle = await prisma.article.findFirst({
    where: {
      slug,
    },
    select: {
      author: {
        select: {
          id: true,
          username: true,
        },
      },
    },
  });

  if (!existingArticle) {
    throw new HttpException(404, { errors: { article: ['not found'] } });
  }

  if (existingArticle.author.id !== id) {
    throw new HttpException(403, {
      errors: { article: ['forbidden'] },
    });
  }

  await prisma.article.delete({
    where: {
      slug,
    },
  });
};

export const getCommentsByArticle = async (slug: string, id?: number) => {
  const article = await prisma.article.findUnique({
    where: {
      slug,
    },
    include: {
      comments: {
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          createdAt: true,
          updatedAt: true,
          body: true,
          author: {
            select: {
              username: true,
              bio: true,
              image: true,
              followedBy: {
                select: {
                  id: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!article) {
    throw new HttpException(404, { errors: { article: ['not found'] } });
  }

  return article.comments.map((comment) => ({
    ...comment,
    author: {
      username: comment.author.username,
      bio: comment.author.bio,
      image: comment.author.image,
      following: id
        ? comment.author.followedBy.some((follow) => follow.id === id)
        : false,
    },
  }));
};

export const addComment = async (body: unknown, slug: string, id: number) => {
  const trimmedBody = readRequiredTrimmedString(body, 'body');

  const article = await prisma.article.findUnique({
    where: {
      slug,
    },
    select: {
      id: true,
    },
  });

  if (!article) {
    throw new HttpException(404, { errors: { article: ['not found'] } });
  }

  let comment;
  try {
    comment = await prisma.comment.create({
      data: {
        body: trimmedBody,
        article: {
          connect: {
            id: article.id,
          },
        },
        author: {
          connect: {
            id,
          },
        },
      },
      include: {
        author: {
          select: {
            username: true,
            bio: true,
            image: true,
            followedBy: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    });
  } catch (error) {
    if (isPrismaError(error, 'P2025')) {
      throw new HttpException(401, {
        errors: { token: ['is missing'] },
      });
    }
    throw error;
  }

  return {
    id: comment.id,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    body: comment.body,
    author: {
      username: comment.author.username,
      bio: comment.author.bio,
      image: comment.author.image,
      following: comment.author.followedBy.some((follow) => follow.id === id),
    },
  };
};

export const deleteComment = async (
  id: number | string,
  userId: number,
  slug?: string
) => {
  let articleId: number | undefined;
  if (slug !== undefined) {
    const article = await prisma.article.findUnique({
      where: {
        slug,
      },
      select: {
        id: true,
      },
    });

    if (!article) {
      throw new HttpException(404, { errors: { article: ['not found'] } });
    }

    articleId = article.id;
  }

  const commentId = parsePositiveInt32Id(id);
  if (commentId === undefined) {
    throw new HttpException(404, { errors: { comment: ['not found'] } });
  }

  const comment = await prisma.comment.findFirst({
    where: {
      id: commentId,
      ...(articleId !== undefined ? { articleId } : {}),
    },
    select: {
      author: {
        select: {
          id: true,
          username: true,
        },
      },
    },
  });

  if (!comment) {
    throw new HttpException(404, { errors: { comment: ['not found'] } });
  }

  if (comment.author.id !== userId) {
    throw new HttpException(403, {
      errors: { comment: ['forbidden'] },
    });
  }

  await prisma.comment.delete({
    where: {
      id: commentId,
    },
  });
};

const ensureFavoriteTargetsExist = async (
  slugPayload: string,
  actorId: number
) => {
  const existingArticle = await prisma.article.findUnique({
    where: {
      slug: slugPayload,
    },
    select: {
      id: true,
    },
  });

  if (!existingArticle) {
    throw new HttpException(404, { errors: { article: ['not found'] } });
  }

  const actor = await prisma.user.findUnique({
    where: {
      id: actorId,
    },
    select: {
      id: true,
    },
  });

  if (!actor) {
    throw new HttpException(401, {
      errors: { token: ['is missing'] },
    });
  }
};

export const favoriteArticle = async (slugPayload: string, id: number) => {
  await ensureFavoriteTargetsExist(slugPayload, id);

  const article = await prisma.article.update({
    where: {
      slug: slugPayload,
    },
    data: {
      favoritedBy: {
        connect: {
          id,
        },
      },
    },
    include: articleInclude,
  });

  return articleMapper(article, id);
};

export const unfavoriteArticle = async (slugPayload: string, id: number) => {
  await ensureFavoriteTargetsExist(slugPayload, id);

  const article = await prisma.article.update({
    where: {
      slug: slugPayload,
    },
    data: {
      favoritedBy: {
        disconnect: {
          id,
        },
      },
    },
    include: articleInclude,
  });

  return articleMapper(article, id);
};
