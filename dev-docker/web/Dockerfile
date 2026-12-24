ARG NODE_VERSION=24

FROM node:${NODE_VERSION}

ARG UID=1000
ARG GID=1000

# Non-root user that matches the host user (-o: the image's "node" user may already use the same UID)
RUN groupadd -o -g ${GID} dev \
    && useradd -o -m -u ${UID} -g ${GID} -s /bin/bash dev \
    && mkdir -p /home/dev/.npm \
    && chown -R dev:dev /home/dev

USER dev

WORKDIR /workspace/web
EXPOSE 5173 5174
