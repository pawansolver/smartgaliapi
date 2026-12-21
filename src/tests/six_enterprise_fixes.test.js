import test from 'node:test';
import assert from 'node:assert/strict';

import { parseReviewAspectAndMeta } from '../modules/service_review/service_review.service.js';
import {
  isActivityStatusVisible,
  getActivityVisibilityMap,
  maskPresenceForViewer,
} from '../modules/profile/privacy_helper.js';
import PrivacySetting from '../modules/profile/privacy_setting.model.js';
import Follow from '../modules/follow/follow.model.js';
import User from '../modules/user/user.model.js';
import ChatParticipant from '../modules/chat_participant/chat_participant.model.js';
import { getUserPublicProfile } from '../modules/follow/follow.service.js';
import { getChatMembers } from '../modules/chat_participant/chat_participant.service.js';
import { matchesNotificationScope } from '../modules/notification/notification.service.js';

test('parseReviewAspectAndMeta extracts photos from remark JSON, top-level photos, and [Photos:] brackets', () => {
  const fromRemark = parseReviewAspectAndMeta({
    remark: JSON.stringify({
      photos: ['/uploads/reviews/rev1.jpg', 'https://api.smartgali.com/uploads/reviews/rev2.jpg'],
      aspects: { quality: 5, punctuality: 4, behavior: 5 },
      badges: ['On Time', 'Clean'],
    }),
    comment: 'Great service!\n[Quality: 5★ | Punctuality: 4★ | Behavior: 5★]',
  });

  assert.deepEqual(fromRemark.photoList, [
    '/uploads/reviews/rev1.jpg',
    'https://api.smartgali.com/uploads/reviews/rev2.jpg',
  ]);
  assert.equal(fromRemark.qualityRating, 5);
  assert.equal(fromRemark.punctualityRating, 4);
  assert.equal(fromRemark.behaviorRating, 5);
  assert.deepEqual(fromRemark.highlights, ['On Time', 'Clean']);

  const fromCommentBrackets = parseReviewAspectAndMeta({
    comment:
      'Prompt electrician\n[Quality: 5★ | Highlights: Expert | Photos: https://cdn.smartgali.com/uploads/reviews/shot1.jpg, /uploads/reviews/shot2.png]',
  });
  assert.deepEqual(fromCommentBrackets.photoList, [
    'https://cdn.smartgali.com/uploads/reviews/shot1.jpg',
    '/uploads/reviews/shot2.png',
  ]);
});

test('Activity status privacy helpers enforce show_activity_status and mask presence accurately', async (t) => {
  const origFindOne = PrivacySetting.findOne;
  const origFindAll = PrivacySetting.findAll;

  PrivacySetting.findOne = async ({ where }) => {
    if (Number(where.user_id) === 101) return { show_activity_status: false };
    if (Number(where.user_id) === 102) return { show_activity_status: true };
    return null;
  };
  PrivacySetting.findAll = async () => [
    { user_id: 101, show_activity_status: false },
    { user_id: 102, show_activity_status: true },
  ];

  t.after(() => {
    PrivacySetting.findOne = origFindOne;
    PrivacySetting.findAll = origFindAll;
  });

  assert.equal(await isActivityStatusVisible(101), false);
  assert.equal(await isActivityStatusVisible(102), true);
  assert.equal(await isActivityStatusVisible(999), true);

  const map = await getActivityVisibilityMap([101, 102, 103]);
  assert.equal(map.get(101), false);
  assert.equal(map.get(102), true);
  assert.equal(map.get(103), true);

  const hiddenForPeer = maskPresenceForViewer({
    targetUserId: 101,
    viewerUserId: 200,
    isOnline: true,
    lastSeen: '2026-12-21T10:00:00Z',
    visibilityMap: map,
  });
  assert.equal(hiddenForPeer.isOnline, false);
  assert.equal(hiddenForPeer.lastSeen, null);
  assert.equal(hiddenForPeer.activityHidden, true);

  const selfView = maskPresenceForViewer({
    targetUserId: 101,
    viewerUserId: 101,
    isOnline: true,
    lastSeen: '2026-12-21T10:00:00Z',
    visibilityMap: map,
  });
  assert.equal(selfView.isOnline, true);
  assert.equal(selfView.activityHidden, false);
});

