# Estágio 1: Build do Frontend (React + Vite)
FROM node:20-slim AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# Estágio 2: Backend (Node.js + Puppeteer/Chromium)
FROM node:20-slim

# Instalar dependências para rodar o Chromium no Linux
RUN apt-get update && apt-get install -y \
    fonts-liberation \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libc6 \
    libcairo2 \
    libcups2 \
    libdbus-1-3 \
    libexpat1 \
    libfontconfig1 \
    libgbm1 \
    libgcc1 \
    libglib2.0-0 \
    libgtk-3-0 \
    libnspr4 \
    libnss3 \
    libpango-1.0-0 \
    libpangocairo-1.0-0 \
    libstdc++6 \
    libx11-6 \
    libx11-xcb1 \
    libxcb1 \
    libxcomposite1 \
    libxcursor1 \
    libxdamage1 \
    libxext6 \
    libxfixes3 \
    libxi6 \
    libxrandr2 \
    libxrender1 \
    libxss1 \
    libxtst6 \
    lsb-release \
    wget \
    xdg-utils \
    chromium \
    --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Variável de ambiente para o Puppeteer encontrar o Chromium instalado
ENV CHROME_PATH=/usr/bin/chromium
ENV HEADLESS=true

# Copiar arquivos do backend
COPY package*.json ./
RUN npm install --production

COPY server.js ./
COPY database.json ./

# Copiar o build do frontend para ser servido pelo backend ou por um sub-diretório
# Para simplificar, o backend pode servir os arquivos estáticos
COPY --from=frontend-builder /app/frontend/dist ./public

EXPOSE 3001

CMD ["node", "server.js"]
