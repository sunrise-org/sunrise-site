# Built from the repository root: docker build -f frontend/site/Dockerfile --secret id=github_token,env=GITHUB_TOKEN .
FROM node:24-bookworm-slim AS build
WORKDIR /src/frontend/site
ENV ASTRO_TELEMETRY_DISABLED=1
COPY frontend/site/package.json frontend/site/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/site ./
ARG SITE_URL=https://playsunrise.net
ENV SITE_URL=$SITE_URL
RUN --mount=type=secret,id=github_token,env=GITHUB_TOKEN npm run build

FROM caddy:2.11.9-alpine
ENV XDG_CONFIG_HOME=/tmp/caddy/config XDG_DATA_HOME=/tmp/caddy/data
COPY --from=build /src/frontend/site/dist /srv/site
COPY --from=build /src/frontend/site/Caddyfile /etc/caddy/Caddyfile
USER 1000:1000
EXPOSE 8080
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
