export interface UpdateUserInput {
  email?: string;
  username?: string;
  password?: string;
  image?: string | null;
  bio?: string | null;
}