import {
  api,
  authHeaders,
  registerUser,
  resetDb,
} from '../support/api-client';

describe('Articles, Comments, Profiles, Feeds, and Tags API E2E', () => {
  beforeEach(async () => {
    await resetDb();
  });

  it('supports full article CRUD, tag preservation/clearing, ownership, and favorites without leaking PII', async () => {
    const alice = await registerUser({
      email: 'alice@example.com',
      username: 'alice',
      password: 'password123',
    });
    const bob = await registerUser({
      email: 'bob@example.com',
      username: 'bob',
      password: 'password123',
    });

    const blankTitle = await api.post(
      '/api/articles',
      { article: { title: '   ', description: 'd', body: 'b' } },
      { headers: authHeaders(alice.token) }
    );
    expect(blankTitle.status).toBe(422);

    const created = await api.post(
      '/api/articles',
      {
        article: {
          title: 'First Article',
          description: 'Desc',
          body: 'Body text',
          tagList: ['react', 'typescript', 'react'],
        },
      },
      { headers: authHeaders(alice.token) }
    );
    expect(created.status).toBe(201);
    const slug = created.data.article.slug as string;
    expect(created.data.article.tagList).toEqual(['react', 'typescript']);

    const dupTitle = await api.post(
      '/api/articles',
      {
        article: {
          title: 'First Article',
          description: 'Desc 2',
          body: 'Body 2',
        },
      },
      { headers: authHeaders(alice.token) }
    );
    expect(dupTitle.status).toBe(201);
    expect(dupTitle.data.article.slug).not.toBe(slug);

    const partialUpdate = await api.put(
      `/api/articles/${slug}`,
      { article: { body: 'Updated body' } },
      { headers: authHeaders(alice.token) }
    );
    expect(partialUpdate.status).toBe(200);
    expect(partialUpdate.data.article.body).toBe('Updated body');
    expect(partialUpdate.data.article.tagList).toEqual(['react', 'typescript']);

    const clearedTags = await api.put(
      `/api/articles/${slug}`,
      { article: { tagList: [] } },
      { headers: authHeaders(alice.token) }
    );
    expect(clearedTags.status).toBe(200);
    expect(clearedTags.data.article.tagList).toEqual([]);

    const forbiddenUpdate = await api.put(
      `/api/articles/${slug}`,
      { article: { body: 'Hijack' } },
      { headers: authHeaders(bob.token) }
    );
    expect(forbiddenUpdate.status).toBe(403);
    expect(forbiddenUpdate.data).toEqual({
      errors: { article: ['forbidden'] },
    });

    const fav = await api.post(
      `/api/articles/${slug}/favorite`,
      {},
      { headers: authHeaders(bob.token) }
    );
    expect(fav.status).toBe(200);
    expect(fav.data.article.favorited).toBe(true);
    expect(fav.data.article.favoritesCount).toBe(1);
    expect(fav.data.article).not.toHaveProperty('favoritedBy');
    expect(fav.data.article).not.toHaveProperty('id');
    expect(fav.data.article).not.toHaveProperty('authorId');

    const unfav = await api.delete(`/api/articles/${slug}/favorite`, {
      headers: authHeaders(bob.token),
    });
    expect(unfav.status).toBe(200);
    expect(unfav.data.article.favorited).toBe(false);
    expect(unfav.data.article.favoritesCount).toBe(0);
    expect(unfav.data.article).not.toHaveProperty('favoritedBy');

    const favMissing = await api.post(
      '/api/articles/no-such-slug/favorite',
      {},
      { headers: authHeaders(bob.token) }
    );
    expect(favMissing.status).toBe(404);

    const forbiddenDelete = await api.delete(`/api/articles/${slug}`, {
      headers: authHeaders(bob.token),
    });
    expect(forbiddenDelete.status).toBe(403);
    expect(forbiddenDelete.data).toEqual({
      errors: { article: ['forbidden'] },
    });

    const deleted = await api.delete(`/api/articles/${slug}`, {
      headers: authHeaders(alice.token),
    });
    expect(deleted.status).toBe(204);

    const afterDelete = await api.get(`/api/articles/${slug}`);
    expect(afterDelete.status).toBe(404);
  });

  it('supports comments lifecycle, slug scoping, non-numeric id 404, and 204 delete', async () => {
    const alice = await registerUser({
      email: 'alice@example.com',
      username: 'alice',
      password: 'password123',
    });
    const bob = await registerUser({
      email: 'bob@example.com',
      username: 'bob',
      password: 'password123',
    });

    const a1 = await api.post(
      '/api/articles',
      { article: { title: 'Article One', description: 'd', body: 'b' } },
      { headers: authHeaders(alice.token) }
    );
    const a2 = await api.post(
      '/api/articles',
      { article: { title: 'Article Two', description: 'd', body: 'b' } },
      { headers: authHeaders(alice.token) }
    );
    const slug1 = a1.data.article.slug as string;
    const slug2 = a2.data.article.slug as string;

    const missingComments = await api.get('/api/articles/missing-slug/comments');
    expect(missingComments.status).toBe(404);

    const commentMissingArticle = await api.post(
      '/api/articles/missing-slug/comments',
      { comment: { body: 'hi' } },
      { headers: authHeaders(bob.token) }
    );
    expect(commentMissingArticle.status).toBe(404);

    const blankComment = await api.post(
      `/api/articles/${slug1}/comments`,
      { comment: { body: '   ' } },
      { headers: authHeaders(bob.token) }
    );
    expect(blankComment.status).toBe(422);

    const createdComment = await api.post(
      `/api/articles/${slug1}/comments`,
      { comment: { body: 'Great post!' } },
      { headers: authHeaders(bob.token) }
    );
    expect(createdComment.status).toBe(201);
    const commentId = createdComment.data.comment.id as number;

    const guestComments = await api.get(`/api/articles/${slug1}/comments`);
    expect(guestComments.status).toBe(200);
    expect(guestComments.data.comments).toHaveLength(1);
    expect(guestComments.data.comments[0].body).toBe('Great post!');

    const missingArticleCommentDelete = await api.delete(
      `/api/articles/missing-slug/comments/${commentId}`,
      { headers: authHeaders(bob.token) }
    );
    expect(missingArticleCommentDelete.status).toBe(404);
    expect(missingArticleCommentDelete.data).toEqual({
      errors: { article: ['not found'] },
    });

    const badIdDelete = await api.delete(
      `/api/articles/${slug1}/comments/not-a-number`,
      { headers: authHeaders(bob.token) }
    );
    expect(badIdDelete.status).toBe(404);
    expect(badIdDelete.data).toEqual({
      errors: { comment: ['not found'] },
    });

    const wrongSlugDelete = await api.delete(
      `/api/articles/${slug2}/comments/${commentId}`,
      { headers: authHeaders(bob.token) }
    );
    expect(wrongSlugDelete.status).toBe(404);
    expect(wrongSlugDelete.data).toEqual({
      errors: { comment: ['not found'] },
    });

    const forbiddenDelete = await api.delete(
      `/api/articles/${slug1}/comments/${commentId}`,
      { headers: authHeaders(alice.token) }
    );
    expect(forbiddenDelete.status).toBe(403);
    expect(forbiddenDelete.data).toEqual({
      errors: { comment: ['forbidden'] },
    });

    const deletedComment = await api.delete(
      `/api/articles/${slug1}/comments/${commentId}`,
      { headers: authHeaders(bob.token) }
    );
    expect(deletedComment.status).toBe(204);
  });

  it('exposes registered users content globally across feeds, filters, tags, and profiles', async () => {
    const alice = await registerUser({
      email: 'alice@example.com',
      username: 'alice',
      password: 'password123',
    });
    const bob = await registerUser({
      email: 'bob@example.com',
      username: 'bob',
      password: 'password123',
    });

    const created = await api.post(
      '/api/articles',
      {
        article: {
          title: 'Public Post',
          description: 'Visible to everyone',
          body: 'Hello world',
          tagList: ['public-tag'],
        },
      },
      { headers: authHeaders(alice.token) }
    );
    expect(created.status).toBe(201);

    const guestArticles = await api.get('/api/articles?tag=public-tag&author=alice');
    expect(guestArticles.status).toBe(200);
    expect(guestArticles.data.articlesCount).toBe(1);
    expect(guestArticles.data.articles[0].title).toBe('Public Post');
    expect(guestArticles.data.articles[0]).not.toHaveProperty('body');

    const guestTags = await api.get('/api/tags', {
      headers: authHeaders('invalid-token'),
    });
    expect(guestTags.status).toBe(200);
    expect(guestTags.data.tags).toContain('public-tag');

    const invalidQuery = await api.get(
      '/api/articles?limit=-1&offset=1.5&tag=public-tag&tag=other'
    );
    expect(invalidQuery.status).toBe(200);
    expect(invalidQuery.data.articlesCount).toBe(1);

    const unauthFeed = await api.get('/api/articles/feed');
    expect(unauthFeed.status).toBe(401);

    const emptyFeed = await api.get('/api/articles/feed', {
      headers: authHeaders(bob.token),
    });
    expect(emptyFeed.status).toBe(200);
    expect(emptyFeed.data.articlesCount).toBe(0);

    const missingFollow = await api.post(
      '/api/profiles/nobody/follow',
      {},
      { headers: authHeaders(bob.token) }
    );
    expect(missingFollow.status).toBe(404);

    const followed = await api.post(
      '/api/profiles/alice/follow',
      {},
      { headers: authHeaders(bob.token) }
    );
    expect(followed.status).toBe(200);
    expect(followed.data.profile.following).toBe(true);

    const populatedFeed = await api.get('/api/articles/feed', {
      headers: authHeaders(bob.token),
    });
    expect(populatedFeed.status).toBe(200);
    expect(populatedFeed.data.articlesCount).toBe(1);
    expect(populatedFeed.data.articles[0]).not.toHaveProperty('body');

    const unfollowed = await api.delete('/api/profiles/alice/follow', {
      headers: authHeaders(bob.token),
    });
    expect(unfollowed.status).toBe(200);
    expect(unfollowed.data.profile.following).toBe(false);
  });

  it('excludes unused tags from /api/tags and normalizes empty profile image to null', async () => {
    const author = await registerUser({
      email: 'noimage@example.com',
      username: 'no_image_author',
      password: 'password123',
      image: '',
    });

    const created = await api.post(
      '/api/articles',
      {
        article: {
          title: 'Tag Lifecycle Article',
          description: 'Checking active vs unused tags',
          body: 'Body text',
          tagList: ['active-tag', 'removed-tag'],
        },
      },
      { headers: authHeaders(author.token) }
    );
    expect(created.status).toBe(201);
    const slug = created.data.article.slug as string;

    const updated = await api.put(
      `/api/articles/${slug}`,
      { article: { tagList: ['active-tag'] } },
      { headers: authHeaders(author.token) }
    );
    expect(updated.status).toBe(200);

    const tagsRes = await api.get('/api/tags');
    expect(tagsRes.status).toBe(200);
    expect(tagsRes.data.tags).toEqual(['active-tag']);

    const profileRes = await api.get(`/api/profiles/${author.username}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.data.profile.image).toBeNull();
  });
});
