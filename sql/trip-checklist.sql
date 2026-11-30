-- Trip checklist: adds the checklist_item table to an EXISTING database.
-- Safe to run on the shared team database: it drops nothing and only creates what's missing.
-- (Do NOT run project.sql on the shared database: it drops every table first.)

set role admins;

-- one to-do on a trip's "Getting ready" checklist.
-- shared = false: on the creator's private list, only they can see it (toothbrush, dog boarding).
-- shared = true: on the trip's shared list, everyone on the trip can see, add, check off and edit it.
create table if not exists checklist_item (
                                              id uuid not null default UUIDV7(),
                                              trip_id uuid not null,
                                              profile_id uuid not null, -- who added it
                                              created_at timestamptz not null default now(),
                                              done boolean not null default false,
                                              done_by uuid, -- who checked it off (shown on the shared list)
                                              name varchar(255) not null,
                                              shared boolean not null default false,
                                              primary key (id),
                                              foreign key (trip_id) references trip(id) on delete cascade,
                                              foreign key (profile_id) references profile(id) on delete cascade,
                                              foreign key (done_by) references profile(id) on delete set null
);
create index if not exists checklist_item_trip_id_idx on checklist_item(trip_id);

-- the app's database user needs access to the new table
GRANT SELECT, INSERT, UPDATE, DELETE ON checklist_item TO itinerary_app;
