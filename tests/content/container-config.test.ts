import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url);

function read(name: string): string {
  return readFileSync(new URL(name, root), 'utf8');
}

const dockerfile = read('Dockerfile');
const nginx = read('nginx.conf');
const composeDev = read('docker-compose.yml');
const composeProd = read('docker-compose.prod.yml');
const readme = read('README.md');

test('container files referenced by Compose and the Dockerfile exist', () => {
  for (const name of [
    'Dockerfile',
    'nginx.conf',
    'docker-compose.yml',
    'docker-compose.prod.yml',
    'package.json',
    'package-lock.json',
    'server/index.ts',
    'api',
    'scripts/dev.sh',
    'scripts/prod.sh',
    'scripts/down.sh',
  ]) {
    assert.equal(existsSync(new URL(name, root)), true, `${name} is missing`);
  }
});

test('the Dockerfile stages and copy paths match the Compose targets', () => {
  assert.equal(dockerfile.includes('FROM node:22-alpine AS base'), true);
  assert.equal(dockerfile.includes('FROM base AS dev'), true);
  assert.equal(dockerfile.includes('FROM base AS build'), true);
  assert.equal(dockerfile.includes('FROM nginx:alpine AS web'), true);
  assert.equal(dockerfile.includes('FROM base AS api'), true);
  assert.equal(dockerfile.includes('COPY nginx.conf /etc/nginx/conf.d/default.conf'), true);
  assert.equal(dockerfile.includes('COPY --from=build /app/dist /usr/share/nginx/html'), true);
  assert.equal(dockerfile.includes('COPY server ./server'), true);
  assert.equal(dockerfile.includes('COPY api ./api'), true);
  assert.equal(composeDev.includes('target: dev'), true);
  assert.equal(composeProd.includes('target: web'), true);
  assert.equal(composeProd.includes('target: api'), true);
  assert.equal(composeDev.includes('dockerfile: Dockerfile'), true);
  assert.equal(composeProd.includes('dockerfile: Dockerfile'), true);
});

test('nginx serves the built app and proxies /api to the backend service', () => {
  assert.equal(nginx.includes('root /usr/share/nginx/html;'), true);
  assert.equal(nginx.includes('try_files $uri $uri/ /index.html;'), true);
  assert.equal(nginx.includes('location /api'), true);
  assert.equal(nginx.includes('proxy_pass http://backend:3001;'), true);
});

test('Compose points the frontend at the backend and reads .env.local', () => {
  assert.equal(composeDev.includes('VITE_PROXY_TARGET=http://backend:3001'), true);
  assert.equal(composeDev.includes('.env.local'), true);
  assert.equal(composeProd.includes('.env.local'), true);
  assert.equal(composeProd.includes('- .env\n'), false);
  assert.equal(composeProd.includes('8080:80'), true);
  assert.equal(composeProd.includes('3001:3001'), true);
  assert.equal(readme.includes('proxies `/api` to the backend container'), true);
  assert.equal(read('scripts/dev.sh').includes('docker compose up --build'), true);
  assert.equal(read('scripts/prod.sh').includes('docker compose -f docker-compose.prod.yml up --build'), true);
  assert.equal(read('package.json').includes('"docker:dev": "docker compose up"'), true);
  assert.equal(read('server/index.ts').includes("app.listen(Number(PORT), '0.0.0.0'"), true);
});
