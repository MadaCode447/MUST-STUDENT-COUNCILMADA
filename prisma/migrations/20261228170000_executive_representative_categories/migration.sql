-- The six executive offices are the only positions in the Executive group.
-- All other existing positions are representatives; preserve holders and election links.
UPDATE "Position"
SET "title" = CASE
  WHEN lower(trim("title")) IN ('student council president', 'president') THEN 'President'
  WHEN lower(trim("title")) IN ('treasurer', 'financial controller') THEN 'Financial Controller'
  WHEN lower(trim("title")) IN ('social welfare', 'social welfare representative') THEN 'Social Welfare'
  WHEN lower(trim("title")) IN ('vice secretary', 'vice general secretary') THEN 'Vice General Secretary'
  ELSE "title"
END,
"category" = CASE
  WHEN lower(trim("title")) IN ('student council president', 'president', 'vice president',
    'treasurer', 'financial controller', 'social welfare', 'social welfare representative',
    'general secretary', 'vice secretary', 'vice general secretary')
    THEN 'EXECUTIVE'::"PositionCategory"
  ELSE 'REPRESENTATIVE'::"PositionCategory"
END;