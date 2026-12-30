import { api, authHeaders, registerUser, resetDb } from '../support/api-client';

describe('Auth API E2E', () => {
  beforeEach(async () => {
    await resetDb();
  });

  it('registers, rejects duplicates and blank payloads, logs in, and handles Token/Bearer auth', async () => {
    const missingBody = await api.post('/api/users', {});
    expect(missingBody.status).toBe(422);

    const blankEmail = await api.post('/api/users', {
      user: { email: '  ', username: 'alice', password: 'password123' },
    });
    expect(blankEmail.status).toBe(422);
    expect(blankEmail.data).toEqual({ errors: { email: ["can't be blank"] } });

    const registered = await registerUser({
      email: 'alice@example.com',
      username: 'alice',
      password: 'password123',
    });
    expect(registered.token).toBeTruthy();

    const duplicate = await api.post('/api/users', {
      user: {
        email: 'alice@example.com',
        username: 'alice',
        password: 'password123',
      },
    });
    expect(duplicate.status).toBe(422);
    expect(duplicate.data).toEqual({
      errors: {
        email: ['has already been taken'],
        username: ['has already been taken'],
      },
    });

    const badLogin = await api.post('/api/users/login', {
      user: { email: 'alice@example.com', password: 'wrong' },
    });
    expect(badLogin.status).toBe(403);
    expect(badLogin.data).toEqual({
      errors: { 'email or password': ['is invalid'] },
    });

    const goodLogin = await api.post('/api/users/login', {
      user: { email: 'alice@example.com', password: 'password123' },
    });
    expect(goodLogin.status).toBe(200);
    const token = goodLogin.data.user.token as string;

    const meToken = await api.get('/api/user', {
      headers: authHeaders(token, 'Token'),
    });
    const meBearer = await api.get('/api/user', {
      headers: authHeaders(token, 'Bearer'),
    });
    expect(meToken.status).toBe(200);
    expect(meBearer.status).toBe(200);
    expect(meToken.data.user.username).toBe('alice');

    const unauth = await api.get('/api/user');
    const invalidJwt = await api.get('/api/user', {
      headers: authHeaders('not-a-jwt'),
    });
    expect(unauth.status).toBe(401);
    expect(invalidJwt.status).toBe(401);
  });

  it('updates user, clears bio/image, changes password, and returns 401 for stale JWT after reset', async () => {
    const alice = await registerUser({
      email: 'alice@example.com',
      username: 'alice',
      password: 'password123',
    });
    await registerUser({
      email: 'bob@example.com',
      username: 'bob',
      password: 'password123',
    });

    const setBio = await api.put(
      '/api/user',
      { user: { bio: 'Hello bio', image: 'https://example.com/a.png' } },
      { headers: authHeaders(alice.token) }
    );
    expect(setBio.status).toBe(200);
    expect(setBio.data.user.bio).toBe('Hello bio');

    const cleared = await api.put(
      '/api/user',
      { user: { bio: '', image: '' } },
      { headers: authHeaders(alice.token) }
    );
    expect(cleared.status).toBe(200);
    expect(cleared.data.user.bio).toBe('');
    expect(cleared.data.user.image).toBe('');

    const dupEmail = await api.put(
      '/api/user',
      { user: { email: 'bob@example.com' } },
      { headers: authHeaders(alice.token) }
    );
    expect(dupEmail.status).toBe(422);
    expect(dupEmail.data).toEqual({
      errors: { email: ['has already been taken'] },
    });

    const changedPass = await api.put(
      '/api/user',
      { user: { password: 'new-password' } },
      { headers: authHeaders(alice.token) }
    );
    expect(changedPass.status).toBe(200);

    const loginNew = await api.post('/api/users/login', {
      user: { email: 'alice@example.com', password: 'new-password' },
    });
    expect(loginNew.status).toBe(200);

    await resetDb();

    const staleMe = await api.get('/api/user', {
      headers: authHeaders(alice.token),
    });
    const staleUpdate = await api.put(
      '/api/user',
      { user: { bio: 'ghost' } },
      { headers: authHeaders(alice.token) }
    );
    expect(staleMe.status).toBe(401);
    expect(staleUpdate.status).toBe(401);
  });
});
