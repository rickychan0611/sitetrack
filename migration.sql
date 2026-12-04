CREATE TABLE IF NOT EXISTS finishing_site (
 id integer PRIMARY KEY CHECK (id = 1),
 rev integer NOT NULL DEFAULT 0,
 body jsonb NOT NULL
);
