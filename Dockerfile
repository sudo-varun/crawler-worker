FROM node:19-slim

ENV NODE_ENV=production

WORKDIR /app

RUN apt-get update \
  && apt-get install -y \
    build-essential \
    ca-certificates \
    cmake \
    git \
    gnupg \
    gir1.2-gstreamer-1.0 \
    gstreamer1.0-libav \
    jq \
    libbrotli-dev \
    libbrotli1 \
    libenchant-2-dev \
    libgles2-mesa \
    libgstreamer-plugins-base1.0-0 \
    libharfbuzz-icu0 \
    libhyphen-dev \
    libnotify4 \
    libopenjp2-7 \
    libpng16-16 \
    libsecret-1-0 \
    libxss1 \
    procps \
    tini \
    wget \
  && wget -q -O - https://dl-ssl.google.com/linux/linux_signing_key.pub | apt-key add - \
  && sh -c 'echo "deb [arch=amd64] http://dl.google.com/linux/chrome/deb/ stable main" >> /etc/apt/sources.list.d/google.list' \
  && apt-get update \
  && apt-get install -y google-chrome-stable \
  && git clone --recursive https://github.com/google/woff2.git \
  && cd woff2 \
  && make all \
  && mv woff2_compress woff2_decompress /usr/local/bin/ \
  && cd .. \
  && rm -rf /woff2 \
  && apt-get --purge remove -y build-essential git \
  && apt-get autoremove -y \
  && rm -rf /var/lib/apt/lists/*

COPY . .

ARG ENVIRONMENT
ARG NPM_TOKEN

RUN echo //npm.pkg.github.com/:_authToken=$NPM_TOKEN >> ~/.npmrc
RUN echo @Abine:registry=https://npm.pkg.github.com >> ~/.npmrc


RUN echo "ENVIRONMENT: $ENVIRONMENT"
RUN if [ "$ENVIRONMENT" != "prod" ]; then sed -i '/"@Abine\/.*": "latest"/ s/"latest"/"test"/' package.json; fi
RUN bash install_packages.sh

RUN cat package.json

RUN npm install --production \
  && npx /app/node_modules/playwright install-deps \
  && npm cache clean --force \
  && useradd -ms /bin/bash app \
  && chown -R app /app

USER app

RUN npx /app/node_modules/playwright install

ENTRYPOINT ["/usr/bin/tini", "--"]

CMD [ "node", "index.js" ]
