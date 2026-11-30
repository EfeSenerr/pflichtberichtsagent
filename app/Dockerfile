# Pflichtberichtsagent – production image for Azure Container Apps (built with `az acr build`).
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
# The local lockfile resolves through an internal npm feed; inside ACR use the public registry.
RUN rm -f package-lock.json && npm install --no-audit --no-fund --registry=https://registry.npmjs.org/

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app && mkdir -p /app/.data && chown app:app /app/.data
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
USER app
EXPOSE 3000
CMD ["node", "server.js"]
