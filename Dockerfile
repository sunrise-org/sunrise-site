# The pages exactly as built: npm run build, then docker build -f frontend/site/Dockerfile frontend/site (CI builds from site-web.yml's own dist/).
FROM caddy:2.11.9-alpine
ENV XDG_CONFIG_HOME=/tmp/caddy/config XDG_DATA_HOME=/tmp/caddy/data
COPY dist /srv/site
COPY Caddyfile /etc/caddy/Caddyfile
USER 1000:1000
EXPOSE 8080
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
