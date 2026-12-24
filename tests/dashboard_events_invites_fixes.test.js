import test from 'node:test';
import assert from 'node:assert/strict';

import {
  parseCompositeEventCursor,
  buildCompositeEventCursor,
} from '../src/modules/event/event.service.js';
import { matchesNotificationScope } from '../src/modules/notification/notification.service.js';
import { invalidateHomeOverviewCache } from '../src/modules/home/home.service.js';

test('parseCompositeEventCursor supports offset, composite startAt:id, and legacy numeric id', () => {
  assert.deepEqual(parseCompositeEventCursor('offset:30'), {
    type: 'offset',
    offset: 30,
  });

  const ts = Date.UTC(2026, 6, 7, 11, 44, 0);
  const comp = parseCompositeEventCursor(`${ts}:132`);
  assert.equal(comp.type, 'composite');
  assert.equal(comp.id, 132);
  assert.equal(comp.startAt.getTime(), ts);

  assert.deepEqual(parseCompositeEventCursor('132'), {
    type: 'legacy_id',
    id: 132,
  });

  assert.equal(parseCompositeEventCursor(''), null);
  assert.equal(parseCompositeEventCursor(null), null);
});

test('buildCompositeEventCursor produces parseable round-trip cursor', () => {
  const start = new Date('2026-07-08T11:42:00.000Z');
  const raw = buildCompositeEventCursor({ id: 263, start_at: start });
  const parsed = parseCompositeEventCursor(raw);
  assert.equal(parsed.type, 'composite');
  assert.equal(parsed.id, 263);
  assert.equal(parsed.startAt.getTime(), start.getTime());
});

test('event_invitation and community_invitation notifications are visible in resident & society_admin bell scopes', () => {
  const eventInvite = {
    type: 'event_invitation',
    title: 'Event Invitation',
    data: {
      target: 'event_invitation',
      eventId: 132,
      invitationId: 9,
      profileRole: 'resident',
    },
  };
  const commInvite = {
    type: 'community_invitation',
    title: 'Community Invitation',
    data: {
      target: 'community_invitation',
      communityId: 41,
      invitationId: 12,
      profileRole: 'resident',
    },
  };

  assert.equal(matchesNotificationScope(eventInvite, { scope: 'resident' }), true);
  assert.equal(matchesNotificationScope(eventInvite, { scope: 'society_admin' }), true);
  assert.equal(matchesNotificationScope(eventInvite, { scope: 'business' }), false);
  assert.equal(matchesNotificationScope(eventInvite, { scope: 'provider' }), false);

  assert.equal(matchesNotificationScope(commInvite, { scope: 'resident' }), true);
  assert.equal(matchesNotificationScope(commInvite, { scope: 'society_admin' }), true);
  assert.equal(matchesNotificationScope(commInvite, { scope: 'business' }), false);
  assert.equal(matchesNotificationScope(commInvite, { scope: 'provider' }), false);
});

test('invalidateHomeOverviewCache executes safely for null and specific userId', () => {
  assert.doesNotThrow(() => invalidateHomeOverviewCache(null));
  assert.doesNotThrow(() => invalidateHomeOverviewCache(42));
});
