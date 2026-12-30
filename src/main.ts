import 'dotenv/config';
import path from 'path';
import express from 'express';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import routes from './app/routes/routes';
import { errorHandler } from './app/middleware/error-handler';
import { createRateLimitOptions } from './app/middleware/rate-limit';
import { seedDatabaseIfEmpty } from './prisma/seed';
import { getJwtSecret } from './app/routes/auth/token.utils';

export const app = express();

/**
 * App Configuration
 */

app.use((req, res, next) => {
  const parsedMin = parseInt(process.env.MIN_REQUEST_DELAY_MS || '0', 10);
  const parsedMax = parseInt(process.env.MAX_REQUEST_DELAY_MS || '0', 10);
  const minDelay = Number.isFinite(parsedMin) && parsedMin > 0 ? parsedMin : 0;
  const maxDelay = Number.isFinite(parsedMax) && parsedMax > 0 ? parsedMax : 0;

  if (maxDelay <= 0) {
    next();
    return;
  }

  const delayTime =
    Math.floor(Math.random() * (Math.max(maxDelay, minDelay) - minDelay + 1)) +
    minDelay;

  const timeout = setTimeout(() => {
    if (!req.destroyed && !res.headersSent) {
      next();
    }
  }, delayTime);

  req.on('aborted', () => {
    clearTimeout(timeout);
  });

  res.on('close', () => {
    clearTimeout(timeout);
  });
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(rateLimit(createRateLimitOptions()));
app.use(routes);

// Serves images
app.use(express.static(path.join(__dirname, 'assets')));

app.get('/', (req: express.Request, res: express.Response) => {
  res.json({ status: 'API is running on /api' });
});

app.use((_req: express.Request, res: express.Response) => {
  res.status(404).json({ errors: { body: ['Not found'] } });
});

app.use(errorHandler);

/**
 * Server activation
 */

const PORT = process.env.PORT || 30400;

async function bootstrap() {
  getJwtSecret();

  if (
    process.env.NODE_ENV !== 'production' &&
    process.env.AUTO_SEED === 'true'
  ) {
    const seeded = await seedDatabaseIfEmpty();
    if (seeded) {
      console.info('seeded sample data into empty database');
    }
  }

  app.listen(PORT, () => {
    console.info(`server up on port ${PORT}`);
  });
}

if (require.main === module) {
  bootstrap().catch((error) => {
    console.error('failed to start server', error);
    process.exit(1);
  });
}
