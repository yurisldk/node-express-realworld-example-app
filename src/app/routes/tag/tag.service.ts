import prisma from '../../../prisma/prisma-client';
import { Tag } from './tag.model';

const getTags = async (): Promise<string[]> => {
  const tags = await prisma.tag.findMany({
    where: {
      articles: {
        some: {},
      },
    },
    select: {
      name: true,
    },
    orderBy: [
      {
        articles: {
          _count: 'desc',
        },
      },
      {
        name: 'asc',
      },
    ],
    take: 10,
  });

  return tags.map((tag: Tag) => tag.name);
};

export default getTags;
