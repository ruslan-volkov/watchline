const path = require('node:path');

module.exports = (request, options) => {
  const match = /^@watchline\/([^/]+)$/.exec(request);
  if (match) {
    const packageDir = path.join(options.rootDir, 'packages', match[1]);
    if (options.basedir.startsWith(packageDir + path.sep)) {
      return path.join(packageDir, 'src', 'index.ts');
    }
  }
  return options.defaultResolver(request, options);
};
