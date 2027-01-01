import { NextFunction, Request, Response, Router } from 'express';
import getTags from './tag.service';

const router = Router();

/**
 * Get all tags used by articles
 * @auth none
 * @route {GET} /api/tags
 * @returns tags list of tag names
 */
router.get('/tags', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const tags = await getTags();
    res.json({ tags });
  } catch (error) {
    next(error);
  }
});

export default router;
