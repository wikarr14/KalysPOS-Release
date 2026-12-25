CREATE TABLE IF NOT EXISTS events (
  id TEXT NOT NULL,
  room TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  type TEXT NOT NULL,
  payload TEXT NOT NULL,
  device TEXT NOT NULL,
  PRIMARY KEY (room, id)
);
CREATE INDEX IF NOT EXISTS idx_events_room_time ON events(room, created_at);
CREATE TABLE IF NOT EXISTS devices (
  room TEXT NOT NULL,
  device TEXT NOT NULL,
  last_seen INTEGER NOT NULL,
  PRIMARY KEY (room, device)
);
