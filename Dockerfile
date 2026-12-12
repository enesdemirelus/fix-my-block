# One container: builds the Expo web app, then runs the backend, which serves
# both the API and the web build on $PORT. API keys come from Railway variables.
FROM node:24-slim

WORKDIR /srv

# --- web app build ---
COPY app/package.json app/package-lock.json ./app/
RUN cd app && npm ci --no-audit --no-fund
COPY app ./app
RUN cd app && EXPO_NO_TELEMETRY=1 npx expo export --platform web

# --- backend ---
COPY backend/package.json backend/package-lock.json ./backend/
RUN cd backend && npm ci --no-audit --no-fund
COPY backend ./backend

ENV NODE_ENV=production
WORKDIR /srv/backend
CMD ["npx", "tsx", "src/server.ts"]
