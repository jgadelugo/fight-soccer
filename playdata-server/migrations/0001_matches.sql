-- One row a match and one row a day. Nothing about who sent it: no address, no time of day.
-- Each index adds a written row to every match, so there are only two: the id and the order of reading.

CREATE TABLE matches (
  id      TEXT NOT NULL PRIMARY KEY,
  day     TEXT NOT NULL, -- the day it was received, UTC
  session TEXT NOT NULL,
  source  TEXT NOT NULL,
  build   TEXT NOT NULL,
  mode    TEXT NOT NULL,
  status  TEXT NOT NULL,
  size    INTEGER NOT NULL, -- bytes of record
  record  TEXT NOT NULL -- last, so that counting never has to read it
);

CREATE INDEX matches_by_day ON matches (day, id);

-- How much is stored of what was received on each day. The day's limits are read from here.
CREATE TABLE days (
  day     TEXT NOT NULL PRIMARY KEY,
  matches INTEGER NOT NULL,
  bytes   INTEGER NOT NULL
) WITHOUT ROWID;

-- The counters move in the same statement as the row, so they cannot disagree with it.
CREATE TRIGGER matches_counted AFTER INSERT ON matches
BEGIN
  INSERT INTO days (day, matches, bytes) VALUES (NEW.day, 1, NEW.size)
    ON CONFLICT (day) DO UPDATE SET matches = matches + 1, bytes = bytes + excluded.bytes;
END;

CREATE TRIGGER matches_resized AFTER UPDATE OF size ON matches
BEGIN
  UPDATE days SET bytes = bytes + NEW.size - OLD.size WHERE day = NEW.day;
END;
