BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 60),
  room TEXT NOT NULL CHECK (room IN ('Sora','Mori','Umi')),
  day TEXT NOT NULL,
  hour INTEGER NOT NULL CHECK (hour BETWEEN 9 AND 18),
  owner TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected'))
);
-- A rejected request releases its one-hour slot immediately.
CREATE UNIQUE INDEX IF NOT EXISTS active_slot ON bookings(day, hour, room)
WHERE status <> 'rejected';

-- Same definition as sekisho.session_schema(). Cookies are stored as digests.
CREATE TABLE IF NOT EXISTS sekisho_sessions(
  digest TEXT NOT NULL PRIMARY KEY,
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  permissions TEXT NOT NULL,
  expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS sekisho_sessions_expiry ON sekisho_sessions(expires_at);
CREATE INDEX IF NOT EXISTS sekisho_sessions_user ON sekisho_sessions(issuer, subject);

-- Only seed a new database. Deleting all bookings must stay effective after a restart.
WITH sample(title,room,offset,hour,owner,status) AS (VALUES
  ('プロダクト定例','Sora',0,9,'member','approved'),
  ('デザインレビュー','Mori',0,11,'admin','pending'),
  ('新メンバー面談','Umi',0,13,'member','approved'),
  ('企画ブレスト','Sora',0,15,'member','pending'),
  ('採用チーム定例','Mori',0,16,'admin','approved'),
  ('営業振り返り','Umi',0,17,'admin','rejected'),
  ('開発チーム朝会','Sora',1,10,'member','pending'),
  ('社内勉強会','Mori',2,14,'admin','approved'),
  ('新サービス発表会','Umi',3,12,'member','approved')
)
INSERT INTO bookings(title,room,day,hour,owner,status)
SELECT title,room,date('now','+9 hours','+'||offset||' days'),hour,owner,status FROM sample
WHERE (SELECT user_version FROM pragma_user_version) = 0;
PRAGMA user_version=1;
COMMIT;
