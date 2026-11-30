-- Royal Court voting: adds the proposal and proposal_vote tables to an EXISTING database.
-- Safe to run on the shared team database: it drops nothing and only creates what's missing.
-- (Do NOT run project.sql on the shared database: it drops every table first.)

set role admins;

create table if not exists proposal (
                                        id uuid not null default UUIDV7(),
                                        trip_id uuid not null,
                                        proposed_by uuid not null,
                                        activity_id uuid, -- set when the organizer crowns it; the activity it became
                                        address varchar(255),
                                        created_at timestamptz not null default now(),
                                        description text,
                                        lat numeric(9,6) check (lat between -90 and 90),
                                        lng numeric(9,6) check (lng between -180 and 180),
                                        location varchar(255),
                                        name varchar(255) not null,
                                        primary key (id),
                                        foreign key (trip_id) references trip(id) on delete cascade,
                                        foreign key (proposed_by) references profile(id),
                                        foreign key (activity_id) references activity(id) on delete set null
);
create index if not exists proposal_trip_id_idx on proposal(trip_id);

create table if not exists proposal_vote (
                                             proposal_id uuid not null,
                                             profile_id uuid not null,
                                             created_at timestamptz not null default now(),
                                             primary key (proposal_id, profile_id), -- one vote per person per proposal
                                             foreign key (proposal_id) references proposal(id) on delete cascade,
                                             foreign key (profile_id) references profile(id) on delete cascade
);
create index if not exists proposal_vote_profile_id_idx on proposal_vote(profile_id);

-- the app's database user needs access to the new tables
GRANT SELECT, INSERT, UPDATE, DELETE ON proposal, proposal_vote TO itinerary_app;
