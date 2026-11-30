import express, {type Application } from 'express'
import type { Server } from 'node:http'
import morgan from 'morgan'
import {profileRoute} from './apis/profile/profile.route.ts'
// Routes
import session from 'express-session'
import type {  RedisClientType } from 'redis'
import {RedisStore} from 'connect-redis'
import {indexRoute} from "./apis/index.route.ts";
import {healthRoute} from "./apis/health/health.route.ts";
import {signInRoute} from "./apis/sign-in/sign-in.route.ts";
import {tripRoute} from "./apis/trip/trip.route.ts";

import {tripInviteRoute, tripInviteTokenRoute} from "./apis/trip-invite/trip-invite.route.ts";
import {activityRoute} from "./apis/activity/activity.route.ts";
import {activityRsvpRoute} from "./apis/activity-rsvp/activity-rsvp.route.ts";
import {proposalRoute} from "./apis/proposal/proposal.route.ts";

import {memberRoute} from "./apis/members/member.route.ts";
// ADDED: trip checklist ("Getting ready")
import {checklistRoute} from "./apis/checklist/checklist.route.ts";


export class App {
    app: Application
    redisStore : RedisStore
    server?: Server

    constructor (  redisClient: RedisClientType
    ) {
        this.redisStore = new RedisStore({client: redisClient})
        this.app = express()
        this.settings()
        this.middlewares()
        this.routes()
    }
    // private method that sets the port for the sever, to one from index.route.ts, and external .env file or defaults to 3000
    public settings (): void {}

    // private method to setting up the middleware to handle json responses, one for dev and one for prod
    private middlewares (): void {

        this.app.use(morgan('dev'))
        this.app.use(express.json())
        this.app.use(session( {
            store: this.redisStore,
            saveUninitialized: false,
            secret: process.env.SESSION_SECRET as string,
            resave: false
        }))
    }
    // private method for setting up routes in their basic sense (i.e. any route that performs an action on profiles starts with /profiles)
    private routes (): void {
        this.app.use(indexRoute.basePath, indexRoute.router)
        this.app.use(healthRoute.basePath, healthRoute.router)
        this.app.use(signInRoute.basePath, signInRoute.router)

        this.app.use(profileRoute.basePath, profileRoute.router)

        this.app.use(tripRoute.basepath, tripRoute.router)
        this.app.use(tripInviteTokenRoute.basepath, tripInviteTokenRoute.router)


        this.app.use(tripInviteRoute.basepath, tripInviteRoute.router)
        this.app.use(activityRoute.basepath, activityRoute.router)
        this.app.use(activityRsvpRoute.basepath, activityRsvpRoute.router)
        // Royal Court voting: propose activity ideas, vote, and crown a winner
        this.app.use(proposalRoute.basepath, proposalRoute.router)

        this.app.use(memberRoute.basepath, memberRoute.router)
        // ADDED: trip checklist: each traveler's private list plus the trip's shared list
        this.app.use(checklistRoute.basepath, checklistRoute.router)

    }

    // starts the server and tells the terminal to post a message that the server is running and on what port
    public  listen (): Server {
        this.server = this.app.listen(4200)
        console.log('Express application built successfully')
        return this.server
    }
}