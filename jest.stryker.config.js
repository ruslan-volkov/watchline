// The Jest config Stryker runs each mutant against: only the project of the mutated
// package, read from the root config so `npx jest` and Stryker cannot drift.
const { projects } = require('./jest.config.js');

const domain = projects.find((project) => project.displayName === 'domain');

// As a top-level config rather than a project, rootDir is relative to this file.
module.exports = { ...domain, rootDir: domain.rootDir.replace('<rootDir>/', '') };
