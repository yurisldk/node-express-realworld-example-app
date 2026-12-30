FROM node:22-alpine AS builder

WORKDIR /app
ENV CHECKPOINT_DISABLE=1

COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --ignore-scripts

COPY prisma.config.ts tsconfig.json tsconfig.app.json tsconfig.build.json ./
COPY src ./src
RUN ./node_modules/.bin/prisma generate && yarn build

FROM node:22-alpine
WORKDIR /app
ENV CHECKPOINT_DISABLE=1

RUN apk add --no-cache openssl && \
    addgroup --system api && \
    adduser --system -G api api

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json /app/yarn.lock /app/prisma.config.ts ./
COPY --from=builder /app/dist/api ./api
COPY --from=builder /app/src/prisma ./src/prisma

RUN chown -R api:api /app

COPY entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

USER api

EXPOSE 30400

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]

ARG VERSION
ARG BUILD_DATE
ARG GIT_COMMIT

LABEL org.opencontainers.image.source="https://github.com/yurisldk/node-express-realworld-example-app" \
      org.opencontainers.image.url="https://github.com/yurisldk/node-express-realworld-example-app" \
      org.opencontainers.image.documentation="https://github.com/yurisldk/node-express-realworld-example-app#readme" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.created="${BUILD_DATE}" \
      org.opencontainers.image.revision="${GIT_COMMIT}" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.title="realworld-api"
