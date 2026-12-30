export interface RegisterInput {
  email: string;
  username: string;
  password: string;
  image?: string | null;
  bio?: string | null;
}
