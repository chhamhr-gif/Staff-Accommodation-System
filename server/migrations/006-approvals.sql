-- Additive only. Do not run schema.sql or seed scripts on the deployed database.
-- Existing tech accounts keep their current rights until explicitly promoted.
CREATE TABLE IF NOT EXISTS maintenance_heads(
 user_id TEXT PRIMARY KEY REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS request_events(
 id TEXT PRIMARY KEY,req TEXT NOT NULL REFERENCES requests(id),
 version INTEGER NOT NULL,cycle INTEGER NOT NULL,actor TEXT NOT NULL REFERENCES users(id),
 actor_name TEXT NOT NULL,actor_role TEXT NOT NULL,action TEXT NOT NULL,
 prior TEXT NOT NULL,state TEXT NOT NULL,note TEXT NOT NULL DEFAULT '',
 tech TEXT,deadline TEXT,photo TEXT REFERENCES photos(id),created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 detail TEXT NOT NULL DEFAULT '', UNIQUE(req,version)
);
CREATE INDEX IF NOT EXISTS request_events_actor ON request_events(actor,created);
CREATE TABLE IF NOT EXISTS request_receipts(
 actor TEXT NOT NULL, key TEXT NOT NULL, req TEXT NOT NULL REFERENCES requests(id), PRIMARY KEY(actor,key)
);
CREATE TABLE IF NOT EXISTS alert_jobs(
 id TEXT PRIMARY KEY, req TEXT NOT NULL REFERENCES requests(id),version INTEGER NOT NULL,
 kind TEXT NOT NULL, actor TEXT NOT NULL, reason TEXT NOT NULL DEFAULT '',
 payload TEXT NOT NULL, status TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,attempts INTEGER NOT NULL DEFAULT 0,
 message TEXT, failure TEXT, retry_at INTEGER DEFAULT 0, destination TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS one_auto_alert ON alert_jobs(req,version) WHERE kind='auto';
CREATE INDEX IF NOT EXISTS due_alerts ON alert_jobs(status,retry_at);
CREATE TABLE IF NOT EXISTS alert_attempts(
 job TEXT NOT NULL REFERENCES alert_jobs(id),attempt INTEGER NOT NULL,status TEXT NOT NULL,
 message TEXT,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(job,attempt)
);
CREATE TRIGGER IF NOT EXISTS prevent_parallel_move BEFORE INSERT ON requests
 WHEN NEW.type IN ('checkin','transfer','checkout') AND NEW.state IN ('pending','reviewed')
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM requests WHERE user_id=NEW.user_id AND state='correction'
 AND type IN ('checkin','transfer','checkout')) THEN RAISE(ABORT,'DUPLICATE') END;
END;
