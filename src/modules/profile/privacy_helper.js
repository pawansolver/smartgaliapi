import { Op } from 'sequelize';
import PrivacySetting from './privacy_setting.model.js';

/**
 * Checks whether a single user allows displaying their online / last_seen activity status.
 * Defaults to true when no PrivacySetting record exists yet.
 */
export const isActivityStatusVisible = async (userId) => {
  const numId = Number(userId);
  if (!Number.isFinite(numId) || numId <= 0) return false;
  if (typeof PrivacySetting?.findOne !== 'function') return true;
  try {
    const row = await PrivacySetting.findOne({
      where: { user_id: numId, is_deleted: false },
      attributes: ['show_activity_status'],
    });
    if (!row) return true;
    return row.show_activity_status !== false && row.show_activity_status !== 0;
  } catch (_) {
    return true;
  }
};

/**
 * Batch-fetches activity visibility flags for multiple users in a single SQL query.
 * Missing rows default to true (activity visible).
 */
export const getActivityVisibilityMap = async (userIds = []) => {
  const ids = Array.from(
    new Set(
      (Array.isArray(userIds) ? userIds : [])
        .map((id) => Number(id))
        .filter((n) => Number.isFinite(n) && n > 0),
    ),
  );
  const map = new Map();
  for (const id of ids) map.set(id, true);
  if (ids.length === 0 || typeof PrivacySetting?.findAll !== 'function') {
    return map;
  }
  try {
    const rows = await PrivacySetting.findAll({
      where: { user_id: { [Op.in]: ids }, is_deleted: false },
      attributes: ['user_id', 'show_activity_status'],
    });
    for (const row of rows) {
      const uid = Number(row.user_id);
      const visible = row.show_activity_status !== false && row.show_activity_status !== 0;
      map.set(uid, visible);
    }
  } catch (_) {}
  return map;
};

/**
 * Masks online & last_seen fields when target user has disabled show_activity_status
 * (unless the viewer is inspecting their own profile).
 */
export const maskPresenceForViewer = ({
  targetUserId,
  viewerUserId = null,
  isOnline = false,
  lastSeen = null,
  visibilityMap = null,
}) => {
  const tid = Number(targetUserId);
  const vid = viewerUserId != null ? Number(viewerUserId) : null;
  if (vid && tid && vid === tid) {
    return {
      isOnline: Boolean(isOnline),
      lastSeen: lastSeen || null,
      activityHidden: false,
    };
  }
  const visible = visibilityMap ? visibilityMap.get(tid) !== false : true;
  if (!visible) {
    return {
      isOnline: false,
      lastSeen: null,
      activityHidden: true,
    };
  }
  return {
    isOnline: Boolean(isOnline),
    lastSeen: lastSeen || null,
    activityHidden: false,
  };
};
