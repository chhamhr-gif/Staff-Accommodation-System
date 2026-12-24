PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS villages(
 id TEXT PRIMARY KEY COLLATE NOCASE,km TEXT NOT NULL UNIQUE COLLATE NOCASE,
 en TEXT NOT NULL UNIQUE COLLATE NOCASE,active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))
);
INSERT OR IGNORE INTO villages(id,km,en) VALUES
 ('V01','ភូមិស្រស់ស្រាយ រំហើយ','PHUM SRORSH SRAY ROMHAEY'),
 ('V02','ភូមិសុខសាន្ត លម្ហែ','PHUM SOK SAN LOMHAE'),
 ('V03','ភូមិសប្បាយ','PHUM SAB BAY'),
 ('V04','ដំណាក់លម្ហែ','DAMNARK LOMHAE'),
 ('V05','ដំណាក់រោងជាងឈើ','DAMNARK CHEANG CHHEU'),
 ('V06','ភូមិកម្មករសំណង់','PHUM KAMARKOR SAMNORNG');
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
 name TEXT NOT NULL, name_km TEXT NOT NULL DEFAULT '', name_en TEXT NOT NULL DEFAULT '', emp TEXT NOT NULL UNIQUE COLLATE NOCASE, unit TEXT, dept TEXT,
 role TEXT NOT NULL CHECK(role IN ('admin','officer','staff','tech')),
 resident_type TEXT NOT NULL DEFAULT 'other' CHECK(resident_type IN ('male','female','with_family','management','construction','other')),
 position TEXT NOT NULL DEFAULT 'general' CHECK(position IN ('general','hr_staff','hr_deputy','deputy_head','department_head','hr_admin_head','resort_ops','resort_gm')),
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
 private_use INTEGER NOT NULL DEFAULT 0 CHECK(private_use IN (0,1)),
 family INTEGER NOT NULL DEFAULT 0 CHECK(family BETWEEN 0 AND 30),
 arrival TEXT NOT NULL, departure TEXT, reason TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS current_stay ON stays(user_id) WHERE departure IS NULL;
CREATE INDEX IF NOT EXISTS room_stays ON stays(room_id,departure);
CREATE TABLE IF NOT EXISTS requests(
 id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK(type IN('checkin','transfer','checkout','repair','replace')),
 user_id TEXT NOT NULL REFERENCES users(id), stay_id TEXT REFERENCES stays(id),
 room_id TEXT REFERENCES rooms(id), target TEXT REFERENCES rooms(id), family INTEGER NOT NULL DEFAULT 0,
 private_use INTEGER NOT NULL DEFAULT 0 CHECK(private_use IN (0,1)),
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
CREATE UNIQUE INDEX IF NOT EXISTS unique_room_number ON rooms(trim(number) COLLATE NOCASE);
CREATE VIEW IF NOT EXISTS occupancy AS
 SELECT r.id,r.village,r.number,r.capacity,r.available,
 COALESCE(SUM(s.family+1),0) AS used,COALESCE(MAX(s.private_use),0) AS private_use,
 CASE WHEN r.available=0 OR MAX(s.private_use)=1 THEN 0 ELSE r.capacity-COALESCE(SUM(s.family+1),0) END AS free
 FROM rooms r LEFT JOIN stays s ON r.id=s.room_id AND s.departure IS NULL GROUP BY r.id;

CREATE TRIGGER IF NOT EXISTS valid_village BEFORE INSERT ON rooms
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM villages WHERE id=NEW.village AND active=1) THEN RAISE(ABORT,'VILLAGE') END;
END;
CREATE TRIGGER IF NOT EXISTS room_reopen BEFORE UPDATE OF village,available ON rooms WHEN NEW.available=1
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM villages WHERE id=NEW.village AND active=1) THEN RAISE(ABORT,'VILLAGE') END;
END;
CREATE TRIGGER IF NOT EXISTS village_pause BEFORE UPDATE OF active ON villages WHEN NEW.active=0
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM rooms WHERE village=NEW.id AND available=1) THEN RAISE(ABORT,'VILLAGE_BUSY') END;
END;
CREATE TRIGGER IF NOT EXISTS retain_private_position BEFORE UPDATE OF position ON users
 WHEN NEW.position NOT IN ('department_head','hr_admin_head','resort_gm')
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM stays WHERE user_id=NEW.id AND private_use=1 AND departure IS NULL) THEN RAISE(ABORT,'PRIVATE_ACTIVE') END;
END;
CREATE TRIGGER IF NOT EXISTS private_stay BEFORE INSERT ON stays
BEGIN
 SELECT CASE WHEN NEW.private_use=1 AND (NEW.family<>0 OR NOT EXISTS(
 SELECT 1 FROM users WHERE id=NEW.user_id AND position IN ('department_head','hr_admin_head','resort_gm')
 )) THEN RAISE(ABORT,'PRIVATE_ROLE') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM stays s WHERE s.room_id=NEW.room_id AND (s.private_use=1 OR NEW.private_use=1)
 AND (s.departure IS NULL OR s.departure>NEW.arrival)
 AND (NEW.departure IS NULL OR NEW.departure>s.arrival)) THEN RAISE(ABORT,'PRIVATE_BUSY') END;
