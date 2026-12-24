import test from 'node:test';
import assert from 'node:assert/strict';

import { getFollowers, getFollowing } from '../src/modules/follow/follow.service.js';
import { listMyCustomerLeads } from '../src/modules/analytics/business_analytics.service.js';
import { getAllReviews } from '../src/modules/business_review/business_review.service.js';
import { markCodCollected } from '../src/modules/business_order/business_order.service.js';

test('backend exports markCodCollected and listMyCustomerLeads', () => {
  assert.equal(typeof markCodCollected, 'function');
  assert.equal(typeof listMyCustomerLeads, 'function');
  assert.equal(typeof getFollowers, 'function');
  assert.equal(typeof getFollowing, 'function');
  assert.equal(typeof getAllReviews, 'function');
});

test('listMyCustomerLeads safely returns empty array for invalid userId', async () => {
  const res = await listMyCustomerLeads(0);
  assert.deepEqual(res, []);
});

test('markCodCollected rejects invalid order gracefully with 404', async () => {
  await assert.rejects(
    () => markCodCollected(999999999),
    (err) => err && err.statusCode === 404
  );
});
