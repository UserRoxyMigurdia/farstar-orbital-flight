import {spacecraft} from './transport.js'
import {starship} from './starship.js'
import {kestrel} from './kestrel.js'
import {leviathan} from './leviathan.js'
import {prototypeShip} from './prototype-mesh.js'
import {prototypes} from './prototypes.js'
import {scienceShip} from './science-ships.js'

// Each factory returns an unparented model in metres with its own animate()
// implementation. The flight state never owns a mesh or a WebGL resource.
const builders={transport:spacecraft,falcon:starship,keel:kestrel,heavy:leviathan}
export function buildHull(id){
  if(Object.hasOwn(builders,id))return builders[id]()
  return prototypes[id]?prototypeShip(id):scienceShip(id)
}
