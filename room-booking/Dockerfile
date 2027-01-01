FROM node:24-trixie-slim
ARG version=0.14.3
ARG checksum=e2082277c045bcc45dc8e8f962166479e806009669a1e4b276796da3272549c4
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
