-- Fills the database with two made-up classes of 30 seats, for practice and testing.
-- Running it again removes the old made-up classes first, so there are never duplicates.

DELETE FROM teachers WHERE google_subject = 'made-up-teacher';

INSERT INTO challenges (challenge_id, category) VALUES
  ('dog-years', 'variables'),
  ('name-length', 'strings'),
  ('can-vote', 'conditionals'),
  ('star-row', 'loops'),
  ('how-many-players', 'arrays')
ON CONFLICT (challenge_id) DO NOTHING;

INSERT INTO teachers (google_subject) VALUES ('made-up-teacher');

INSERT INTO classes (teacher_id, name, delete_on)
SELECT teacher_id, class_name, current_date + interval '12 months'
FROM teachers
CROSS JOIN (VALUES ('Period 3'), ('Period 5')) AS new_classes (class_name)
WHERE google_subject = 'made-up-teacher';

-- generate_series(1, 30) counts from 1 to 30, which makes 30 seats per class.
-- These hashes only fill the column. No student code matches them.
INSERT INTO seats (class_id, seat_number, code_hash)
SELECT class_id, seat_number, sha256(convert_to('made-up ' || class_id || '-' || seat_number, 'UTF8'))
FROM classes
JOIN teachers USING (teacher_id)
CROSS JOIN generate_series(1, 30) AS seat_number
WHERE google_subject = 'made-up-teacher';

-- Seat 1 hasn't tried anything. The other seats have tried every challenge.
-- Every third seat is still stuck, so solved_on stays empty.
INSERT INTO progress (seat_id, challenge_id, tries, solved_on)
SELECT
  seat_id,
  challenge_id,
  1 + seat_number % 7,
  CASE WHEN seat_number % 3 <> 0 THEN current_date - seat_number END
FROM seats
JOIN classes USING (class_id)
JOIN teachers USING (teacher_id)
CROSS JOIN challenges
WHERE google_subject = 'made-up-teacher'
  AND seat_number > 1
  AND challenge_id IN ('dog-years', 'name-length', 'can-vote', 'star-row', 'how-many-players');
