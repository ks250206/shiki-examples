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

-- The object key of each room's photo. The files are in the object storage.
CREATE TABLE IF NOT EXISTS room_photos(
  room TEXT NOT NULL PRIMARY KEY CHECK (room IN ('Sora','Mori','Umi')),
  object_key TEXT NOT NULL
);

-- Same definition as tehai.sqlite_schema(). Notices to send and unused photos wait here.
CREATE TABLE IF NOT EXISTS tehai_jobs(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  queue TEXT NOT NULL,
  payload TEXT NOT NULL,
  dedup_key TEXT,
  state TEXT NOT NULL CHECK (state IN ('ready', 'running', 'done', 'failed')),
  attempt BIGINT NOT NULL,
  max_attempts BIGINT NOT NULL,
  claim BIGINT NOT NULL,
  due_at BIGINT NOT NULL,
  last_error TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS tehai_jobs_due ON tehai_jobs(queue, due_at, id) WHERE state IN ('ready', 'running');
CREATE INDEX IF NOT EXISTS tehai_jobs_state ON tehai_jobs(queue, state, id);
CREATE UNIQUE INDEX IF NOT EXISTS tehai_jobs_key ON tehai_jobs(queue, dedup_key) WHERE state IN ('ready', 'running');

-- Same as the part of hikyaku.sqlite_schema() after the tehai table.
CREATE TABLE IF NOT EXISTS hikyaku_deliveries(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id BIGINT UNIQUE,
  channel TEXT NOT NULL CHECK (channel IN ('inbox', 'email', 'webhook')),
  address TEXT NOT NULL,
  kind TEXT NOT NULL,
  about TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data TEXT,
  attempts BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  sent_at BIGINT,
  read_at BIGINT
);
CREATE INDEX IF NOT EXISTS hikyaku_about ON hikyaku_deliveries(about, id);
CREATE INDEX IF NOT EXISTS hikyaku_inbox ON hikyaku_deliveries(address, id) WHERE channel = 'inbox';
CREATE INDEX IF NOT EXISTS hikyaku_unread ON hikyaku_deliveries(address, id) WHERE channel = 'inbox' AND read_at IS NULL;
CREATE INDEX IF NOT EXISTS hikyaku_unsent ON hikyaku_deliveries(id) WHERE sent_at IS NULL;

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
