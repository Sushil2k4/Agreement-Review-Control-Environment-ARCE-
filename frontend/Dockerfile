FROM node:24.13.1-bookworm-slim AS build
WORKDIR /web
COPY package*.json ./
RUN npm ci --no-fund --no-audit
COPY . .
ARG VITE_CLERK_PUBLISHABLE_KEY
RUN npm run build && node configure-csp.mjs
FROM nginx:1.29.5-alpine
COPY --from=build /web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /web/dist /usr/share/nginx/html
