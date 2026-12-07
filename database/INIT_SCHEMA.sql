-- AI Photo Editor: one-time schema initialization for an EMPTY database only.
-- Never run against an existing database; do not use --force.
-- Select an empty database in MySQL Workbench, or supply it to the mysql CLI.
-- Generated from the original SQL scripts; no Flyway runtime required.


-- ===== V1__users_oauth_refresh.sql =====
-- N3 CORE (FULL DB v2): clean schema only. Never edit after first Flyway application.
CREATE TABLE users (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 email VARCHAR(254) NOT NULL, password_hash VARCHAR(255) NULL,
 display_name VARCHAR(100) NULL, avatar_asset_id BIGINT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE oauth_accounts (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT NOT NULL, provider VARCHAR(20) NOT NULL,
 provider_subject VARCHAR(255) NOT NULL, provider_email VARCHAR(254) NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE KEY uq_oauth_provider_subject (provider,provider_subject),
 UNIQUE KEY uq_oauth_user_provider (user_id,provider),
 CONSTRAINT fk_oauth_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE refresh_tokens (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT NOT NULL, token_hash CHAR(64) NOT NULL,
 expires_at DATETIME(3) NOT NULL, revoked_at DATETIME(3) NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE KEY uq_refresh_token_hash (token_hash),
 KEY idx_refresh_user_expires (user_id, expires_at),
 CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ===== V2__projects_editor_states.sql =====
-- N3 CORE (FULL DB v2): projects and current editor snapshots.
CREATE TABLE projects (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT NOT NULL, name VARCHAR(150) NOT NULL,
 canvas_width INT NOT NULL DEFAULT 1920, canvas_height INT NOT NULL DEFAULT 1080,
 background VARCHAR(255) NULL, thumbnail_asset_id BIGINT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 version BIGINT NOT NULL DEFAULT 0,
 KEY idx_project_owner_updated (owner_id,updated_at),
 CONSTRAINT fk_projects_owner FOREIGN KEY (owner_id) REFERENCES users(id),
 CONSTRAINT chk_projects_size CHECK (canvas_width > 0 AND canvas_height > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE editor_states (
 project_id BIGINT NOT NULL PRIMARY KEY,
 schema_version INT NOT NULL DEFAULT 1,
 state_json JSON NOT NULL, state_version BIGINT NOT NULL DEFAULT 1,
 lock_version BIGINT NOT NULL DEFAULT 0,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 CONSTRAINT fk_editor_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
 CONSTRAINT chk_editor_schema CHECK (schema_version >= 1),
 CONSTRAINT chk_editor_version CHECK (state_version >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ===== V3__assets_cloudinary.sql =====
-- N4 schema. NEVER modify existing Flyway V1/V2.
CREATE TABLE assets (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 project_id BIGINT NOT NULL,
 cloudinary_public_id VARCHAR(512) NOT NULL,
 secure_url VARCHAR(2048) NOT NULL,
 asset_type VARCHAR(20) NOT NULL,
 original_file_name VARCHAR(255) NULL,
 mime_type VARCHAR(100) NOT NULL,
 file_size BIGINT NOT NULL,
 format VARCHAR(20) NULL,
 width INT NULL, height INT NULL,
 derived_from_asset_id BIGINT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 UNIQUE KEY uq_assets_public_id (cloudinary_public_id),
 KEY idx_assets_project_type (project_id,asset_type,created_at),
 CONSTRAINT fk_asset_project FOREIGN KEY (project_id) REFERENCES projects(id),
 CONSTRAINT fk_asset_derived FOREIGN KEY (derived_from_asset_id) REFERENCES assets(id) ON DELETE SET NULL,
 CONSTRAINT chk_asset_size CHECK (file_size >= 0),
 CONSTRAINT chk_asset_type CHECK (asset_type IN ('ORIGINAL','IMAGE','MASK','STICKER','AI_OUTPUT','THUMBNAIL','EXPORT'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ===== V4__ai_jobs.sql =====
-- N4 shared job schema. N5 may use provider GEMINI without duplicating /ai/jobs routes.
CREATE TABLE ai_jobs (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 project_id BIGINT NOT NULL,
 created_by_user_id BIGINT NULL,
 type VARCHAR(64) NOT NULL,
 provider VARCHAR(16) NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'QUEUED',
 progress SMALLINT NULL, stage VARCHAR(64) NULL,
 input_asset_id BIGINT NULL, result_asset_id BIGINT NULL,
 result_url VARCHAR(2048) NULL,
 params_json JSON NULL,
 error_code VARCHAR(100) NULL, error_message TEXT NULL,
 attempt_count INT NOT NULL DEFAULT 0,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 started_at DATETIME(3) NULL, finished_at DATETIME(3) NULL,
 KEY idx_job_project_created (project_id,created_at),
 KEY idx_job_status_created (status,created_at),
 CONSTRAINT fk_job_project FOREIGN KEY (project_id) REFERENCES projects(id),
 CONSTRAINT fk_job_user FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
 CONSTRAINT fk_job_input FOREIGN KEY (input_asset_id) REFERENCES assets(id) ON DELETE SET NULL,
 CONSTRAINT fk_job_result FOREIGN KEY (result_asset_id) REFERENCES assets(id) ON DELETE SET NULL,
 CONSTRAINT chk_job_status CHECK (status IN ('QUEUED','RUNNING','COMPLETED','FAILED','CANCELLED')),
 CONSTRAINT chk_job_provider CHECK (provider IN ('LOCAL','GEMINI')),
 CONSTRAINT chk_job_progress CHECK (progress IS NULL OR (progress >= 0 AND progress <= 100)),
 CONSTRAINT chk_job_attempt CHECK (attempt_count >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ===== V5__ai_jobs_progress_integer.sql =====
ALTER TABLE ai_jobs
MODIFY COLUMN progress INT NULL;


-- ===== V6__n3_project_history_versions.sql =====
-- N3: Non-destructive project snapshots and edit audit trail.
-- Additive migration only. Do not change the previously applied V1..V5 migrations.
CREATE TABLE project_versions (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT NOT NULL,
    created_by_user_id BIGINT NULL,
    label VARCHAR(150) NULL,
    state_json JSON NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_version_project_created (project_id, created_at, id),
    CONSTRAINT fk_n3_version_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    CONSTRAINT fk_n3_version_user FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE edit_histories (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    project_id BIGINT NOT NULL,
    user_id BIGINT NULL,
    action_type VARCHAR(64) NOT NULL,
    payload_json JSON NULL,
    before_state_ref VARCHAR(255) NULL,
    after_state_ref VARCHAR(255) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_history_project_created (project_id, created_at, id),
    CONSTRAINT fk_n3_history_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    CONSTRAINT fk_n3_history_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ===== V7__n3_undo_redo_cursors.sql =====
-- N3 persistent undo/redo cursor: stacks reference immutable project_versions IDs.
-- No changes to V1..V6, or N4 asset/job tables.
CREATE TABLE project_undo_redo (
    project_id BIGINT NOT NULL PRIMARY KEY,
    undo_stack JSON NOT NULL,
    redo_stack JSON NOT NULL,
    lock_version BIGINT NOT NULL DEFAULT 0,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_n3_undo_project FOREIGN KEY (project_id)
        REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ===== V8__n3_asset_cleanup_outbox.sql =====
-- N3: durable cleanup work for deleted project Cloudinary assets.
-- No foreign key to projects: jobs must survive project deletion until cloud cleanup succeeds.
CREATE TABLE n3_asset_cleanup_outbox (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 cloudinary_public_id VARCHAR(512) NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 KEY idx_n3_cleanup_created (created_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ===== V9__n3_password_reset_tokens.sql =====
-- N3 Auth extension. Append-only migration: do not edit V1..V8 already applied.
CREATE TABLE password_reset_tokens (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME(3) NOT NULL,
    used_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE KEY uq_password_reset_token_hash (token_hash),
    KEY idx_password_reset_user_created (user_id, created_at),
    KEY idx_password_reset_expires_at (expires_at),
    CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ===== V10__n3_password_reset_otps.sql =====
-- N3 OTP 6-digit recovery. Append-only: never edit Flyway V1..V9.
CREATE TABLE password_reset_otps (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    code_hash CHAR(64) NOT NULL,
    nonce CHAR(32) NOT NULL,
    attempt_count INT NOT NULL DEFAULT 0,
    expires_at DATETIME(3) NOT NULL,
    used_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    KEY idx_password_reset_otp_user_created (user_id, created_at),
    KEY idx_password_reset_otp_expiry (expires_at),
    CONSTRAINT fk_password_reset_otp_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ===== V11__n5_job_idempotency.sql =====
-- One durable request key per user/project. NULL allows legacy Local AI jobs.
ALTER TABLE ai_jobs ADD COLUMN idempotency_key VARCHAR(120) NULL;
CREATE UNIQUE INDEX uq_ai_jobs_idempotent_request
    ON ai_jobs (created_by_user_id, project_id, idempotency_key);


-- ===== V11__n3_admin_management.sql =====
-- Lumina N3 admin module: additive migration. NEVER edit previous V1-V10 scripts.
ALTER TABLE users
  ADD COLUMN account_role VARCHAR(16) NOT NULL DEFAULT 'USER',
  ADD COLUMN account_status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN subscription_plan VARCHAR(16) NOT NULL DEFAULT 'FREE',
  ADD COLUMN premium_until DATETIME(3) NULL,
  ADD COLUMN last_login_at DATETIME(3) NULL;

CREATE INDEX idx_users_admin_created ON users (created_at, id);
CREATE INDEX idx_users_admin_role_status ON users (account_role, account_status);

CREATE TABLE admin_audit_logs (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_user_id BIGINT NOT NULL,
  target_user_id BIGINT NOT NULL,
  action VARCHAR(40) NOT NULL,
  detail VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_admin_audit_created (created_at, id),
  KEY idx_admin_audit_target (target_user_id, created_at),
  CONSTRAINT fk_admin_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id),
  CONSTRAINT fk_admin_audit_target FOREIGN KEY (target_user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Counts authenticated API requests, NOT unique website visits or image-processing calls.
-- Intentionally does not record IP addresses, request paths, tokens, or prompts.
CREATE TABLE api_traffic_daily (
  day DATE NOT NULL,
  user_id BIGINT NOT NULL,
  request_count BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, user_id),
  KEY idx_api_traffic_user_day (user_id, day),
  CONSTRAINT fk_api_traffic_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
