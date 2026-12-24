# The family server on a rented machine (README.md, "On a rented server").
FROM node:24-alpine
WORKDIR /game
COPY index.html manifest.webmanifest ./
COPY icons ./icons
COPY js ./js
COPY server/*.js ./server/
# Not the administrator, and nothing here can be changed by the game.
USER node
EXPOSE 4747
CMD ["node", "server/server.js", "--cloud"]
