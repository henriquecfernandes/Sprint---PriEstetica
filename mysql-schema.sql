CREATE TABLE IF NOT EXISTS SERVICE (
  service_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  service_key VARCHAR(80) NOT NULL,
  name VARCHAR(200) NOT NULL,
  slug VARCHAR(200) NOT NULL,
  duration_min SMALLINT UNSIGNED NULL,
  is_bookable TINYINT(1) NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (service_id),
  UNIQUE KEY uq_service_key (service_key),
  UNIQUE KEY uq_service_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS PATIENT (
  patient_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(254) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (patient_id),
  KEY idx_patient_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS USER_ACCOUNT (
  account_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  patient_id INT UNSIGNED NOT NULL,
  login_email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  account_status ENUM('ativo', 'bloqueado', 'encerrado') NOT NULL DEFAULT 'ativo',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (account_id),
  UNIQUE KEY uq_account_patient (patient_id),
  UNIQUE KEY uq_account_email (login_email),
  CONSTRAINT fk_account_patient FOREIGN KEY (patient_id) REFERENCES PATIENT(patient_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS USER_SESSION (
  session_id CHAR(64) NOT NULL,
  account_id INT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (session_id),
  KEY idx_session_expiry (expires_at),
  CONSTRAINT fk_session_account FOREIGN KEY (account_id) REFERENCES USER_ACCOUNT(account_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS SCHEDULE_RULE (
  schedule_rule_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  weekday TINYINT UNSIGNED NOT NULL,
  slot_time TIME NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (schedule_rule_id),
  UNIQUE KEY uq_schedule_slot (weekday, slot_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS BOOKING_REQUEST (
  request_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  patient_id INT UNSIGNED NOT NULL,
  service_id INT UNSIGNED NOT NULL,
  starts_at DATETIME NOT NULL,
  status ENUM('solicitado', 'confirmado', 'cancelado', 'concluido') NOT NULL DEFAULT 'solicitado',
  source ENUM('site', 'whatsapp', 'telefone', 'admin') NOT NULL DEFAULT 'site',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  active_slot DATETIME GENERATED ALWAYS AS (
    CASE WHEN status IN ('solicitado', 'confirmado') THEN starts_at ELSE NULL END
  ) STORED,
  PRIMARY KEY (request_id),
  UNIQUE KEY uq_booking_active_slot (active_slot),
  KEY idx_booking_patient_date (patient_id, starts_at),
  KEY idx_booking_service_date (service_id, starts_at),
  CONSTRAINT fk_booking_patient FOREIGN KEY (patient_id) REFERENCES PATIENT(patient_id) ON DELETE RESTRICT,
  CONSTRAINT fk_booking_service FOREIGN KEY (service_id) REFERENCES SERVICE(service_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO SERVICE (service_id, service_key, name, slug, duration_min) VALUES
  (1, 'peeling', 'Peeling químico superficial e médio', 'peeling-quimico-superficial-medio', 60),
  (2, 'inducao', 'Indução percutânea de ativo', 'inducao-percutanea-de-ativo', 60),
  (3, 'toxina', 'Toxina botulínica', 'toxina-botulinica', 30),
  (4, 'terapia-capilar', 'Terapia capilar e barba', 'terapia-capilar-e-barba', 20),
  (5, 'intradermoterapia', 'Intradermoterapia (rejuvenescimento facial, gerenciamento de pele)', 'intradermoterapia-facial-gerenciamento-pele', 40),
  (6, 'terapia-combinada', 'Terapia combinada', 'terapia-combinada', NULL),
  (7, 'avaliacao', 'Consulta de Avaliação Estética', 'consulta-avaliacao-estetica', NULL)
ON DUPLICATE KEY UPDATE duration_min = VALUES(duration_min);

DELETE FROM SCHEDULE_RULE;

INSERT IGNORE INTO SCHEDULE_RULE (weekday, slot_time) VALUES
  (1, '18:00:00'), (1, '18:30:00'), (1, '19:00:00'), (1, '19:30:00'), (1, '20:00:00'), (1, '20:30:00'), (1, '21:00:00'), (1, '21:30:00'),
  (2, '18:00:00'), (2, '18:30:00'), (2, '19:00:00'), (2, '19:30:00'), (2, '20:00:00'), (2, '20:30:00'), (2, '21:00:00'), (2, '21:30:00'),
  (3, '18:00:00'), (3, '18:30:00'), (3, '19:00:00'), (3, '19:30:00'), (3, '20:00:00'), (3, '20:30:00'), (3, '21:00:00'), (3, '21:30:00'),
  (4, '18:00:00'), (4, '18:30:00'), (4, '19:00:00'), (4, '19:30:00'), (4, '20:00:00'), (4, '20:30:00'), (4, '21:00:00'), (4, '21:30:00'),
  (5, '18:00:00'), (5, '18:30:00'), (5, '19:00:00'), (5, '19:30:00'), (5, '20:00:00'), (5, '20:30:00'), (5, '21:00:00'), (5, '21:30:00'),
  (6, '16:00:00'), (6, '16:30:00'), (6, '17:00:00'), (6, '17:30:00'), (6, '18:00:00'), (6, '18:30:00'), (6, '19:00:00'), (6, '19:30:00');
