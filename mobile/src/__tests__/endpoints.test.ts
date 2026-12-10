import {
  authCases,
  chatCases,
  check,
  feedCases,
  reportCases,
  shopCases,
  socialCases,
  watchCases,
} from './endpointCases';

describe.each([
  ['auth', authCases],
  ['reports', reportCases],
  ['chat', chatCases],
  ['feed', feedCases],
  ['social', socialCases],
  ['shop', shopCases],
  ['watch', watchCases],
])('%s endpoints build the right request', (_area, cases) => {
  it.each(cases.map((c) => [c.name, c] as const))('%s', async (_name, c) => {
    await check(c);
  });
});
