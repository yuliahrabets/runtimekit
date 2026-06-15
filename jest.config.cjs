/** @type {import('jest').Config} */
module.exports = {
  verbose: false,
  testRegex: '.*/*.spec.ts$',
  moduleFileExtensions: ['js', 'ts'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.json' }],
  },
  testEnvironment: 'node',
};
