-- Apply once to a database through migration 004. Preserve the former title for reference.
-- No account, access role, stay or request is recreated or removed.
ALTER TABLE users ADD COLUMN next_position TEXT NOT NULL DEFAULT 'general' CHECK(next_position IN ('general','hr_staff','hr_deputy','deputy_head','department_head','hr_admin_head','resort_ops','resort_gm'));
UPDATE users SET next_position = CASE position
 WHEN 'other' THEN 'general' WHEN 'section_head' THEN 'department_head' ELSE position END;
DROP TRIGGER IF EXISTS retain_private_position;
DROP TRIGGER IF EXISTS private_stay;
ALTER TABLE users RENAME COLUMN position TO previous_position;
ALTER TABLE users RENAME COLUMN next_position TO position;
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
