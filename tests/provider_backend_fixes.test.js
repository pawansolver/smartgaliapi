import test from 'node:test';
import assert from 'node:assert/strict';
import { noCache } from '../src/middleware/noCache.middleware.js';
import { stripReviewMetaTags } from '../src/modules/service_review/service_review.service.js';
import {
  createProviderCredentialSchema,
  updateProviderCredentialSchema,
} from '../src/modules/service_provider_profile/service_provider_profile.validation.js';
import fs from 'node:fs';
import path from 'node:path';

test('noCache middleware sets strict anti-cache headers', () => {
  const headers = {};
  let nextCalled = false;
  const res = {
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
  };
  noCache({}, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.match(headers['cache-control'], /no-store/);
  assert.match(headers['cache-control'], /no-cache/);
  assert.equal(headers['pragma'], 'no-cache');
  assert.equal(headers['expires'], '0');
});

test('stripReviewMetaTags removes leaked Quality/Highlights/Photos tags', () => {
  const sample =
    'Bahut badhiya kaam kiya\n[Quality: 5★ | Punctuality: 5★ | Behavior: 5★ | Photos: https://api.smartgali.com/uploads/reviews/abc.jpg]';
  assert.equal(stripReviewMetaTags(sample), 'Bahut badhiya kaam kiya');

  const sample2 =
    'Time par kaam complete hua [Quality: 5★ | Punctuality: 5★] [Highlights: Arrived Right on Time]';
  assert.equal(stripReviewMetaTags(sample2), 'Time par kaam complete hua');

  assert.equal(stripReviewMetaTags('[Quality: 5★]'), '');
  assert.equal(stripReviewMetaTags(null), '');
});

test('service_review.service.js removes hardcoded provider 14/2 merge, 391 admin bypass, and 391 fallback', () => {
  const filePath = path.resolve('src/modules/service_review/service_review.service.js');
  const src = fs.readFileSync(filePath, 'utf8');

  assert.equal(src.includes('provIdNum === 14 || provIdNum === 2'), false);
  assert.equal(src.includes('Number(actorId) === 391'), false);
  assert.equal(src.includes('providerProfile?.user_id || 391'), false);
  assert.equal(src.includes('formatReviewNotificationMessage(rating, comment)'), true);
});

test('provider credential Joi validation schemas accept qualifications/licenses and reject empty updates', () => {
  const qualRes = createProviderCredentialSchema.validate({
    credential_type: 'qualification',
    title: 'ITI Electrician Diploma',
    subtitle: 'National Trade Certificate',
    issuing_authority: 'NCVT India',
    credential_number: 'NTC-2021-8891',
  });
  assert.equal(qualRes.error, undefined);

  const licRes = createProviderCredentialSchema.validate({
    credential_type: 'license',
    title: 'Electrical Supervisor Permit',
    subtitle: 'Electrician',
    issuing_authority: 'Energy Dept',
    credential_number: 'LIC-4421',
    expiry_date: '2029-12-31',
  });
  assert.equal(licRes.error, undefined);

  const invalidCreate = createProviderCredentialSchema.validate({
    credential_type: 'license',
  });
  assert.ok(invalidCreate.error);

  const emptyUpdate = updateProviderCredentialSchema.validate({});
  assert.ok(emptyUpdate.error);
});
