# Laravel for Rust requires Rust 1.99 or later, Node.js LTS and Git.
# https://laravel.com/rust/docs/installation
ARG RUST_VERSION=1.99
ARG NODE_VERSION=24

FROM node:${NODE_VERSION} AS node

FROM rust:${RUST_VERSION}

ARG UID=1000
ARG GID=1000

RUN apt-get update \
    && apt-get install -y --no-install-recommends git curl ca-certificates pkg-config libssl-dev \
    && rm -rf /var/lib/apt/lists/*

# Node.js LTS
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s /usr/local/lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s /usr/local/lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

# Non-root user that matches the host user. It owns CARGO_HOME so the cache volumes are writable.
RUN groupadd -o -g ${GID} dev \
    && useradd -o -m -u ${UID} -g ${GID} -s /bin/bash dev \
    && mkdir -p /usr/local/cargo/registry /usr/local/cargo/git \
    && chown -R dev:dev /usr/local/cargo /usr/local/rustup

USER dev

# Laravel CLI (installs into ~/.laravel/bin)
RUN curl -fsSL https://laravel.com/install.sh | sh
ENV PATH="/home/dev/.laravel/bin:${PATH}"

WORKDIR /workspace/backend-rust
EXPOSE 8000
