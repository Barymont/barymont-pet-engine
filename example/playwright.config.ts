import { avatarTestConfig } from '@barymont/pet-engine/testing';

export default {
  ...avatarTestConfig({ root: '.', port: 5195 }),
  projects: ['nox', 'camo', 'luma', 'chat'].map((name) => ({ name, testDir: `${name}/test` })),
};
