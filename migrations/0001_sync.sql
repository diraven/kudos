-- One encrypted copy of a collection. The server can't read `data`, and keeps only a hash of the write token,
-- or nothing where nobody may write any more.
CREATE TABLE collections (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  version INTEGER NOT NULL,
  day TEXT NOT NULL,        -- of the last save
  saves INTEGER NOT NULL,   -- on that day
  opened TEXT NOT NULL,     -- the month of the last save or download
  size INTEGER NOT NULL,
  data BLOB NOT NULL        -- last, so reading the others doesn't touch it
);

-- What the whole site did in a day, and the random salt that day's addresses are hashed with.
CREATE TABLE days (
  day TEXT PRIMARY KEY,
  salt TEXT NOT NULL,
  saves INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL DEFAULT 0,
  bytes INTEGER NOT NULL DEFAULT 0  -- grown by, less what shrank
) WITHOUT ROWID;

-- What each network did in a day.
CREATE TABLE networks (
  day TEXT NOT NULL,
  network TEXT NOT NULL,
  created INTEGER NOT NULL,
  saves INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, network)
) WITHOUT ROWID;
