import { createStore } from '../_lib/store.js'
import { createTeam } from '../../src/team/server.js'

/** POST /api/team -> 201 { code } */
export const POST = () => createTeam(createStore())
