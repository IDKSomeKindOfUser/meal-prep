import { accessToken } from '../app/cloud'
import { makeAi } from './ai'
import { device } from './device'
import { makeServer } from './server'

const server = makeServer(accessToken)

// `/api/ai` is not there yet, so the server never answers.
export const ai = makeAi(device, { ...server, ready: async () => false })
export { AiError, MAX_TEXT, type Source, type Task } from './ai'
