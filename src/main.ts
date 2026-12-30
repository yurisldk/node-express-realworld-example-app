import express from 'express';
import cors from 'cors';
import * as bodyParser from 'body-parser';
import routes from './app/routes/routes';
import HttpException from './app/models/http-exception.model';
import { seedDatabaseIfEmpty } from './app/routes/test/test.service';

const app = express();

/**
 * App Configuration
 */

app.use((req, res, next) => {
  const minDelay = parseInt(process.env.MIN_REQUEST_DELAY_MS || '0', 10);
  const maxDelay = parseInt(process.env.MAX_REQUEST_DELAY_MS || '0', 10);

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
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(routes);

// Serves images
app.use(express.static(__dirname + '/assets'));

app.get('/', (req: express.Request, res: express.Response) => {
  res.json({ status: 'API is running on /api' });
});

/* eslint-disable */
app.use(
  (
    err: Error | HttpException,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    // @ts-ignore
    if (err && err.name === 'UnauthorizedError') {
      return res.status(401).json({
        status: 'error',
        message: 'missing authorization credentials',
      });
      // @ts-ignore
    } else if (err && err.errorCode) {
      // @ts-ignore
      res.status(err.errorCode).json(err.message);
    } else if (err) {
      res.status(500).json(err.message);
    }
  }
);

/**
 * Server activation
 */

const PORT = process.env.PORT || 30400;

async function bootstrap() {
  if (
    process.env.NODE_ENV !== 'production' &&
    process.env.AUTO_SEED === 'true'
  ) {
    const seeded = await seedDatabaseIfEmpty();
    if (seeded) {
      console.info('seeded demo data into empty database');
    }
  }

  app.listen(PORT, () => {
    console.info(`server up on port ${PORT}`);
  });
}

bootstrap().catch((error) => {
  console.error('failed to start server', error);
  process.exit(1);
});
