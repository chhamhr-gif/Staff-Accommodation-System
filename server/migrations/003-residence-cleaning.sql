ALTER TABLE users ADD COLUMN name_km TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN name_en TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS room_labels(
 room_id TEXT PRIMARY KEY REFERENCES rooms(id), kind TEXT NOT NULL CHECK(kind IN ('couple','shared')),
 actor TEXT NOT NULL REFERENCES users(id), recorded TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER IF NOT EXISTS require_pair BEFORE INSERT ON room_labels WHEN NEW.kind='couple'
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM occupancy WHERE id=NEW.room_id AND used=2 AND private_use=0) THEN RAISE(ABORT,'PAIR') END;
END;
CREATE TRIGGER IF NOT EXISTS clear_arrival AFTER INSERT ON stays WHEN NEW.departure IS NULL
BEGIN
 DELETE FROM room_labels WHERE room_id=NEW.room_id;
END;
CREATE TRIGGER IF NOT EXISTS clear_departure AFTER UPDATE OF departure ON stays WHEN OLD.departure IS NULL AND NEW.departure IS NOT NULL
BEGIN
 DELETE FROM room_labels WHERE room_id=NEW.room_id;
END;
CREATE TABLE IF NOT EXISTS cleaning(
 id TEXT PRIMARY KEY, village TEXT NOT NULL REFERENCES villages(id),
 planned TEXT NOT NULL, task TEXT NOT NULL, expected INTEGER NOT NULL CHECK(expected>0),
 actual TEXT, completed TEXT, participants INTEGER CHECK(participants>0),
 notes TEXT NOT NULL DEFAULT '', planner TEXT NOT NULL REFERENCES users(id), reporter TEXT REFERENCES users(id),
 version INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK((actual IS NULL AND completed IS NULL AND participants IS NULL AND reporter IS NULL)
    OR (actual IS NOT NULL AND completed IS NOT NULL AND participants IS NOT NULL AND reporter IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS cleaning_schedule ON cleaning(planned,village);
CREATE TABLE IF NOT EXISTS cleaning_photos(
 id TEXT PRIMARY KEY, activity TEXT NOT NULL REFERENCES cleaning(id), content BLOB NOT NULL,
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, drive_url TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS cleaning_attachment ON cleaning_photos(activity);
CREATE TABLE IF NOT EXISTS cleaning_revisions(
 activity TEXT NOT NULL REFERENCES cleaning(id),version INTEGER NOT NULL, actor TEXT NOT NULL REFERENCES users(id),
 actual TEXT,completed TEXT,participants INTEGER,notes TEXT,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(activity,version)
);
CREATE TRIGGER IF NOT EXISTS remember_cleaning AFTER UPDATE OF version ON cleaning
BEGIN
 INSERT INTO cleaning_revisions(activity,version,actor,actual,completed,participants,notes)
 VALUES(NEW.id,NEW.version,NEW.reporter,NEW.actual,NEW.completed,NEW.participants,NEW.notes);
END;
CREATE INDEX IF NOT EXISTS audit_by_ref ON audit(ref,action);
