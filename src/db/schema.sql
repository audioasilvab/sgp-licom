PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('coordinador','estudiante','empresa','tutor_academico','tutor_empresarial')),
  full_name     TEXT NOT NULL,
  phone         TEXT,
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS students (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id          INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  ci               TEXT NOT NULL UNIQUE,
  career           TEXT NOT NULL DEFAULT 'Licenciatura en Computación',
  semester         INTEGER,
  credits_approved INTEGER NOT NULL DEFAULT 0,
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS companies (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  rif           TEXT UNIQUE,
  sector        TEXT,
  address       TEXT,
  contact_name  TEXT,
  contact_phone TEXT,
  website       TEXT,
  verified      INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS academic_tutors (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  department TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS business_tutors (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  position   TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS offers (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id       INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title            TEXT NOT NULL,
  description      TEXT NOT NULL,
  requirements     TEXT,
  area             TEXT,
  modality         TEXT NOT NULL DEFAULT 'presencial' CHECK (modality IN ('presencial','remoto','hibrido')),
  slots            INTEGER NOT NULL DEFAULT 1 CHECK (slots > 0),
  weekly_hours     INTEGER NOT NULL CHECK (weekly_hours > 0),
  total_hours      INTEGER NOT NULL CHECK (total_hours > 0),
  start_date       TEXT,
  end_date         TEXT,
  status           TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente','publicada','rechazada','cerrada')),
  rejection_reason TEXT,
  validated_by     INTEGER REFERENCES users(id),
  validated_at     TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS applications (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  offer_id          INTEGER NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  student_id        INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  cover_letter      TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'postulada' CHECK (status IN ('postulada','en_revision','preseleccionada','aceptada','rechazada','retirada')),
  decision_notes    TEXT,
  business_tutor_id INTEGER REFERENCES business_tutors(id),
  decided_by        INTEGER REFERENCES users(id),
  decided_at        TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (offer_id, student_id)
);

CREATE TABLE IF NOT EXISTS internships (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id      INTEGER NOT NULL UNIQUE REFERENCES applications(id) ON DELETE CASCADE,
  offer_id            INTEGER NOT NULL REFERENCES offers(id),
  student_id          INTEGER NOT NULL REFERENCES students(id),
  company_id          INTEGER NOT NULL REFERENCES companies(id),
  academic_tutor_id   INTEGER REFERENCES academic_tutors(id),
  business_tutor_id   INTEGER REFERENCES business_tutors(id),
  status              TEXT NOT NULL DEFAULT 'pendiente_aprobacion' CHECK (status IN ('pendiente_aprobacion','en_curso','finalizada','cancelada')),
  company_approved    INTEGER NOT NULL DEFAULT 0,
  coordinator_approved INTEGER NOT NULL DEFAULT 0,
  start_date          TEXT NOT NULL,
  end_date            TEXT NOT NULL,
  total_hours         INTEGER NOT NULL CHECK (total_hours > 0),
  validated_hours     REAL NOT NULL DEFAULT 0,
  acceptance_letter   TEXT,
  certificate         TEXT,
  approved_by         INTEGER REFERENCES users(id),
  approved_at         TEXT,
  finalized_at        TEXT,
  created_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS hour_logs (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  internship_id  INTEGER NOT NULL REFERENCES internships(id) ON DELETE CASCADE,
  student_id     INTEGER NOT NULL REFERENCES students(id),
  log_date       TEXT NOT NULL,
  hours          REAL NOT NULL CHECK (hours > 0 AND hours <= 12),
  description    TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente','validada','rechazada')),
  validated_by   INTEGER REFERENCES users(id),
  validated_at   TEXT,
  notes          TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS evaluations (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  internship_id  INTEGER NOT NULL REFERENCES internships(id) ON DELETE CASCADE,
  evaluator_role TEXT NOT NULL CHECK (evaluator_role IN ('tutor_academico','tutor_empresarial')),
  evaluator_id   INTEGER NOT NULL REFERENCES users(id),
  score          REAL NOT NULL CHECK (score >= 0 AND score <= 20),
  comments       TEXT NOT NULL,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (internship_id, evaluator_role)
);

CREATE TABLE IF NOT EXISTS process_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('oferta','postulacion','pasantia','empresa','usuario')),
  entity_id   INTEGER NOT NULL,
  from_status TEXT,
  to_status   TEXT,
  note        TEXT,
  actor_id    INTEGER REFERENCES users(id),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_offers_company ON offers(company_id);
CREATE INDEX IF NOT EXISTS idx_offers_status ON offers(status);
CREATE INDEX IF NOT EXISTS idx_applications_offer ON applications(offer_id);
CREATE INDEX IF NOT EXISTS idx_applications_student ON applications(student_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
CREATE INDEX IF NOT EXISTS idx_internships_student ON internships(student_id);
CREATE INDEX IF NOT EXISTS idx_internships_company ON internships(company_id);
CREATE INDEX IF NOT EXISTS idx_internships_status ON internships(status);
CREATE INDEX IF NOT EXISTS idx_hour_logs_internship ON hour_logs(internship_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_internship ON evaluations(internship_id);
CREATE INDEX IF NOT EXISTS idx_events_entity ON process_events(entity_type, entity_id);