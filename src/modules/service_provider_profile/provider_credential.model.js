import { DataTypes } from 'sequelize';
import sequelize from '../../config/db.js';
import { commonFields } from '../../utils/commonFields.js';
import ServiceProviderProfile from './service_provider_profile.model.js';
import User from '../user/user.model.js';

export const PROVIDER_CREDENTIAL_TYPES = Object.freeze({
  QUALIFICATION: 'qualification',
  LICENSE: 'license',
});

const ProviderCredential = sequelize.define('ProviderCredential', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true,
  },
  provider_id: {
    type: DataTypes.BIGINT,
    allowNull: false,
    references: {
      model: ServiceProviderProfile,
      key: 'id',
    },
  },
  user_id: {
    type: DataTypes.BIGINT,
    allowNull: false,
    references: {
      model: User,
      key: 'userId',
    },
  },
  credential_type: {
    type: DataTypes.STRING(30),
    allowNull: false,
    defaultValue: 'qualification',
  },
  title: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  subtitle: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
  issuing_authority: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
  credential_number: {
    type: DataTypes.STRING(120),
    allowNull: true,
  },
  issue_date: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  expiry_date: {
    type: DataTypes.DATEONLY,
    allowNull: true,
  },
  status: {
    type: DataTypes.STRING(40),
    allowNull: false,
    defaultValue: 'under_review',
  },
  rejection_reason: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  verified_by: {
    type: DataTypes.BIGINT,
    allowNull: true,
    references: {
      model: User,
      key: 'userId',
    },
  },
  verified_at: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  ...commonFields,
}, {
  timestamps: false,
  tableName: 'provider_credentials',
});

ProviderCredential.belongsTo(ServiceProviderProfile, { foreignKey: 'provider_id', as: 'provider' });
ServiceProviderProfile.hasMany(ProviderCredential, { foreignKey: 'provider_id', as: 'credentials' });
ProviderCredential.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
ProviderCredential.belongsTo(User, { foreignKey: 'verified_by', as: 'verifier' });

export default ProviderCredential;
