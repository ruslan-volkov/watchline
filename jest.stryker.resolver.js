// For Stryker's merged Jest config (jest.stryker.config.js): what each package project's
// moduleNameMapper does in `npx jest`, per importing file.
//
// Inside `packages/<name>`, `@watchline/<name>` resolves to that package's source in the
// sandbox, so its tests see its mutants. Anywhere else it resolves as usual, through the
// node_modules symlink to the unmutated original: a `client` test that reaches into
// `domain` never covers a `domain` mutant, so each mutant runs only its own package's tests.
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
