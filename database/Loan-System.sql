
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `approvals` (
  `approvalId` int unsigned NOT NULL AUTO_INCREMENT,
  `applicationId` int unsigned NOT NULL,
  `managerId` int unsigned NOT NULL,
  `decision` enum('Approved','Rejected') COLLATE utf8mb4_unicode_ci NOT NULL,
  `decisionDate` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `remarks` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`approvalId`),
  UNIQUE KEY `applicationId` (`applicationId`),
  KEY `managerId` (`managerId`),
  CONSTRAINT `approvals_ibfk_1` FOREIGN KEY (`applicationId`) REFERENCES `loan_applications` (`applicationId`) ON DELETE RESTRICT,
  CONSTRAINT `approvals_ibfk_2` FOREIGN KEY (`managerId`) REFERENCES `user_accounts` (`userId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `logId` int unsigned NOT NULL AUTO_INCREMENT,
  `userId` int unsigned NOT NULL,
  `action` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `actionDate` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`logId`),
  KEY `userId` (`userId`,`actionDate`),
  CONSTRAINT `audit_logs_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `user_accounts` (`userId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `auth_sessions` (
  `sessionId` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` int unsigned NOT NULL,
  `role` enum('Client','LoanOfficer','CreditAnalyst','BranchManager','Administrator') COLLATE utf8mb4_unicode_ci NOT NULL,
  `refreshTokenHash` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `expiresAt` datetime(3) NOT NULL,
  `revokedAt` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`sessionId`),
  UNIQUE KEY `refreshTokenHash` (`refreshTokenHash`),
  KEY `expiresAt` (`expiresAt`),
  KEY `userId` (`userId`),
  CONSTRAINT `auth_sessions_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `user_accounts` (`userId`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `credit_reviews` (
  `reviewId` int unsigned NOT NULL AUTO_INCREMENT,
  `applicationId` int unsigned NOT NULL,
  `reviewerId` int unsigned NOT NULL,
  `reviewResult` enum('Recommended','NotRecommended','NeedsDocuments') COLLATE utf8mb4_unicode_ci NOT NULL,
  `reviewDate` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `remarks` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`reviewId`),
  KEY `applicationId` (`applicationId`),
  KEY `reviewerId` (`reviewerId`),
  CONSTRAINT `credit_reviews_ibfk_1` FOREIGN KEY (`applicationId`) REFERENCES `loan_applications` (`applicationId`) ON DELETE RESTRICT,
  CONSTRAINT `credit_reviews_ibfk_2` FOREIGN KEY (`reviewerId`) REFERENCES `user_accounts` (`userId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `documents` (
  `documentId` int unsigned NOT NULL AUTO_INCREMENT,
  `applicationId` int unsigned NOT NULL,
  `documentType` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `filePath` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `uploadDate` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`documentId`),
  KEY `applicationId` (`applicationId`),
  CONSTRAINT `documents_ibfk_1` FOREIGN KEY (`applicationId`) REFERENCES `loan_applications` (`applicationId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `loan_applications` (
  `applicationId` int unsigned NOT NULL AUTO_INCREMENT,
  `clientId` int unsigned NOT NULL,
  `loanAmount` decimal(12,2) NOT NULL,
  `loanPurpose` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `termMonths` int unsigned NOT NULL,
  `applicationDate` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `applicationStatus` enum('Submitted','UnderReview','Approved','Rejected') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Submitted',
  PRIMARY KEY (`applicationId`),
  KEY `clientId` (`clientId`,`applicationDate`),
  CONSTRAINT `loan_applications_ibfk_1` FOREIGN KEY (`clientId`) REFERENCES `user_accounts` (`userId`) ON DELETE RESTRICT,
  CONSTRAINT `loan_applications_chk_1` CHECK ((`loanAmount` > 0)),
  CONSTRAINT `loan_applications_chk_2` CHECK ((`termMonths` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `notificationId` int unsigned NOT NULL AUTO_INCREMENT,
  `applicationId` int unsigned NOT NULL,
  `channel` enum('SMS','Email') COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `deliveryStatus` enum('Pending','Sent','Failed') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pending',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`notificationId`),
  KEY `applicationId` (`applicationId`),
  CONSTRAINT `notifications_ibfk_1` FOREIGN KEY (`applicationId`) REFERENCES `loan_applications` (`applicationId`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_accounts` (
  `userId` int unsigned NOT NULL AUTO_INCREMENT,
  `fullName` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `passwordHash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phoneNumber` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` enum('Client','LoanOfficer','CreditAnalyst','BranchManager','Administrator') COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`userId`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

