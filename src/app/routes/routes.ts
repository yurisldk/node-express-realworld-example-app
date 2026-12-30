import { NextFunction, Request, Response, Router } from 'express';
import tagsController from './tag/tag.controller';
import articlesController from './article/article.controller';
import authController from './auth/auth.controller';
import profileController from './profile/profile.controller';
import testController from './test/test.controller';

export const testUtilsAuthGuard = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const expectedToken = process.env.TEST_UTILS_TOKEN?.trim();
  const authHeader = req.headers.authorization;

  if (!expectedToken || !authHeader || authHeader !== `Bearer ${expectedToken}`) {
    return res.status(401).json({ errors: { body: ['Unauthorized'] } });
  }

  next();
};

const api = Router()
  .use(tagsController)
  .use(articlesController)
  .use(profileController)
  .use(authController);

if (process.env.NODE_ENV !== 'production') {
  api.use('/test-utils', testUtilsAuthGuard, testController);
}

export default Router().use('/api', api);
