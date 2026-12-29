-- LoveConnect schema (MariaDB / MySQL, XAMPP)
-- Run by: npm run db:reset  (seed.js drops and recreates the database first)

CREATE DATABASE IF NOT EXISTS loveconnect
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE loveconnect;

-- Users ---------------------------------------------------------------
CREATE TABLE Users (
  user_id           INT AUTO_INCREMENT PRIMARY KEY,
  email             VARCHAR(255) NOT NULL UNIQUE,
  username          VARCHAR(50)  NOT NULL UNIQUE,
  password_hash     VARCHAR(255) NOT NULL,
  full_name         VARCHAR(100),
  age               TINYINT UNSIGNED,
  gender            VARCHAR(20),
  location          VARCHAR(100),
  bio               TEXT,
  interests         VARCHAR(500),            -- comma-separated values from data/options.json
  profile_image_url VARCHAR(255),
  account_type      VARCHAR(10)  NOT NULL DEFAULT 'user',
  is_blocked        TINYINT(1)   NOT NULL DEFAULT 0,
  created_at        DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_login        DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Likes ---------------------------------------------------------------
CREATE TABLE Likes (
  like_id     INT AUTO_INCREMENT PRIMARY KEY,
  sender_id   INT NOT NULL,
  receiver_id INT NOT NULL,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_likes_pair (sender_id, receiver_id),
  CONSTRAINT fk_likes_sender   FOREIGN KEY (sender_id)   REFERENCES Users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_likes_receiver FOREIGN KEY (receiver_id) REFERENCES Users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Matches -------------------------------------------------------------
-- Convention: user1_id is ALWAYS the smaller user id, user2_id the larger.
-- This makes UNIQUE(user1_id, user2_id) prevent duplicate matches for the same pair.
CREATE TABLE Matches (
  match_id   INT AUTO_INCREMENT PRIMARY KEY,
  user1_id   INT NOT NULL,
  user2_id   INT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_matches_pair (user1_id, user2_id),
  CONSTRAINT fk_matches_user1 FOREIGN KEY (user1_id) REFERENCES Users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_matches_user2 FOREIGN KEY (user2_id) REFERENCES Users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Messages ------------------------------------------------------------
CREATE TABLE Messages (
  message_id   INT AUTO_INCREMENT PRIMARY KEY,
  match_id     INT NOT NULL,
  sender_id    INT NOT NULL,
  receiver_id  INT NOT NULL,
  message_text TEXT NULL,
  message_type VARCHAR(10)  NOT NULL DEFAULT 'text',
  image_url    VARCHAR(255) NULL,
  is_read      TINYINT(1)   NOT NULL DEFAULT 0,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_messages_match_created (match_id, created_at),
  CONSTRAINT fk_messages_match    FOREIGN KEY (match_id)    REFERENCES Matches(match_id) ON DELETE CASCADE,
  CONSTRAINT fk_messages_sender   FOREIGN KEY (sender_id)   REFERENCES Users(user_id)    ON DELETE CASCADE,
  CONSTRAINT fk_messages_receiver FOREIGN KEY (receiver_id) REFERENCES Users(user_id)    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Reports -------------------------------------------------------------
CREATE TABLE Reports (
  report_id   INT AUTO_INCREMENT PRIMARY KEY,
  reporter_id INT NOT NULL,
  reported_id INT NOT NULL,
  reason      VARCHAR(255) NOT NULL,
  status      VARCHAR(20)  NOT NULL DEFAULT 'open',
  admin_notes TEXT NULL,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME NULL,
  CONSTRAINT fk_reports_reporter FOREIGN KEY (reporter_id) REFERENCES Users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_reports_reported FOREIGN KEY (reported_id) REFERENCES Users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Activity_Logs -------------------------------------------------------
-- user_id becomes NULL when the user is deleted, so the log history is kept.
CREATE TABLE Activity_Logs (
  log_id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT NULL,
  action_type    VARCHAR(50) NOT NULL,
  action_details TEXT NULL,
  ip_address     VARCHAR(45) NULL,
  created_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_logs_user FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
