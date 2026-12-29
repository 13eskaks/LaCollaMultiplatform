// app.json és la configuració; ací només s'afig la ruta quan la web no penja de l'arrel del domini.
module.exports = ({ config }) => process.env.WEB_BASE_URL
  ? { ...config, experiments: { ...config.experiments, baseUrl: process.env.WEB_BASE_URL } }
  : config
