FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund --loglevel=http --prefer-offline
COPY server.js ./
USER node
EXPOSE 5000
CMD ["npm", "start"]