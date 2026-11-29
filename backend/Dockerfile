FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .
RUN mkdir -p storage/private_uploads storage/private_reports

EXPOSE 5000

CMD ["node", "server.js"]
