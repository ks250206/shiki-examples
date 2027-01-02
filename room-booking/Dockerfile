FROM node:24-trixie-slim
ARG version=0.15.2
ARG checksum=1d0267dce122ad89c2c5f93e027d6d1f836d62ff78d3d51b2ace87492a6845ce
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates curl sqlite3 unzip \
    && rm -rf /var/lib/apt/lists/*
RUN name="shiki-${version}-x86_64-unknown-linux-gnu" \
    && curl --fail -sSL --retry 3 -o /tmp/shiki.zip "https://github.com/ks250206/shiki-lang/releases/download/v${version}/$name.zip" \
    && echo "$checksum  /tmp/shiki.zip" | sha256sum -c - \
    && unzip -q /tmp/shiki.zip -d /opt && ln -s "/opt/$name/shiki" /usr/local/bin/shiki \
    && rm /tmp/shiki.zip
WORKDIR /app
COPY . .
RUN mkdir -p data && chown -R node:node /app
USER node
RUN npm ci && npm run build && shiki check api --locked \
    && node scripts/container.mjs
EXPOSE 4173
CMD ["bash","scripts/start.sh", "0.0.0.0:4173"]
