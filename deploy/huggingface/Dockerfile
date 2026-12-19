# Hugging Face Space (Docker SDK) – builds the Travelgate store straight from GitHub.
# To update the Space after pushing to GitHub: Space Settings → "Factory reboot".
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN git clone --depth 1 https://github.com/mazenkolaly/travel-gate /tmp/src && cp -r /tmp/src/store/. /app/ && rm -rf /tmp/src
RUN npm ci --omit=dev
ENV HOST=0.0.0.0 PORT=7860 TG_TRUST_PROXY=1 TG_SECURE_COOKIES=1 TG_PUBLIC=1 TG_DATA_DIR=/tmp/travelgate-data TG_FRAME_ANCESTORS=https://huggingface.co
EXPOSE 7860
CMD ["node", "--no-warnings", "server.js"]
