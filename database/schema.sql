-- TrafficOS Database Schema
-- Generated: 2026-06-19T04:47:04.904Z

SET FOREIGN_KEY_CHECKS=0;

CREATE TABLE IF NOT EXISTS `jurisdictions` (
  `jurisdiction_id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `city` varchar(50) DEFAULT NULL,
  `state` varchar(50) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`jurisdiction_id`),
  UNIQUE KEY `uq_jurisdiction_name` (`name`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `user_id` int NOT NULL AUTO_INCREMENT,
  `email` varchar(100) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('admin','officer','user') NOT NULL,
  `name` varchar(100) NOT NULL,
  `phone` varchar(15) DEFAULT NULL,
  `license_number` varchar(50) DEFAULT NULL,
  `badge_number` varchar(50) DEFAULT NULL,
  `jurisdiction_id` int DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `beat_area` varchar(100) DEFAULT NULL,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `email` (`email`),
  KEY `jurisdiction_id` (`jurisdiction_id`),
  CONSTRAINT `users_ibfk_1` FOREIGN KEY (`jurisdiction_id`) REFERENCES `jurisdictions` (`jurisdiction_id`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `violations` (
  `violation_id` int NOT NULL AUTO_INCREMENT,
  `violation_code` varchar(20) NOT NULL,
  `violation_name` varchar(100) NOT NULL,
  `base_fine` decimal(10,2) NOT NULL,
  `severity` enum('minor','major','critical') DEFAULT 'minor',
  `jurisdiction_id` int DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  PRIMARY KEY (`violation_id`),
  UNIQUE KEY `violation_code` (`violation_code`),
  KEY `jurisdiction_id` (`jurisdiction_id`),
  CONSTRAINT `violations_ibfk_1` FOREIGN KEY (`jurisdiction_id`) REFERENCES `jurisdictions` (`jurisdiction_id`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `vehicles` (
  `vehicle_id` int NOT NULL AUTO_INCREMENT,
  `vehicle_number` varchar(20) NOT NULL,
  `vehicle_type` enum('2-wheeler','4-wheeler','commercial') NOT NULL,
  `status` enum('unregistered','pending_claim','claimed','stolen') NOT NULL DEFAULT 'unregistered',
  `owner_user_id` int DEFAULT NULL,
  `chassis_number` varchar(50) DEFAULT NULL,
  `jurisdiction_id` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`vehicle_id`),
  UNIQUE KEY `vehicle_number` (`vehicle_number`),
  KEY `jurisdiction_id` (`jurisdiction_id`),
  KEY `vehicles_fk_owner` (`owner_user_id`),
  CONSTRAINT `vehicles_fk_owner` FOREIGN KEY (`owner_user_id`) REFERENCES `users` (`user_id`),
  CONSTRAINT `vehicles_ibfk_1` FOREIGN KEY (`jurisdiction_id`) REFERENCES `jurisdictions` (`jurisdiction_id`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `officer_shifts` (
  `shift_id` int NOT NULL AUTO_INCREMENT,
  `officer_id` int NOT NULL,
  `shift_start` datetime NOT NULL,
  `shift_end` datetime DEFAULT NULL,
  `beat_area` varchar(100) DEFAULT NULL,
  `jurisdiction_id` int DEFAULT NULL,
  `status` enum('active','completed') DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`shift_id`),
  KEY `officer_id` (`officer_id`),
  KEY `jurisdiction_id` (`jurisdiction_id`),
  CONSTRAINT `officer_shifts_ibfk_1` FOREIGN KEY (`officer_id`) REFERENCES `users` (`user_id`),
  CONSTRAINT `officer_shifts_ibfk_2` FOREIGN KEY (`jurisdiction_id`) REFERENCES `jurisdictions` (`jurisdiction_id`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `challans` (
  `challan_id` int NOT NULL AUTO_INCREMENT,
  `vehicle_id` int NOT NULL,
  `violation_id` int NOT NULL,
  `officer_id` int NOT NULL,
  `shift_id` int DEFAULT NULL,
  `location` varchar(200) DEFAULT NULL,
  `challan_date` datetime DEFAULT CURRENT_TIMESTAMP,
  `due_date` datetime DEFAULT NULL,
  `base_fine` decimal(10,2) NOT NULL,
  `status` enum('unpaid','paid','disputed','cancelled') DEFAULT 'unpaid',
  `court_referred` tinyint(1) DEFAULT '0',
  `notes` text,
  `repeat_offense_count` int NOT NULL DEFAULT '0',
  `fine_multiplier` decimal(3,2) NOT NULL DEFAULT '1.00',
  `base_violation_fine` decimal(10,2) DEFAULT NULL,
  `fine_amount` decimal(10,2) DEFAULT NULL,
  `challan_pdf_url` varchar(255) DEFAULT NULL,
  `cancelled_reason` text,
  `cancelled_by` int DEFAULT NULL,
  `cancelled_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `anomaly_flags` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`challan_id`),
  KEY `vehicle_id` (`vehicle_id`),
  KEY `violation_id` (`violation_id`),
  KEY `officer_id` (`officer_id`),
  KEY `shift_id` (`shift_id`),
  KEY `cancelled_by` (`cancelled_by`),
  CONSTRAINT `challans_ibfk_1` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles` (`vehicle_id`),
  CONSTRAINT `challans_ibfk_2` FOREIGN KEY (`violation_id`) REFERENCES `violations` (`violation_id`),
  CONSTRAINT `challans_ibfk_3` FOREIGN KEY (`officer_id`) REFERENCES `users` (`user_id`),
  CONSTRAINT `challans_ibfk_4` FOREIGN KEY (`shift_id`) REFERENCES `officer_shifts` (`shift_id`),
  CONSTRAINT `challans_ibfk_5` FOREIGN KEY (`cancelled_by`) REFERENCES `users` (`user_id`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `payments` (
  `payment_id` int NOT NULL AUTO_INCREMENT,
  `challan_id` int NOT NULL,
  `amount_paid` decimal(10,2) NOT NULL,
  `payment_mode` enum('online','cash','card') NOT NULL,
  `transaction_ref` varchar(100) DEFAULT NULL,
  `receipt_pdf_url` varchar(255) DEFAULT NULL,
  `payment_date` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`payment_id`),
  UNIQUE KEY `transaction_ref` (`transaction_ref`),
  KEY `challan_id` (`challan_id`),
  CONSTRAINT `payments_ibfk_1` FOREIGN KEY (`challan_id`) REFERENCES `challans` (`challan_id`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `disputes` (
  `dispute_id` int NOT NULL AUTO_INCREMENT,
  `challan_id` int NOT NULL,
  `user_id` int NOT NULL,
  `reason` text NOT NULL,
  `status` enum('pending','accepted','rejected') DEFAULT 'pending',
  `admin_remark` text,
  `resolved_by` int DEFAULT NULL,
  `resolved_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`dispute_id`),
  UNIQUE KEY `challan_id` (`challan_id`),
  KEY `user_id` (`user_id`),
  KEY `disputes_fk_resolved_by` (`resolved_by`),
  CONSTRAINT `disputes_fk_resolved_by` FOREIGN KEY (`resolved_by`) REFERENCES `users` (`user_id`),
  CONSTRAINT `disputes_ibfk_1` FOREIGN KEY (`challan_id`) REFERENCES `challans` (`challan_id`),
  CONSTRAINT `disputes_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `user_vehicles` (
  `link_id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `vehicle_id` int NOT NULL,
  `linked_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`link_id`),
  UNIQUE KEY `user_id` (`user_id`,`vehicle_id`),
  KEY `vehicle_id` (`vehicle_id`),
  CONSTRAINT `user_vehicles_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`),
  CONSTRAINT `user_vehicles_ibfk_2` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles` (`vehicle_id`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `vehicle_claims` (
  `id` int NOT NULL AUTO_INCREMENT,
  `vehicle_id` int NOT NULL,
  `user_id` int NOT NULL,
  `claim_type` enum('match','new') NOT NULL,
  `chassis_last4` varchar(4) DEFAULT NULL,
  `rc_document_path` varchar(255) DEFAULT NULL,
  `status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `admin_remark` text,
  `reviewed_by` int DEFAULT NULL,
  `reviewed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ocr_extracted_chassis` varchar(20) DEFAULT NULL,
  `ocr_confidence` decimal(5,2) DEFAULT NULL,
  `ocr_raw_text` text,
  `ocr_status` enum('success','partial','failed') DEFAULT 'failed',
  `auto_approved` tinyint(1) DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `idx_vehicle_id` (`vehicle_id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_reviewed_by` (`reviewed_by`),
  CONSTRAINT `vehicle_claims_fk_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`user_id`),
  CONSTRAINT `vehicle_claims_fk_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`),
  CONSTRAINT `vehicle_claims_fk_vehicle` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles` (`vehicle_id`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
  `notif_id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `type` enum('payment','dispute','challan','system') DEFAULT 'system',
  `message` varchar(255) NOT NULL,
  `is_read` tinyint(1) DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`notif_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `notifications_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `log_id` int NOT NULL AUTO_INCREMENT,
  `user_id` int DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `table_name` varchar(50) DEFAULT NULL,
  `record_id` int DEFAULT NULL,
  `old_value` json DEFAULT NULL,
  `new_value` json DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`log_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `audit_logs_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `anomaly_logs` (
  `anomaly_id` int NOT NULL AUTO_INCREMENT,
  `challan_id` int DEFAULT NULL,
  `officer_id` int NOT NULL,
  `anomaly_type` enum('outside_shift','wrong_jurisdiction','high_frequency','high_dispute_rate') NOT NULL,
  `description` text,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `resolved` tinyint(1) DEFAULT '0',
  `resolved_by` int DEFAULT NULL,
  `resolved_at` datetime DEFAULT NULL,
  PRIMARY KEY (`anomaly_id`),
  KEY `challan_id` (`challan_id`),
  KEY `officer_id` (`officer_id`),
  KEY `resolved_by` (`resolved_by`),
  CONSTRAINT `anomaly_logs_ibfk_1` FOREIGN KEY (`challan_id`) REFERENCES `challans` (`challan_id`),
  CONSTRAINT `anomaly_logs_ibfk_2` FOREIGN KEY (`officer_id`) REFERENCES `users` (`user_id`),
  CONSTRAINT `anomaly_logs_ibfk_3` FOREIGN KEY (`resolved_by`) REFERENCES `users` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `challan_evidence` (
  `evidence_id` int NOT NULL AUTO_INCREMENT,
  `challan_id` int NOT NULL,
  `file_url` varchar(255) NOT NULL,
  `file_type` enum('image','video') DEFAULT 'image',
  `uploaded_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`evidence_id`),
  KEY `challan_id` (`challan_id`),
  CONSTRAINT `challan_evidence_ibfk_1` FOREIGN KEY (`challan_id`) REFERENCES `challans` (`challan_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `challan_violations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `challan_id` int NOT NULL,
  `violation_id` int NOT NULL,
  `fine_amount` decimal(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `challan_id` (`challan_id`,`violation_id`),
  KEY `violation_id` (`violation_id`),
  CONSTRAINT `challan_violations_ibfk_1` FOREIGN KEY (`challan_id`) REFERENCES `challans` (`challan_id`),
  CONSTRAINT `challan_violations_ibfk_2` FOREIGN KEY (`violation_id`) REFERENCES `violations` (`violation_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `jurisdiction_violation_fines` (
  `id` int NOT NULL AUTO_INCREMENT,
  `jurisdiction_id` int NOT NULL,
  `violation_id` int NOT NULL,
  `base_fine` decimal(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_jvf` (`jurisdiction_id`,`violation_id`),
  KEY `fk_jvf_violation` (`violation_id`),
  CONSTRAINT `fk_jvf_jurisdiction` FOREIGN KEY (`jurisdiction_id`) REFERENCES `jurisdictions` (`jurisdiction_id`),
  CONSTRAINT `fk_jvf_violation` FOREIGN KEY (`violation_id`) REFERENCES `violations` (`violation_id`)
) ENGINE=InnoDB  DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

SET FOREIGN_KEY_CHECKS=1;
