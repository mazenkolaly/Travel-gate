# Travelgate E-Business Store – container for free hosting (Hugging Face Spaces, Docker SDK)
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
ENV HOST=0.0.0.0 PORT=7860 TG_TRUST_PROXY=1 TG_SECURE_COOKIES=1 TG_PUBLIC=1 TG_DATA_DIR=/tmp/travelgate-data TG_FRAME_ANCESTORS=https://huggingface.co
EXPOSE 7860
CMD ["node", "--no-warnings", "server.js"]
