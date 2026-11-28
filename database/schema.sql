-- Import into a new, empty MySQL 8.4 database. No accounts or secrets are included.
CREATE TABLE user_accounts (
  userId INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  fullName VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  passwordHash VARCHAR(255) NOT NULL,
  phoneNumber VARCHAR(20) NOT NULL,
  role ENUM('Client','LoanOfficer','CreditAnalyst','BranchManager','Administrator') NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE loan_applications (
  applicationId INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  clientId INT UNSIGNED NOT NULL,
  loanAmount DECIMAL(12,2) NOT NULL CHECK (loanAmount > 0),
  loanPurpose VARCHAR(255) NOT NULL,
  termMonths INT UNSIGNED NOT NULL CHECK (termMonths > 0),
  applicationDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  applicationStatus ENUM('Submitted','UnderReview','Approved','Rejected') NOT NULL DEFAULT 'Submitted',
  INDEX (clientId, applicationDate),
  FOREIGN KEY (clientId) REFERENCES user_accounts(userId) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE documents (
  documentId INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  applicationId INT UNSIGNED NOT NULL,
  documentType VARCHAR(50) NOT NULL,
  filePath VARCHAR(255) NOT NULL,
  uploadDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (applicationId) REFERENCES loan_applications(applicationId) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE credit_reviews (
  reviewId INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  applicationId INT UNSIGNED NOT NULL,
  reviewerId INT UNSIGNED NOT NULL,
  reviewResult ENUM('Recommended','NotRecommended','NeedsDocuments') NOT NULL,
  reviewDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  remarks VARCHAR(500) NULL,
  FOREIGN KEY (applicationId) REFERENCES loan_applications(applicationId) ON DELETE RESTRICT,
  FOREIGN KEY (reviewerId) REFERENCES user_accounts(userId) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE approvals (
  approvalId INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  applicationId INT UNSIGNED NOT NULL UNIQUE,
  managerId INT UNSIGNED NOT NULL,
  decision ENUM('Approved','Rejected') NOT NULL,
  decisionDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  remarks VARCHAR(500) NULL,
  FOREIGN KEY (applicationId) REFERENCES loan_applications(applicationId) ON DELETE RESTRICT,
  FOREIGN KEY (managerId) REFERENCES user_accounts(userId) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
  notificationId INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  applicationId INT UNSIGNED NOT NULL,
  channel ENUM('SMS','Email') NOT NULL,
  message VARCHAR(500) NOT NULL,
  deliveryStatus ENUM('Pending','Sent','Failed') NOT NULL DEFAULT 'Pending',
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (applicationId) REFERENCES loan_applications(applicationId) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_logs (
  logId INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  userId INT UNSIGNED NOT NULL,
  action VARCHAR(255) NOT NULL,
  actionDate DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX (userId, actionDate),
  FOREIGN KEY (userId) REFERENCES user_accounts(userId) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auth_sessions (
  sessionId VARCHAR(36) PRIMARY KEY,
  userId INT UNSIGNED NOT NULL,
  role ENUM('Client','LoanOfficer','CreditAnalyst','BranchManager','Administrator') NOT NULL,
  refreshTokenHash CHAR(64) NOT NULL UNIQUE,
  expiresAt DATETIME(3) NOT NULL,
  revokedAt DATETIME(3) NULL,
  INDEX (expiresAt),
  FOREIGN KEY (userId) REFERENCES user_accounts(userId) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
