import { createStore } from '../../_lib/store.js'
import { joinTeam } from '../../../src/team/server.js'

/** POST /api/team/:code/join { displayName } -> 201 { memberId, secret } (secret is private to that member; memberId is public) */
export const POST = (req: Request) => joinTeam(req, createStore())
