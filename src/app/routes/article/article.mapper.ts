import authorMapper from './author.mapper';

type ArticleMapperInput = {
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: Array<{ name: string }>;
  createdAt: Date;
  updatedAt: Date;
  favoritedBy: Array<{ id: number }>;
  author: {
    username: string;
    bio: string | null;
    image: string | null;
    followedBy: Array<{ id: number }>;
  };
};

export const articlePreviewMapper = (
  article: Omit<ArticleMapperInput, 'body'>,
  id?: number
) => ({
  slug: article.slug,
  title: article.title,
  description: article.description,
  tagList: article.tagList.map((tag) => tag.name),
  createdAt: article.createdAt,
  updatedAt: article.updatedAt,
  favorited: article.favoritedBy.some((item) => item.id === id),
  favoritesCount: article.favoritedBy.length,
  author: authorMapper(article.author, id),
});

const articleMapper = (article: ArticleMapperInput, id?: number) => ({
  ...articlePreviewMapper(article, id),
  body: article.body,
});

export default articleMapper;
