FROM mcr.microsoft.com/playwright:v1.65.1-noble

WORKDIR /workspace

ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

EXPOSE 5173 4173

CMD ["npm", "run", "dev"]