test('getUserPublicProfile & getChatMembers suppress isOnline and lastSeen when show_activity_status is false', async (t) => {
  const origUserFindOne = User.findOne;
  const origFollowCount = Follow.count;
  const origFollowFindOne = Follow.findOne;
  const origPrivacyFindOne = PrivacySetting.findOne;
  const origPrivacyFindAll = PrivacySetting.findAll;
  const origPartFindAll = ChatParticipant.findAll;

  User.findOne = async () => ({
    userId: 501,
    userName: 'hidden_user',
    userRole: 'resident',
    created_at: new Date('2026-01-01T00:00:00Z'),
    profile: {
      fullName: 'Hidden User',
      is_online: true,
      last_seen: '2026-12-21T09:00:00Z',
    },
  });
  Follow.count = async () => 5;
  Follow.findOne = async () => null;
  PrivacySetting.findOne = async () => ({
    profile_visibility: 'public',
    show_activity_status: false,
  });
  PrivacySetting.findAll = async () => [
    { user_id: 501, show_activity_status: false },
    { user_id: 502, show_activity_status: true },
  ];
  ChatParticipant.findAll = async () => [
    {
      toJSON: () => ({
        user_id: 501,
        role: 'member',
        user: {
          userId: 501,
          userName: 'hidden_user',
          profile: { fullName: 'Hidden User', is_online: true, last_seen: '2026-12-21T09:00:00Z' },
        },
      }),
    },
    {
      toJSON: () => ({
        user_id: 502,
        role: 'admin',
        user: {
          userId: 502,
          userName: 'visible_user',
          profile: { fullName: 'Visible User', is_online: true, last_seen: '2026-12-21T09:05:00Z' },
        },
      }),
    },
  ];

  t.after(() => {
    User.findOne = origUserFindOne;
    Follow.count = origFollowCount;
    Follow.findOne = origFollowFindOne;
    PrivacySetting.findOne = origPrivacyFindOne;
    PrivacySetting.findAll = origPrivacyFindAll;
    ChatParticipant.findAll = origPartFindAll;
  });

  const peerView = await getUserPublicProfile(999, 501);
  assert.equal(peerView.isOnline, false);
  assert.equal(peerView.lastSeen, null);
  assert.equal(peerView.showActivityStatus, false);

  const selfView = await getUserPublicProfile(501, 501);
  assert.equal(selfView.isOnline, true);

  const members = await getChatMembers(12);
  assert.equal(members[0].user.profile.is_online, false);
  assert.equal(members[0].user.profile.last_seen, null);
  assert.equal(members[0].user.profile.activity_hidden, true);
  assert.equal(members[1].user.profile.is_online, true);
});

test('matchesNotificationScope isolates provider notifications accurately', () => {
  assert.equal(
    matchesNotificationScope(
      {
        type: 'service_listing',
        title: 'Service Listing Published',
        data: { serviceId: 10, providerId: 14, isProvider: true, profileRole: 'provider' },
      },
      { scope: 'provider', providerId: 14 },
    ),
    true,
  );
  assert.equal(
    matchesNotificationScope(
      {
        type: 'booking_payment_received',
        title: 'Payment Received via Razorpay',
        data: { bookingId: 22, providerId: 14, isProvider: true, profileRole: 'provider' },
      },
      { scope: 'provider', providerId: 14 },
    ),
    true,
  );
  assert.equal(
    matchesNotificationScope(
      {
        type: 'business_order',
        title: 'New Order Received',
        data: { businessId: 3, profileRole: 'business' },
      },
      { scope: 'provider', providerId: 14 },
    ),
    false,
  );
});
