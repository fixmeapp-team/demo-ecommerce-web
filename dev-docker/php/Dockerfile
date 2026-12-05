ARG PHP_VERSION=8.4
ARG NODE_VERSION=24

FROM node:${NODE_VERSION} AS node
FROM composer:2 AS composer

FROM php:${PHP_VERSION}-cli

ARG UID=1000
ARG GID=1000

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        git unzip curl ca-certificates libpq-dev libicu-dev libzip-dev \
    && docker-php-ext-install pdo_pgsql pgsql intl zip bcmath pcntl opcache \
    && rm -rf /var/lib/apt/lists/*

# Composer
COPY --from=composer /usr/bin/composer /usr/bin/composer

# Node.js (for Vite assets that ship with new Laravel apps)
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

# Non-root user that matches the host user, so files created in the bind mount belong to you
RUN groupadd -o -g ${GID} dev \
    && useradd -o -m -u ${UID} -g ${GID} -s /bin/bash dev

USER dev
ENV COMPOSER_HOME=/home/dev/.composer
ENV PATH="/home/dev/.composer/vendor/bin:${PATH}"
RUN mkdir -p /home/dev/.composer/cache \
    && composer global require laravel/installer

WORKDIR /workspace/backend-php
EXPOSE 8000
