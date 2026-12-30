import axios from 'axios';
import { api, rawRequest, resetDb, seedDb } from '../support/api-client';

describe('Server routing, error handling, and test-utils', () => {
  it('GET / returns API status', async () => {
    const res = await axios.get('/');

    expect(res.status).toBe(200);
    expect(res.data).toEqual({ status: 'API is running on /api' });
  });

  it('returns JSON 404 for unknown routes inside and outside /api', async () => {
    const apiRes = await api.get('/api/does-not-exist');
    const rootRes = await api.get('/does-not-exist');

    expect(apiRes.status).toBe(404);
    expect(apiRes.data).toEqual({ errors: { body: ['Not found'] } });
    expect(rootRes.status).toBe(404);
    expect(rootRes.data).toEqual({ errors: { body: ['Not found'] } });
  });

  it('returns 400 structured JSON for malformed JSON payload', async () => {
    const res = await rawRequest({
      method: 'POST',
      url: '/api/users/login',
      headers: { 'Content-Type': 'application/json' },
      data: '{bad json',
      transformRequest: [(d) => d],
    });

    expect(res.status).toBe(400);
    expect(res.data).toEqual({ errors: { body: ['Invalid JSON payload'] } });
  });

  it('protects /api/test-utils endpoints with TEST_UTILS_TOKEN', async () => {
    const noAuth = await api.post('/api/test-utils/reset-db');
    const wrongAuth = await api.post(
      '/api/test-utils/reset-db',
      {},
      { headers: { Authorization: 'Bearer wrong-token' } }
    );

    expect(noAuth.status).toBe(401);
    expect(noAuth.data).toEqual({ errors: { body: ['Unauthorized'] } });
    expect(wrongAuth.status).toBe(401);
    expect(wrongAuth.data).toEqual({ errors: { body: ['Unauthorized'] } });

    await resetDb();
    await seedDb();
  });
});
