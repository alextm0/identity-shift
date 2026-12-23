ALTER TABLE "promise" ADD COLUMN IF NOT EXISTS "seriesId" text;--> statement-breakpoint
-- Promises that were one so far (same person, same kind, same words) stay one. From now on the person chooses that.
UPDATE "promise" AS p SET "seriesId" = linked."firstId"
FROM (
  SELECT pr."id", first_value(pr."id") OVER (
    PARTITION BY sp."userId", pr."type" = 'weekly', pr."kind" = 'avoid', lower(regexp_replace(pr."text", '^\s+|\s+$', '', 'g'))
    ORDER BY pr."createdAt", pr."id"
  ) AS "firstId"
  FROM "promise" pr JOIN "sprint" sp ON sp."id" = pr."sprintId"
) AS linked
WHERE p."id" = linked."id" AND linked."firstId" <> p."id" AND p."seriesId" IS NULL;
