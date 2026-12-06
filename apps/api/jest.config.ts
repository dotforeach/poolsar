// apps/api/jest.config.ts
import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir:              'src',
  testRegex:            '.*\\.spec\\.ts$',
  // Fastify 5.12+ arrastra dependencias ESM-only (cookie@2, path-to-regexp@9);
  // Jest 29 (CJS) las transpila con ts-jest en lugar de ignorarlas.
  transform:            { '^.+\\.(t|j)s$': ['ts-jest', { tsconfig: { allowJs: true, esModuleInterop: true } }] },
  transformIgnorePatterns: ['^(?!.*(cookie@2|path-to-regexp@9)).*node_modules'],
  collectCoverageFrom:  ['**/*.(t|j)s'],
  coverageDirectory:    '../coverage',
  testEnvironment:      'node',
  roots:                ['<rootDir>', '../test'],
  moduleNameMapper: {
    '^@poolsar/types(.*)$':  '<rootDir>/../../../packages/types/src$1',
    '^@poolsar/config(.*)$': '<rootDir>/../../../packages/config/src$1',
    '^@poolsar/utils(.*)$':  '<rootDir>/../../../packages/utils/src$1',
  },
};

export default config;
