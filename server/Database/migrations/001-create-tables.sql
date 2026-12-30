-- Migration 1: the five tables.
-- Never edit this file after it has run anywhere. To change a table, add a new numbered file.

-- One row per teacher who has a class.
CREATE TABLE teachers (
  teacher_id     integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  google_subject text    NOT NULL UNIQUE -- the ID number Google gives the account, never an email
);

-- Deleting a teacher also deletes their classes. That is what ON DELETE CASCADE means.
CREATE TABLE classes (
  class_id   integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  teacher_id integer NOT NULL REFERENCES teachers ON DELETE CASCADE,
  name       text    NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
  delete_on  date    NOT NULL -- the class is deleted on this day
);

-- Finds a teacher's classes without reading every class.
CREATE INDEX classes_by_teacher ON classes (teacher_id);

-- One row per student place in a class. There is no name here, only a number.
CREATE TABLE seats (
  seat_id     integer  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  class_id    integer  NOT NULL REFERENCES classes ON DELETE CASCADE,
  seat_number smallint NOT NULL CHECK (seat_number BETWEEN 1 AND 60),
  code_hash   bytea    NOT NULL UNIQUE CHECK (octet_length(code_hash) = 32), -- the scrambled student code
  UNIQUE (class_id, seat_number)
);

-- The challenge text stays in public/challenges. This table only lists the ids.
CREATE TABLE challenges (
  challenge_id text    PRIMARY KEY,
  category     text    NOT NULL,
  is_active    boolean NOT NULL DEFAULT true -- false after a challenge is removed from the site
);

-- One row for each challenge a seat has tried.
CREATE TABLE progress (
  seat_id      integer  NOT NULL REFERENCES seats ON DELETE CASCADE,
  challenge_id text     NOT NULL REFERENCES challenges,
  tries        smallint NOT NULL CHECK (tries BETWEEN 0 AND 9999),
  solved_on    date, -- empty until the challenge is solved
  PRIMARY KEY (seat_id, challenge_id)
);
