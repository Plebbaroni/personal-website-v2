import * as migration_20261217_072828_init from './20261217_072828_init';

export const migrations = [
  {
    up: migration_20261217_072828_init.up,
    down: migration_20261217_072828_init.down,
    name: '20261217_072828_init'
  },
];
