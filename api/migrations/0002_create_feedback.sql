-- One row for every piece of feedback sent from the website's Feedback
-- tab. Name and email are optional, so feedback can be anonymous.
CREATE TABLE feedback (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  about       TEXT NOT NULL CHECK (about IN ('work', 'personal', 'website')),
  rating      INTEGER CHECK (rating BETWEEN 1 AND 5),
  name        TEXT,
  email       TEXT,
  message     TEXT NOT NULL,
  country     TEXT,
  status      TEXT NOT NULL DEFAULT 'new'
              CHECK (status IN ('new', 'read', 'spam'))
);

CREATE INDEX idx_feedback_created_at ON feedback (created_at);
