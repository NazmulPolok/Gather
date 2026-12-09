export type AuthUser = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  username: string;
  avatarUrl: string | null;
  nickname: string | null;
};

export type AuthSession = { accessToken: string; user: AuthUser };

export type SignUpInput = {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
};
