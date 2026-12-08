-- Call the feedback rating what it is on the site: stars (1 to 5).
ALTER TABLE feedback RENAME COLUMN rating TO stars;
