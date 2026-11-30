import {type RouteConfig, index, route, layout} from "@react-router/dev/routes";

export default [
    layout ('layouts/navbar.tsx',[
    index("routes/home/home.tsx"),
    // add new pages above this line, e.g. route("about", "routes/about/about.tsx"),
route ('/my-trips','routes/my-trips/my-trips.tsx'),
    route('/create-trip','routes/create-trip/create-trip.tsx'),
route('/travel-itinerary/:id/activity/new','routes/activity/activity.tsx'),
    route('/travel-itinerary/:id/activity/:activityId/edit','routes/activity/edit-activity.tsx'),
    route('/travel-itinerary/:id/activity/:activityId','routes/activity-details.tsx'),
    route('/trip-itinerary/:tripId', 'routes/trip-itinerary/trip-itinerary.tsx'),
    route('/trip-itinerary/:tripId/edit', 'routes/edit-trip/edit-trip.tsx'),
    // Royal Court voting: propose ideas, vote, and crown winners into activities
    route('/trip-itinerary/:tripId/royal-court', 'routes/royal-court/royal-court.tsx'),
    // "Add to my calendar": downloads the trip as an .ics file (no page, just the file)
    route('/trip-itinerary/:tripId/calendar.ics', 'routes/trip-itinerary/calendar.ts'),
    // ADDED: reuse a past trip: copy it and its activities into a new trip with a new start date
    route('/trip-itinerary/:tripId/reuse', 'routes/reuse-trip/reuse-trip.tsx'),
    // ADDED: trip checklist ("Getting ready"): a private list per traveler plus one shared list
    route('/trip-itinerary/:tripId/checklist', 'routes/checklist/checklist.tsx'),

    route('/travel-itinerary/:id', 'routes/travel-itinerary/travel-itinerary.tsx'),
    route('/profile', 'routes/profile/profile.tsx'),
    route('/profile/:id', 'routes/profile/view-profile.tsx'),
    route('accept-invitation/:token','routes/accept-invitation/accept-invitation.tsx'),

    // catch-all: any URL with no matching route renders the 404 page
    route("*", "routes/not-found/not-found.tsx")
        ]),
    route ('api/sign-in','routes/api/sign-in/sign-in.tsx'),
    // the navbar's Log out button posts here
    route('api/sign-out','routes/api/sign-out/sign-out.tsx'),
] satisfies RouteConfig;