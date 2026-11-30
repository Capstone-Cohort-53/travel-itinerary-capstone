import {Router} from 'express'
import {
    getProposalsController,
    postProposalController,
    deleteProposalController,
    postProposalVoteController,
    deleteProposalVoteController,
    postCrownProposalController
} from "./proposal.controller.ts"
import {isLoggedInController} from "../../utils/controllers/is-logged-in.controller.ts"

// ── Royal Court voting routes: /apis/trip/:tripId/proposal ──
// mergeParams lets the controllers read :tripId from the basepath
const router = Router({mergeParams: true})
const basepath = '/apis/trip/:tripId/proposal' as const

// list every proposal with its votes / propose a new idea
router.route('/')
    .get(isLoggedInController, getProposalsController)
    .post(isLoggedInController, postProposalController)

// remove a proposal (the person who proposed it, or the trip owner)
router.route('/:proposalId')
    .delete(isLoggedInController, deleteProposalController)

// vote for a proposal / take the vote back
router.route('/:proposalId/vote')
    .post(isLoggedInController, postProposalVoteController)
    .delete(isLoggedInController, deleteProposalVoteController)

// the trip owner crowns a proposal: it becomes an activity on the itinerary
router.route('/:proposalId/crown')
    .post(isLoggedInController, postCrownProposalController)

export const proposalRoute = {basepath, router}
