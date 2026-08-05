const appJson = require("./app.json");

/** @type {import('@expo/config').ExpoConfig} */
module.exports = () => {
  const expo = appJson.expo;

  const apiBaseUrl = process.env.API_BASE_URL ?? expo.extra?.apiBaseUrl;
  const socketUrl = process.env.SOCKET_URL ?? expo.extra?.socketUrl;

  return {
    ...expo,
    extra: {
      ...expo.extra,
      apiBaseUrl,
      socketUrl,
    },
  };
};
