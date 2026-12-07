FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund

COPY tsconfig.json ./
COPY src ./src
RUN npm install --no-audit --no-fund typescript @types/node @types/express @types/compression \
 && npx tsc -p tsconfig.json \
 && npm prune --omit=dev

ENV NODE_ENV=production
EXPOSE 8787

CMD ["node", "dist/index.js"]
