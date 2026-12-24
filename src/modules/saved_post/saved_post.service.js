import SavedPost from './saved_post.model.js';
import User from '../user/user.model.js';
import UserProfile from '../userProfile/userProfile.model.js';
import Post from '../post/post.model.js';
import Community from '../community/community.model.js';

const serializeSavedPost = (row) => {
  const plain = row.toJSON ? row.toJSON() : row;
  const post = plain.post || null;
  if (!post) return plain;

  const authorRaw = post.author || null;
  const profile = authorRaw?.profile || null;
  let mediaUrls = [];
  if (Array.isArray(post.media_url)) {
    mediaUrls = post.media_url;
  } else if (typeof post.media_url === 'string' && post.media_url.trim()) {
    try {
      const parsed = JSON.parse(post.media_url);
      if (Array.isArray(parsed)) {
        mediaUrls = parsed;
      } else {
        mediaUrls = [{ url: post.media_url, type: post.type || 'image' }];
      }
    } catch {
      mediaUrls = [{ url: post.media_url, type: post.type || 'image' }];
    }
  }

  return {
    id: Number(plain.id),
    savedId: Number(plain.id),
    user_id: Number(plain.user_id),
    post_id: Number(plain.post_id),
    savedAt: plain.created_at || plain.createdAt || null,
    post: {
      id: Number(post.id),
      content: post.content || '',
      type: post.type || 'text',
      visibility: post.visibility || 'public',
      media_url: post.media_url || null,
      mediaUrls,
      location_name: post.location_name || null,
      locationName: post.location_name || null,
      likes_count: Number(post.likes_count || 0),
      likesCount: Number(post.likes_count || 0),
      comments_count: Number(post.comments_count || 0),
      commentsCount: Number(post.comments_count || 0),
      shares_count: Number(post.shares_count || 0),
      shareCount: Number(post.shares_count || 0),
      created_at: post.created_at || post.createdAt || null,
      createdAt: post.created_at || post.createdAt || null,
      isSaved: true,
      community_id: post.community_id != null ? Number(post.community_id) : null,
      communityId: post.community_id != null ? Number(post.community_id) : null,
      community: post.community
        ? {
            id: Number(post.community.communityId),
            communityId: Number(post.community.communityId),
            name: post.community.communityName || '',
            communityName: post.community.communityName || '',
            coverImage: post.community.cover_image || null,
            cover_image: post.community.cover_image || null,
          }
        : null,
      author: authorRaw
        ? {
            userId: Number(authorRaw.userId),
            userName: authorRaw.userName || '',
            fullName: profile?.fullName || authorRaw.userName || 'SmartGali User',
            avatarUrl: profile?.avatarUrl || null,
          }
        : null,
    },
  };
};

const savedPostIncludes = [
  { model: User, as: 'user', attributes: ['userId', 'userName'], required: false },
  {
    model: Post,
    as: 'post',
    where: { is_deleted: false },
    required: true,
    attributes: [
      'id',
      'user_id',
      'community_id',
      'content',
      'type',
      'visibility',
      'media_url',
      'location_name',
      'likes_count',
      'comments_count',
      'shares_count',
      'created_at',
    ],
    include: [
      {
        model: User,
        as: 'author',
        attributes: ['userId', 'userName'],
        required: false,
        include: [
          {
            model: UserProfile,
            as: 'profile',
            attributes: ['fullName', 'avatarUrl'],
            required: false,
          },
        ],
      },
      {
        model: Community,
        as: 'community',
        attributes: ['communityId', 'communityName', 'cover_image'],
        required: false,
      },
    ],
  },
];

export const createSavedPost = async (savedData) => {
  const existing = await SavedPost.findOne({
    where: { user_id: savedData.user_id, post_id: savedData.post_id },
  });
  if (existing) {
    if (existing.is_deleted) {
      return await existing.update({ is_deleted: false, updatedAt: new Date() });
    }
    return existing;
  }
  return await SavedPost.create(savedData);
};

export const getAllSavedPosts = async (userId) => {
  const where = { is_deleted: false };
  if (userId) where.user_id = userId;
  const rows = await SavedPost.findAll({
    where,
    include: savedPostIncludes,
    order: [['id', 'DESC']],
  });
  return rows.map(serializeSavedPost);
};

export const getSavedPostById = async (id, userId) => {
  const row = await SavedPost.findOne({
    where: { id, user_id: userId, is_deleted: false },
    include: savedPostIncludes,
  });
  return row ? serializeSavedPost(row) : null;
};

export const updateSavedPost = async (id, userId, updateData) => {
  const savedPost = await SavedPost.findOne({ where: { id, user_id: userId, is_deleted: false } });
  if (!savedPost) return null;
  return await savedPost.update({ ...updateData, updatedAt: new Date() });
};

export const softDeleteSavedPost = async (id, deletedRemarks, updated_by, userId) => {
  let savedPost = await SavedPost.findOne({ where: { id, user_id: userId, is_deleted: false } });
  if (!savedPost && userId) {
    savedPost = await SavedPost.findOne({ where: { post_id: id, user_id: userId, is_deleted: false } });
  }
  if (!savedPost) return null;
  return await savedPost.update({ is_deleted: true, deletedRemarks, updated_by: updated_by || userId, updatedAt: new Date() });
};

export const bulkSoftDeleteSavedPosts = async (ids, userId, deletedRemarks, updated_by) => {
  return await SavedPost.update(
    { is_deleted: true, deletedRemarks, updated_by, updatedAt: new Date() },
    { where: { id: ids, user_id: userId, is_deleted: false } }
  );
};
