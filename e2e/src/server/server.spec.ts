import axios from 'axios';

describe('GET /', () => {
  it('should return API status', async () => {
    const res = await axios.get(`/`);

    expect(res.status).toBe(200);
    expect(res.data).toEqual({ status: 'API is running on /api' });
  });
});
