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
ALTER TABLE users ADD COLUMN resident_type TEXT NOT NULL DEFAULT 'other' CHECK(resident_type IN ('male','female','with_family','management','construction','other'));
ALTER TABLE users ADD COLUMN position TEXT NOT NULL DEFAULT 'other' CHECK(position IN ('other','section_head','department_head','resort_gm'));
ALTER TABLE stays ADD COLUMN private_use INTEGER NOT NULL DEFAULT 0 CHECK(private_use IN (0,1));
ALTER TABLE requests ADD COLUMN private_use INTEGER NOT NULL DEFAULT 0 CHECK(private_use IN (0,1));
UPDATE rooms SET village=COALESCE((SELECT id FROM villages WHERE trim(rooms.village)=km OR trim(rooms.village)=en COLLATE NOCASE),village);
DROP TRIGGER IF EXISTS process_move;
DROP VIEW IF EXISTS occupancy;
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
 WHEN NEW.position NOT IN ('section_head','department_head','resort_gm')
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM stays WHERE user_id=NEW.id AND private_use=1 AND departure IS NULL) THEN RAISE(ABORT,'PRIVATE_ACTIVE') END;
END;
CREATE TRIGGER IF NOT EXISTS private_stay BEFORE INSERT ON stays
BEGIN
 SELECT CASE WHEN NEW.private_use=1 AND (NEW.family<>0 OR NOT EXISTS(
 SELECT 1 FROM users WHERE id=NEW.user_id AND position IN ('section_head','department_head','resort_gm')
 )) THEN RAISE(ABORT,'PRIVATE_ROLE') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM stays s WHERE s.room_id=NEW.room_id AND (s.private_use=1 OR NEW.private_use=1)
 AND (s.departure IS NULL OR s.departure>NEW.arrival)
 AND (NEW.departure IS NULL OR NEW.departure>s.arrival)) THEN RAISE(ABORT,'PRIVATE_BUSY') END;
END;
CREATE TRIGGER IF NOT EXISTS process_move AFTER UPDATE OF state ON requests
WHEN NEW.state='closed' AND OLD.state='reviewed' AND NEW.type IN ('checkin','transfer','checkout')
BEGIN
 SELECT CASE WHEN NEW.type!='checkin' AND NOT EXISTS(SELECT 1 FROM stays WHERE id=NEW.stay_id AND user_id=NEW.user_id AND departure IS NULL) THEN RAISE(ABORT,'STALE') END;
 UPDATE stays SET departure=CURRENT_TIMESTAMP,reason=NEW.type WHERE id=NEW.stay_id AND departure IS NULL AND NEW.type!='checkin';
 INSERT INTO stays(id,room_id,user_id,family,private_use,arrival) SELECT NEW.id,NEW.target,NEW.user_id,NEW.family,NEW.private_use,CURRENT_TIMESTAMP WHERE NEW.type!='checkout';
END;
