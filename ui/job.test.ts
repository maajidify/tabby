import test from 'node:test';
import assert from 'node:assert/strict';
import { makeJob } from './job.ts';

test('exports exactly the inputs for a purchase preview', () => {
  assert.deepEqual(makeJob('  Caption the product demo.  ', '25', 'Tabby.ETH'), {
    task: 'Caption the product demo.', budget: '25000000',
    provider: { id: 'tabby.eth', service: 'English captions' }
  });
});

test('converts the smallest USDC unit and large decimal values exactly', () => {
  assert.equal(makeJob('Captions', '0.000001', 'tabby.eth').budget, '1');
  assert.equal(makeJob('Captions', '9007199254740993.123456', 'captions.tabby.eth').budget, '9007199254740993123456');
});

test('rejects invalid requests before export', () => {
  for (const amount of ['', '0', '-1', '1e2', '2.0000001', '9'.repeat(78)]) {
    assert.throws(() => makeJob('Captions', amount, 'tabby.eth'));
  }
  for (const name of ['', 'tabby', 'https://tabby.eth', 'bad..eth', '0x1234']) {
    assert.throws(() => makeJob('Captions', '25', name));
  }
  assert.throws(() => makeJob(' ', '25', 'tabby.eth'));
});
