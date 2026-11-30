import {Router} from 'express'
import {
    deleteChecklistItemController,
    getChecklistController,
    postChecklistItemController,
    putChecklistItemController
} from "./checklist.controller.ts"
import {isLoggedInController} from "../../utils/controllers/is-logged-in.controller.ts"

// ── Trip checklist routes: /apis/trip/:tripId/checklist ──
// mergeParams lets the controllers read :tripId from the basepath
const router = Router({mergeParams: true})
const basepath = '/apis/trip/:tripId/checklist' as const

router.route('/')
    .get(isLoggedInController, getChecklistController)
    .post(isLoggedInController, postChecklistItemController)

router.route('/:itemId')
    .put(isLoggedInController, putChecklistItemController)
    .delete(isLoggedInController, deleteChecklistItemController)

export const checklistRoute = {basepath, router}
