# syntax=docker/dockerfile:1
#
# Single multi-stage Dockerfile for every build target. Pick a stage with
# `target:` in the compose files:
#   docker-compose.yml       -> dev          (frontend + backend, hot reload)
#   docker-compose.prod.yml  -> web + api    (nginx static frontend + Express backend)

# Shared base: Node + project manifests. Node 22 meets Vite's engine range.
FROM node:22-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./

# dev: one image for BOTH the Vite frontend and the Express backend in local
# development. docker-compose mounts the source and provides the command, so this
# image only needs all dependencies installed.
FROM base AS dev
RUN npm ci
COPY . .
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

# build: compile the production frontend bundle. Vite inlines VITE_ values at
# build time, so the public keys must be passed as build arguments.
FROM base AS build
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_STRIPE_PUBLISHABLE_KEY
ARG VITE_API_URL
ARG VITE_APP_URL
ARG VITE_SENTRY_DSN
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY \
    VITE_STRIPE_PUBLISHABLE_KEY=$VITE_STRIPE_PUBLISHABLE_KEY \
    VITE_API_URL=$VITE_API_URL \
    VITE_APP_URL=$VITE_APP_URL \
    VITE_SENTRY_DSN=$VITE_SENTRY_DSN
RUN npm ci
COPY . .
RUN npm run build

# web: production frontend served by nginx (static files from the build stage).
FROM nginx:alpine AS web
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

# api: production Express backend. Runs the same /api handlers as Vercel via the
# server/index.ts adapter. A full install is required because the server runs
# through tsx (a devDependency) at runtime.
FROM base AS api
RUN npm ci
COPY server ./server
COPY api ./api
EXPOSE 3001
CMD ["npm", "run", "server:prod"]
