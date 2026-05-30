// apps/api/jest.config.ts
import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir:              'src',
  testRegex:            '.*\\.spec\\.ts$',
  transform:            { '^.+\\.(t|j)s$': 'ts-jest' },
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
