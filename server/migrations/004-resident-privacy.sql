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
