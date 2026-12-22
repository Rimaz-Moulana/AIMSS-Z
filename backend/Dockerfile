FROM node:22-alpine AS base
WORKDIR /app

RUN apk add --no-cache openssl curl

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

COPY prisma ./prisma
RUN npx prisma generate

COPY src ./src

RUN mkdir -p /app/uploads/materials /app/uploads/papers

EXPOSE 5000

CMD ["sh", "-c", "npx prisma db push && node prisma/seed.js && node src/server.js"]
