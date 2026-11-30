import { createStore } from '../../_lib/store.js'
import { addPlant, listPlants } from '../../../src/team/server.js'

/** POST appends a finished session; GET ?since=<cursor> -> { members, plants, cursor, more } */
export const POST = (req: Request) => addPlant(req, createStore())
export const GET = (req: Request) => listPlants(req, createStore())
