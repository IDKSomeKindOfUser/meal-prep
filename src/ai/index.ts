import { accessToken, cloudReady } from '../app/cloud'
import { makeAi } from './ai'
import { device } from './device'
import { makeServer } from './server'

const server = makeServer(accessToken)

export const ai = makeAi(device, { ...server, ready: async () => cloudReady })
export { AiError, MAX_TEXT, type Source, type Task } from './ai'
