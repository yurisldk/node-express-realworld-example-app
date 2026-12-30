import { Profile } from './profile.model';

type ProfileInput = {
  username: string;
  bio: string | null;
  image: string | null;
  followedBy: Array<{ id?: number; username?: string }>;
};

const profileMapper = (
  user: ProfileInput,
  id: number | undefined,
): Profile => ({
  username: user.username,
  bio: user.bio,
  image: user.image,
  following: id
    ? user.followedBy.some((followingUser) => followingUser.id === id)
    : false,
});

export default profileMapper;
