FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
USER node
# setup is idempotent: creates missing tables and the first admin, then starts the server
CMD ["sh", "-c", "node scripts/setup.js && node server.js"]
