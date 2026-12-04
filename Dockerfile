FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && chown -R node:node .next
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
USER node
# setup is idempotent: creates missing tables and the first admin (password printed to the logs), then starts the app
CMD ["sh", "-c", "npx tsx scripts/setup.ts && npx next start -p $PORT"]
