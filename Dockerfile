FROM node:22-bookworm-slim AS node22

FROM mcr.microsoft.com/playwright:v1.65.1-noble

COPY --from=node22 /usr/local/bin/node /usr/local/bin/node
COPY --from=node22 /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -sf ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
  && ln -sf ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
  && ln -sf /usr/local/bin/node /usr/bin/node \
  && ln -sf /usr/local/bin/npm /usr/bin/npm \
  && ln -sf /usr/local/bin/npx /usr/bin/npx \
  && mkdir -p /opt/txguard/workspace \
  && chown -R pwuser:pwuser /opt/txguard

USER pwuser
WORKDIR /opt/txguard

ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
ENV PATH="/opt/txguard/node_modules/.bin:${PATH}"

COPY --chown=pwuser:pwuser package.json package-lock.json ./
RUN npm ci

WORKDIR /opt/txguard/workspace
COPY --chown=pwuser:pwuser . .

EXPOSE 5173 4173 4000

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
