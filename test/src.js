import { solid, solids, ground } from '../src/world.js';
import { makeCar, resetCar } from '../src/car.js';
import { stepWorld } from '../src/step.js';
import { clock } from '../src/drive.js';
import { EV } from '../src/damage.js';
export default { solid, solids, ground, makeCar, resetCar, stepWorld, EV, reset() { solids.length = 0; clock.t = 0; EV.length = 0; } };
