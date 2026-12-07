# Akshéon: the shop and its admin, built and run on Node 22 LTS (22.12 or newer, as Prisma requires).
# The database and uploaded photographs live in /app/data: mount a persistent volume there.

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
# Installs every dependency (and generates the database client, postinstall)
RUN npm ci

FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# A throwaway database for the build, filled with the house's catalogue, so pre-built pages are complete
ENV DATABASE_URL=file:/tmp/build.db
RUN npx prisma generate  && npx prisma migrate deploy  && npx tsx prisma/seed.ts > /dev/null  && npm run build

FROM node:22-bookworm-slim AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_URL=file:/app/data/aksheon.db
COPY --from=build /app ./
RUN mkdir -p /app/data
VOLUME ["/app/data"]
EXPOSE 3000
CMD ["sh", "scripts/start.sh"]
