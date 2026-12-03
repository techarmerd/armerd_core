# One image: builds the web app, then runs the API which also serves it.
FROM node:22-slim AS web
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web ./
RUN npm run build

FROM node:22-slim
ENV NODE_ENV=production TZ=Asia/Kolkata
WORKDIR /app/server
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/prisma ./prisma
RUN npx prisma generate
COPY server/src ./src
COPY --from=web /app/web/dist /app/web/dist
RUN mkdir -p uploads && chown -R node:node /app
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://localhost:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Apply any new database migrations (safe from several copies at once), optionally run first-time setup when BOOTSTRAP=on
# (safe to repeat), then start.
CMD ["sh", "-c", "npx prisma migrate deploy && if [ \"$BOOTSTRAP\" = on ]; then node prisma/bootstrap.js; fi && node src/index.js"]
