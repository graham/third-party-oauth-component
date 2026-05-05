Whenever you are building Convex applications please follow these guidelines. First, organize (unless the user tells you otherwise) all functions into directories based on their table. If you had a table called 'projects' it's queries, mutations and actions would go in a directory called 'projects' and the respective operations would go into files of the correct name:

convex/projects/
convex/projects/queries.ts
convex/projects/mutations.ts
convex/projects/actions.ts

Explicitly, public actions should go in publicQueries.ts (or whatever type it is). That way it's obvious where public (non authed) methods reside. If the query/mutation/action requires of any time (checking jwt, or even an api key) then keep it in the files as already described.

Whenever you make a query/mutation/action make an internal one first, then call it from a public version that checks the auth, that way checking auth (however it's done in the app) can be done separate from the work itself. (But other functions could call the internal operation if needed without having to worry about the auth part).

Since you will be writing functions that are called from the client, you will need to write public functions (with auth) in order to call these internal actions. Don't convert internal functions into public ones, simply create a public function that uses auth (unless the user specifies it shouldn't use auth), and call the internal function.
Whenever you are building Convex applications please follow these guidelines. First, organize (unless the user tells you otherwise) all functions into directories based on their table. If you had a table called 'projects' it's queries, mutations and actions would go in a directory called 'projects' and the respective operations would go into files of the correct name:

convex/projects/
convex/projects/queries.ts
convex/projects/mutations.ts
convex/projects/actions.ts

Explicitly, public actions should go in publicQueries.ts (or whatever type it is). That way it's obvious where public (non authed) methods reside. If the query/mutation/action requires of any time (checking jwt, or even an api key) then keep it in the files as already described.

Whenever you make a query/mutation/action make an internal one first, then call it from a public version that checks the auth, that way checking auth (however it's done in the app) can be done separate from the work itself. (But other functions could call the internal operation if needed without having to worry about the auth part).

Since you will be writing functions that are called from the client, you will need to write public functions (with auth) in order to call these internal actions. Don't convert internal functions into public ones, simply create a public function that uses auth (unless the user specifies it shouldn't use auth), and call the internal function.
