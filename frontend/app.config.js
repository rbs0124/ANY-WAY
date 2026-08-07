/** @type {import('@expo/config').ExpoConfig} */
const path = require("path");

if (process.env.USE_RENDER_API === "1") {
  require("dotenv").config({ path: path.join(__dirname, ".env.render") });
}

module.exports = ({ config }) => {
  const apiBaseUrl = process.env.API_BASE_URL ?? config.extra?.apiBaseUrl;
  const socketUrl = process.env.SOCKET_URL ?? config.extra?.socketUrl;

  return {
    ...config,
    extra: {
      ...config.extra,
      apiBaseUrl,
      socketUrl,
    },
  };
};
