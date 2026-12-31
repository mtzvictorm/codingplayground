-- Fills the database with two made-up classes of 30 seats, for practice and testing.
-- Running it again removes the old made-up classes first, so there are never duplicates.
-- If you have signed in and created a class, the made-up classes become yours, so you can see them on your teacher page.
-- Otherwise they belong to a made-up teacher.

DELETE FROM classes WHERE name IN ('Made-up period 3', 'Made-up period 5');
DELETE FROM teachers WHERE google_subject = 'made-up-teacher';

INSERT INTO teachers (google_subject)
SELECT 'made-up-teacher'
WHERE NOT EXISTS (SELECT 1 FROM teachers);

INSERT INTO classes (teacher_id, name, delete_on)
SELECT (SELECT max(teacher_id) FROM teachers), class_name, current_date + interval '12 months'
FROM (VALUES ('Made-up period 3'), ('Made-up period 5')) AS new_classes (class_name);

-- generate_series(1, 30) counts from 1 to 30, which makes 30 seats per class.
-- These hashes only fill the column. No student code matches them,
-- but MadeUpClasses.cs then gives two seats a code you can use.
INSERT INTO seats (class_id, seat_number, code_hash)
SELECT class_id, seat_number, sha256(convert_to('made-up ' || class_id || '-' || seat_number, 'UTF8'))
FROM classes
CROSS JOIN generate_series(1, 30) AS seat_number
WHERE name IN ('Made-up period 3', 'Made-up period 5');

-- Seat 1 hasn't tried anything, and seat 2 has solved everything.
-- The others are part of the way: each has tried a different number of challenges, and is stuck on every fifth one.
INSERT INTO progress (seat_id, challenge_id, tries, solved_on)
SELECT
  seat_id,
  challenge_id,
  1 + (seat_number + challenge_number) % 7,
  CASE WHEN seat_number = 2 OR challenge_number % 5 <> 0 THEN current_date - seat_number END
FROM seats
JOIN classes USING (class_id)
CROSS JOIN (
  SELECT challenge_id, row_number() OVER (ORDER BY challenge_id) AS challenge_number
  FROM challenges
  WHERE is_active
) AS numbered_challenges
WHERE name IN ('Made-up period 3', 'Made-up period 5')
  AND seat_number > 1
  AND (seat_number = 2 OR challenge_number <= seat_number * 3);
