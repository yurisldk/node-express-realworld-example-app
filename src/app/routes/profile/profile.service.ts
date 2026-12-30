import prisma from '../../../prisma/prisma-client';
import profileMapper from './profile.utils';
import HttpException from '../../models/http-exception.model';

const profileSelect = {
  username: true,
  bio: true,
  image: true,
  followedBy: {
    select: {
      id: true,
    },
  },
};

const ensureFollowTargetsExist = async (
  usernamePayload: string,
  actorId: number
) => {
  const target = await prisma.user.findUnique({
    where: {
      username: usernamePayload,
    },
    select: {
      id: true,
    },
  });

  if (!target) {
    throw new HttpException(404, { errors: { profile: ['not found'] } });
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
      errors: { body: ['missing authorization credentials'] },
    });
  }
};

export const getProfile = async (usernamePayload: string, id?: number) => {
  const profile = await prisma.user.findUnique({
    where: {
      username: usernamePayload,
    },
    select: profileSelect,
  });

  if (!profile) {
    throw new HttpException(404, { errors: { profile: ['not found'] } });
  }

  return profileMapper(profile, id);
};

export const followUser = async (usernamePayload: string, id: number) => {
  await ensureFollowTargetsExist(usernamePayload, id);

  const profile = await prisma.user.update({
    where: {
      username: usernamePayload,
    },
    data: {
      followedBy: {
        connect: {
          id,
        },
      },
    },
    select: profileSelect,
  });

  return profileMapper(profile, id);
};

export const unfollowUser = async (usernamePayload: string, id: number) => {
  await ensureFollowTargetsExist(usernamePayload, id);

  const profile = await prisma.user.update({
    where: {
      username: usernamePayload,
    },
    data: {
      followedBy: {
        disconnect: {
          id,
        },
      },
    },
    select: profileSelect,
  });

  return profileMapper(profile, id);
};
