-- Closed stays and returned or lost keys do not consume capacity or require a current stay.
DROP TRIGGER IF EXISTS space_limit;
CREATE TRIGGER IF NOT EXISTS space_limit BEFORE INSERT ON stays WHEN NEW.departure IS NULL
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM occupancy WHERE id=NEW.room_id AND available=1 AND used+NEW.family+1<=capacity) THEN RAISE(ABORT,'FULL') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND active=1) THEN RAISE(ABORT,'INACTIVE') END;
END;
DROP TRIGGER IF EXISTS check_key;
CREATE TRIGGER IF NOT EXISTS check_key BEFORE INSERT ON roomkeys WHEN NEW.state='issued'
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM stays WHERE user_id=NEW.user_id AND room_id=NEW.room_id AND departure IS NULL) THEN RAISE(ABORT,'STALE') END;
END;
