/** @type {import('@expo/config').ExpoConfig} */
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
