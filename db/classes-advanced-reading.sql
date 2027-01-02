-- Online classes: let a learner's reading level be Advanced
-- (docs/notes/advanced-reading.md). db/classes.sql made cv_learners with a
-- rule that allows only Standard and Simpler, and "create table if not
-- exists" never changes a table that is already there.
--
-- The server does NOT run this file. Run it once by hand, before a version of
-- Thinkerwell that lets learners choose Advanced goes live:
--
--   psql "$DATABASE_URL" -f db/classes-advanced-reading.sql
--
-- It only widens the rule: no row is read, changed or deleted. Safe to run
-- again. It finds the old rule by what it checks, whatever it is called, and
-- does the whole change in one step or not at all.
--
-- Never put the old rule back while any learner's level is Advanced. To
-- withdraw Advanced, hide the choice in the app and leave the database as it is.

do $$
declare
  old_rule record;
begin
  for old_rule in
    select conname from pg_constraint
    where conrelid = 'cv_learners'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%reading_level%'
  loop
    execute format('alter table cv_learners drop constraint %I', old_rule.conname);
  end loop;
  alter table cv_learners
    add constraint cv_learners_reading_level_check check (reading_level in ('standard', 'simpler', 'advanced'));
end
$$;
