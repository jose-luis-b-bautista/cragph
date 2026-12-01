-- The FIRST steward is declared here, in version control — never in the
-- dashboard (R1). Workflow:
--   1. replace the address below with yours and push;
--   2. sign in once with Google (this creates the profiles row);
--   3. push again (`db push --include-all --remote`) so the update can match.
-- Every later role change happens in the app: /steward → People (set_role()).
-- Idempotent: promoting an existing steward is a no-op.

update public.profiles p
   set role = 'steward'
  from auth.users u
 where u.id = p.id
   and lower(u.email) = lower('CHANGE-ME@example.com')
   and p.role <> 'steward';
