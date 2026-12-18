import { makeAi } from './ai'
import { device } from './device'
import { makeKilo } from './kilo'

/** The model on the device first; when it is not there, the free model on the Kilo gateway. */
export const ai = makeAi(device, makeKilo())
export { AiError, MAX_TEXT, type Source, type Task } from './ai'