END;
CREATE TRIGGER IF NOT EXISTS space_limit BEFORE INSERT ON stays WHEN NEW.departure IS NULL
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
CREATE TRIGGER IF NOT EXISTS check_key BEFORE INSERT ON roomkeys WHEN NEW.state='issued'
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM stays WHERE user_id=NEW.user_id AND room_id=NEW.room_id AND departure IS NULL) THEN RAISE(ABORT,'STALE') END;
END;
CREATE TRIGGER IF NOT EXISTS process_move AFTER UPDATE OF state ON requests
WHEN NEW.state='closed' AND OLD.state='reviewed' AND NEW.type IN ('checkin','transfer','checkout')
BEGIN
 SELECT CASE WHEN NEW.type!='checkin' AND NOT EXISTS(SELECT 1 FROM stays WHERE id=NEW.stay_id AND user_id=NEW.user_id AND departure IS NULL) THEN RAISE(ABORT,'STALE') END;
 UPDATE stays SET departure=CURRENT_TIMESTAMP,reason=NEW.type WHERE id=NEW.stay_id AND departure IS NULL AND NEW.type!='checkin';
 INSERT INTO stays(id,room_id,user_id,family,private_use,arrival) SELECT NEW.id,NEW.target,NEW.user_id,NEW.family,NEW.private_use,CURRENT_TIMESTAMP WHERE NEW.type!='checkout';
END;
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
CREATE TABLE IF NOT EXISTS staff_contacts(
  user_id TEXT PRIMARY KEY REFERENCES users(id),phone TEXT NOT NULL DEFAULT '',
  emergency TEXT NOT NULL DEFAULT '',expected_file TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS stay_members(
  stay_id TEXT NOT NULL REFERENCES stays(id),slot INTEGER NOT NULL CHECK(slot BETWEEN 1 AND 30),
  name_km TEXT NOT NULL,name_en TEXT NOT NULL,relation TEXT NOT NULL,phone TEXT NOT NULL,emergency TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(stay_id,slot)
);
CREATE TABLE IF NOT EXISTS portraits(
  id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),stay_id TEXT REFERENCES stays(id),
  slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 30),content BLOB NOT NULL,actor TEXT NOT NULL REFERENCES users(id),
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,archived TEXT,reason TEXT,drive_id TEXT,
  CHECK(stay_id IS NOT NULL OR slot=0)
);
CREATE UNIQUE INDEX IF NOT EXISTS active_portrait ON portraits(user_id,slot) WHERE archived IS NULL;
CREATE INDEX IF NOT EXISTS photo_stay ON portraits(stay_id,archived);
CREATE TRIGGER IF NOT EXISTS member_guard BEFORE INSERT ON stay_members
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM stays WHERE id=NEW.stay_id AND departure IS NULL AND family>=NEW.slot) THEN RAISE(ABORT,'STALE') END;
END;
CREATE TRIGGER IF NOT EXISTS portrait_guard BEFORE INSERT ON portraits
BEGIN
 SELECT CASE WHEN NEW.stay_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM stays WHERE id=NEW.stay_id AND departure IS NULL AND user_id=NEW.user_id AND family>=NEW.slot) THEN RAISE(ABORT,'STALE') END;
 SELECT CASE WHEN NEW.stay_id IS NULL AND EXISTS(SELECT 1 FROM stays WHERE user_id=NEW.user_id AND departure IS NULL) THEN RAISE(ABORT,'STALE') END;
END;
CREATE TRIGGER IF NOT EXISTS archive_portraits AFTER UPDATE OF departure ON stays
 WHEN NEW.departure IS NOT NULL AND OLD.departure IS NULL AND COALESCE(NEW.reason,'')<>'transfer'
BEGIN
 UPDATE portraits SET archived=CURRENT_TIMESTAMP,reason='checkout' WHERE user_id=NEW.user_id AND archived IS NULL;
END;
CREATE TRIGGER IF NOT EXISTS move_household AFTER INSERT ON stays WHEN NEW.departure IS NULL
BEGIN
 INSERT INTO stay_members(stay_id,slot,name_km,name_en,relation,phone,emergency)
 SELECT NEW.id,m.slot,m.name_km,m.name_en,m.relation,m.phone,m.emergency
 FROM stay_members m JOIN requests q ON q.stay_id=m.stay_id
 WHERE q.id=NEW.id AND q.type='transfer' AND q.user_id=NEW.user_id AND m.slot<=NEW.family;
 UPDATE portraits SET archived=CURRENT_TIMESTAMP,reason='checkout'
 WHERE user_id=NEW.user_id AND archived IS NULL AND slot>NEW.family;
 UPDATE portraits SET stay_id=NEW.id WHERE user_id=NEW.user_id AND archived IS NULL;
END;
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
