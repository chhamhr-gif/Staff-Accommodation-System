PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
 name TEXT NOT NULL, emp TEXT NOT NULL UNIQUE COLLATE NOCASE, unit TEXT, dept TEXT,
 role TEXT NOT NULL CHECK(role IN ('admin','officer','staff','tech')),
 pass TEXT NOT NULL, salt TEXT NOT NULL, reset_by INTEGER NOT NULL DEFAULT 0,
 active INTEGER NOT NULL DEFAULT 1, created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sessions(
 token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS attempts(key TEXT PRIMARY KEY,n INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT);
CREATE TABLE IF NOT EXISTS rooms(
 id TEXT PRIMARY KEY, village TEXT NOT NULL COLLATE NOCASE, building TEXT NOT NULL COLLATE NOCASE,
 number TEXT NOT NULL COLLATE NOCASE, category TEXT NOT NULL, capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 200),
 available INTEGER NOT NULL DEFAULT 1, UNIQUE(village,building,number)
);
CREATE TABLE IF NOT EXISTS stays(
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), room_id TEXT NOT NULL REFERENCES rooms(id),
 family INTEGER NOT NULL DEFAULT 0 CHECK(family BETWEEN 0 AND 30),
 arrival TEXT NOT NULL, departure TEXT, reason TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS current_stay ON stays(user_id) WHERE departure IS NULL;
CREATE INDEX IF NOT EXISTS room_stays ON stays(room_id,departure);
CREATE TABLE IF NOT EXISTS requests(
 id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK(type IN('checkin','transfer','checkout','repair','replace')),
 user_id TEXT NOT NULL REFERENCES users(id), stay_id TEXT REFERENCES stays(id),
 room_id TEXT REFERENCES rooms(id), target TEXT REFERENCES rooms(id), family INTEGER NOT NULL DEFAULT 0,
 item TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'pending',
 tech TEXT REFERENCES users(id), notes TEXT NOT NULL DEFAULT '', created TEXT DEFAULT CURRENT_TIMESTAMP,
 updated TEXT DEFAULT CURRENT_TIMESTAMP,version INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS one_move ON requests(user_id) WHERE state IN ('pending','reviewed') AND type IN ('checkin','transfer','checkout');
CREATE INDEX IF NOT EXISTS req_user ON requests(user_id);
CREATE TABLE IF NOT EXISTS photos(
 id TEXT PRIMARY KEY, req TEXT NOT NULL REFERENCES requests(id),stage TEXT NOT NULL,
 content BLOB NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS req_photo ON photos(req);
CREATE TABLE IF NOT EXISTS roomkeys(
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), room_id TEXT NOT NULL REFERENCES rooms(id),
 tag TEXT COLLATE NOCASE NOT NULL, issued TEXT DEFAULT CURRENT_TIMESTAMP, finished TEXT, state TEXT NOT NULL DEFAULT 'issued'
);
CREATE UNIQUE INDEX IF NOT EXISTS current_key ON roomkeys(room_id,tag) WHERE state='issued';
CREATE TABLE IF NOT EXISTS inventory(
 id TEXT PRIMARY KEY, room_id TEXT NOT NULL REFERENCES rooms(id), item TEXT NOT NULL COLLATE NOCASE,
 qty INTEGER NOT NULL CHECK(qty>0), cond TEXT NOT NULL, updated TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(room_id,item)
);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, actor TEXT, action TEXT, ref TEXT, note TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE VIEW IF NOT EXISTS occupancy AS
SELECT r.*,COALESCE(SUM(s.family+1),0) AS used FROM rooms r LEFT JOIN stays s ON r.id=s.room_id AND s.departure IS NULL GROUP BY r.id;

CREATE TRIGGER IF NOT EXISTS space_limit BEFORE INSERT ON stays
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM occupancy WHERE id=NEW.room_id AND available=1 AND used+NEW.family+1<=capacity) THEN RAISE(ABORT,'FULL') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND active=1) THEN RAISE(ABORT,'INACTIVE') END;
END;
CREATE TRIGGER IF NOT EXISTS keep_capacity BEFORE UPDATE ON rooms
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM occupancy WHERE id=NEW.id AND (used>NEW.capacity OR (used>0 AND NEW.available=0))) THEN RAISE(ABORT,'FULL') END;
END;
CREATE TRIGGER IF NOT EXISTS return_key_first BEFORE UPDATE OF departure ON stays WHEN NEW.departure IS NOT NULL
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM roomkeys WHERE user_id=NEW.user_id AND state='issued') THEN RAISE(ABORT,'KEY_PENDING') END;
END;
CREATE TRIGGER IF NOT EXISTS check_key BEFORE INSERT ON roomkeys
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM stays WHERE user_id=NEW.user_id AND room_id=NEW.room_id AND departure IS NULL) THEN RAISE(ABORT,'STALE') END;
END;
CREATE TRIGGER IF NOT EXISTS process_move AFTER UPDATE OF state ON requests
WHEN NEW.state='closed' AND OLD.state='reviewed' AND NEW.type IN ('checkin','transfer','checkout')
BEGIN
 SELECT CASE WHEN NEW.type!='checkin' AND NOT EXISTS(SELECT 1 FROM stays WHERE id=NEW.stay_id AND user_id=NEW.user_id AND departure IS NULL) THEN RAISE(ABORT,'STALE') END;
 UPDATE stays SET departure=CURRENT_TIMESTAMP,reason=NEW.type WHERE id=NEW.stay_id AND departure IS NULL AND NEW.type!='checkin';
 INSERT INTO stays(id,room_id,user_id,family,arrival) SELECT NEW.id,NEW.target,NEW.user_id,NEW.family,CURRENT_TIMESTAMP WHERE NEW.type!='checkout';
END;
