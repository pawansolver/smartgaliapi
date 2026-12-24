import test from 'node:test';
import assert from 'node:assert/strict';
import sequelize from '../src/config/db.js';
import {
  buildLeadCustomerKey,
  mergeLeadThreadNotificationPayload,
  matchesNotificationScope,
} from '../src/modules/notification/notification.service.js';
import { listBusinessLeads } from '../src/modules/analytics/business_analytics.service.js';
import { getReviewsByBusinessId } from '../src/modules/business_review/business_review.service.js';

test('buildLeadCustomerKey prioritizes customerUserId, then 10-digit phone, then name', () => {
  assert.equal(buildLeadCustomerKey({ customerUserId: 9235, customerPhone: '9638722629', customerName: 'pooja' }), 'uid:9235');
  assert.equal(buildLeadCustomerKey({ customerPhone: '+91 96387-22629', customerName: 'pooja' }), 'phone:9638722629');
  assert.equal(buildLeadCustomerKey({ customerName: 'Saumya Singh' }), 'name:saumya singh');
});

test('mergeLeadThreadNotificationPayload chains repeated customer enquiries WhatsApp-style and deduplicates by leadId', () => {
  const first = mergeLeadThreadNotificationPayload({
    incomingMessage: 'General Enquiry — "hi" (9638722629)',
    incomingData: {
      businessId: 239,
      leadId: 51,
      customerUserId: 9235,
      customerName: 'pooja sharma',
      customerPhone: '9638722629',
      customerAvatar: 'http://localhost:5000/uploads/avatars/d97597bc.jpg',
      inquiryType: 'General Enquiry',
      leadMessage: 'hi',
    },
    businessId: 239,
    actorId: 9235,
    actorName: 'pooja sharma',
  });
  assert.equal(first.title, 'New Customer Enquiry: pooja sharma');
  assert.equal(first.enquiryCount, 1);

  const second = mergeLeadThreadNotificationPayload({
    existingData: first.data,
    existingTitle: first.title,
    existingMessage: first.message,
    incomingMessage: 'General Enquiry — "ho" (9638722629)',
    incomingData: {
      businessId: 239,
      leadId: 52,
      customerUserId: 9235,
      customerName: 'pooja sharma',
      customerPhone: '9638722629',
      inquiryType: 'General Enquiry',
      leadMessage: 'ho',
    },
    businessId: 239,
    actorId: 9235,
    actorName: 'pooja sharma',
  });
  assert.equal(second.title, 'New Customer Enquiries: pooja sharma (2)');
  assert.match(second.message, /^2 enquiries • Latest: "ho"/);
  assert.equal(second.recentEnquiries.length, 2);
  assert.deepEqual(
    second.recentEnquiries.map((e) => e.message),
    ['hi', 'ho'],
  );

  // Repeating the same leadId should NOT double-increment enquiryCount
  const dup = mergeLeadThreadNotificationPayload({
    existingData: second.data,
    existingTitle: second.title,
    existingMessage: second.message,
    incomingMessage: 'General Enquiry — "ho" (9638722629)',
    incomingData: {
      businessId: 239,
      leadId: 52,
      customerUserId: 9235,
      customerName: 'pooja sharma',
      leadMessage: 'ho',
    },
    businessId: 239,
  });
  assert.equal(dup.enquiryCount, 2);
  assert.equal(dup.recentEnquiries.length, 2);
});

test('matchesNotificationScope includes business_review for business scope and excludes provider/resident leaks', () => {
  assert.equal(
    matchesNotificationScope(
      {
        type: 'business_review',
        title: 'New 5★ Store Review',
        data: { profileRole: 'business', businessId: 239, target: 'business_review' },
      },
      { scope: 'business', businessId: 239 },
    ),
    true,
  );
  assert.equal(
    matchesNotificationScope(
      {
        type: 'service_review',
        title: 'New Service Review',
        data: { profileRole: 'provider', providerId: 12 },
      },
      { scope: 'business', businessId: 239 },
    ),
    false,
  );
});

test('Live MySQL listBusinessLeads and getReviewsByBusinessId enrich customer avatars and review photos', async () => {
  try {
    await sequelize.authenticate();
    const leads = await listBusinessLeads(239);
    assert.ok(leads.length > 0, 'Expected live leads for business 239');
    const saumyaLead = leads.find((l) => Number(l.customer_user_id) === 9236);
    const poojaLead = leads.find((l) => Number(l.customer_user_id) === 9235);
    assert.ok(saumyaLead?.customer_avatar, 'Expected customer_avatar for Saumya Singh (9236)');
    assert.ok(poojaLead?.customer_avatar, 'Expected customer_avatar for pooja sharma (9235)');

    const revRes = await getReviewsByBusinessId(239, null);
    assert.ok(revRes.items.length >= 2, 'Expected live reviews for business 239');
    const poojaRev = revRes.items.find((r) => Number(r.id) === 78);
    assert.ok(poojaRev, 'Expected live review 78');
    assert.ok(poojaRev.userAvatar, 'Expected userAvatar on review 78');
    assert.ok(Array.isArray(poojaRev.photos) && poojaRev.photos.length >= 1, 'Expected review photos on review 78');
  } finally {
    await sequelize.close();
  }
});
