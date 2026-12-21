const path = require('node:path');

module.exports = {
  plugins: {
    // The whole path: Next.js looks a plugin up from its own build folder, not from here.
    [path.join(process.cwd(), 'scripts', 'postcss-properties.cjs')]: {},
    tailwindcss: {},
    autoprefixer: {},
  },
};
