const DEFAULT_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DEFAULT_GL_ARGS = '--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --enable-webgl';

function text(source, name, fallback) {
  const value = source[name];
  return value === undefined || value === '' ? fallback : value;
}

function parseEntorno(source) {
  return Object.freeze({ chrome: text(source, 'CHROME', DEFAULT_CHROME), glArgs: text(source, 'GL_ARGS', DEFAULT_GL_ARGS).split(' ') });
}

module.exports = { parseEntorno, entorno: parseEntorno(process.env) };
