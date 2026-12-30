import axios, { type AxiosRequestConfig } from 'axios';

const TEST_UTILS_TOKEN = process.env.TEST_UTILS_TOKEN ?? 'foo.bar.baz';

export const api = axios.create({
  baseURL: axios.defaults.baseURL,
  validateStatus: () => true,
});

export const authHeaders = (token: string, scheme: 'Token' | 'Bearer' = 'Token') => ({
  Authorization: `${scheme} ${token}`,
});

export const resetDb = async () => {
  const res = await api.post(
    '/api/test-utils/reset-db',
    {},
    { headers: { Authorization: `Bearer ${TEST_UTILS_TOKEN}` } }
  );
  if (res.status !== 200) {
    throw new Error(`reset-db failed with status ${res.status}: ${JSON.stringify(res.data)}`);
  }
};

export const seedDb = async () => {
  const res = await api.post(
    '/api/test-utils/seed-db',
    {},
    { headers: { Authorization: `Bearer ${TEST_UTILS_TOKEN}` } }
  );
  if (res.status !== 200) {
    throw new Error(`seed-db failed with status ${res.status}: ${JSON.stringify(res.data)}`);
  }
};

export const registerUser = async (payload: {
  email: string;
  username: string;
  password: string;
}) => {
  const res = await api.post('/api/users', { user: payload });
  if (res.status !== 201) {
    throw new Error(`registerUser failed with status ${res.status}: ${JSON.stringify(res.data)}`);
  }
  return res.data.user as {
    email: string;
    username: string;
    token: string;
    bio: string | null;
    image: string | null;
  };
};

export const rawRequest = (config: AxiosRequestConfig) => api.request(config);
