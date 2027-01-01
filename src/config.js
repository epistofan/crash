/* Числа баланса и настройки. Коэффициенты внутри формул решётки и контактов живут рядом с формулами.
   Менять после сверки с пробником: test/parity.test.js сравнивает src/ с proto/ до бита. */
export const DT = 1 / 120;                     // шаг физики, с
export const CAR_G = 11.5, SUSP_REST = .42;

/* ---- машины ---- */
export const KINDS = {
  muscle: { half: [2.46, .56, .97], cy: .74, wheelR: .34, wheelW: .26, axF: 1.44, axR: -1.36, track: .80, mass: 1610, power: 300, vmax: 71, grip: 1.06, brake: .98, steer: .60, cgY: .46, drive: 0, susp: .20, doorX: .05, rear: false,
    top: [.62, .68, .95, 1, .80, .66, .56], feel: { front: 1.05, rear: 1, lean: .8, turn: 1.15, hand: 1.2, spin: 1.35, gears: 4, red: 6200, pull: 1 } },
  sedan: { half: [2.64, .62, .97], cy: .80, wheelR: .33, wheelW: .22, axF: 1.56, axR: -1.42, track: .80, mass: 1650, power: 150, vmax: 52, grip: 1.02, brake: .95, steer: .60, cgY: .50, drive: 0, susp: .23, doorX: .25, rear: true,
    top: [.60, .66, .97, 1, .76, .64, .54], feel: { front: 1.02, rear: 1.08, lean: .92, turn: 1, hand: 1, spin: .94, gears: 4, red: 5600, pull: 1 } },
  suv: { half: [2.52, .82, 1.02], cy: 1.06, wheelR: .40, wheelW: .26, axF: 1.52, axR: -1.50, track: .86, mass: 2550, power: 230, vmax: 49, grip: .96, brake: .88, steer: .56, cgY: .74, drive: .5, susp: .29, doorX: .40, rear: true,
    top: [.94, 1, 1, 1, .86, .66, .60], feel: { front: .98, rear: 1.08, lean: 1, turn: .85, hand: .85, spin: .93, gears: 5, red: 5400, pull: 1 } },
  // своей машины в пробнике нет: короткий хэтчбек, числа подобраны заездами
  hatch: { half: [2.02, .59, .90], cy: .77, wheelR: .31, wheelW: .21, axF: 1.26, axR: -1.24, track: .74, mass: 1080, power: 150, vmax: 58, grip: 1.08, brake: 1, steer: .62, cgY: .46, drive: 0, susp: .21, doorX: .10, rear: false,
    top: [.66, .97, 1, .99, .78, .64, .54], feel: { front: 1.06, rear: 1.05, lean: .82, turn: 1.25, hand: 1.15, spin: 1, gears: 5, red: 7200, pull: 1 } },
  // минивэн на основе suv: ниже, легче и быстрее, но таранит слабее. Тоже не из пробника
  van: { half: [2.58, .77, .99], cy: 1.01, wheelR: .35, wheelW: .23, axF: 1.62, axR: -1.50, track: .83, mass: 2050, power: 205, vmax: 53, grip: 1, brake: .92, steer: .58, cgY: .63, drive: .5, susp: .25, doorX: .45, rear: true,
    top: [.98, 1, 1, 1, 1, .68, .50], feel: { front: 1, rear: 1.08, lean: .95, turn: .93, hand: .95, spin: .94, gears: 5, red: 5600, pull: 1 } },
  // фургон-«буханка»: короткая база, высокая и валкая - ложится на бок, если с газом держать руль до упора около двух секунд; короткий поворот, змейку и ручник держит. Валкость - это cgY и lean вместе, грань тонкая: см. test/yard.test.js
  loaf: { half: [2.20, .92, .98], cy: 1.24, wheelR: .39, wheelW: .22, axF: 1.20, axR: -1.16, track: .78, mass: 1850, power: 150, vmax: 45, grip: .98, brake: .9, steer: .62, cgY: .90, drive: .5, susp: .30, doorX: .40, rear: true,
    top: [.98, 1, 1, 1, 1, .99, .62], feel: { front: 1.02, rear: 1.06, lean: .87, turn: 1.05, hand: 1.05, spin: .94, gears: 4, red: 4800, pull: 1.05 } },
  // пикап на раме suv: колёса больше, кузов высоко поднят (лифт), ход подвески длиннее. Легче Зубра и таранит слабее; mud - зубастые шины
  pickup: { half: [2.52, .81, 1.02], cy: 1.45, wheelR: .50, wheelW: .33, axF: 1.62, axR: -1.50, track: .95, mass: 2250, power: 225, vmax: 51, grip: .98, brake: .88, steer: .57, cgY: .80, drive: .5, susp: .38, doorX: .35, rear: false, mud: true,
    top: [.73, .73, .84, 1, .92, .64, .57], feel: { front: .99, rear: 1.07, lean: .85, turn: .9, hand: .95, spin: .96, gears: 5, red: 5200, pull: 1 } },
  // большой седан 50-х: мягкий и неторопливый, зато железо толстое (frail меньше единицы)
  retro: { half: [2.42, .67, .95], cy: .93, wheelR: .35, wheelW: .21, axF: 1.40, axR: -1.30, track: .79, mass: 1820, power: 150, vmax: 48, grip: .98, brake: .88, steer: .58, cgY: .56, drive: 0, susp: .28, doorX: .20, rear: true, frail: .7, cap: true,
    top: [.52, .66, .97, 1, .82, .66, .58], feel: { front: 1.02, rear: 1.05, lean: .95, turn: .85, hand: 1.05, spin: .94, gears: 3, red: 4600, pull: 1 } },
  // купе 30-х: тяжёлое и плотное, мотора хватает, зад легко уходит в занос на ручнике
  baron: { half: [2.28, .72, .95], cy: 1.0, wheelR: .39, wheelW: .20, axF: 1.58, axR: -1.25, track: .80, mass: 1700, power: 205, vmax: 55, grip: .99, brake: .88, steer: .60, cgY: .57, drive: 0, susp: .26, doorX: .03, rear: false, frail: .85, cap: true,
    top: [.50, .64, .98, 1, .70, .66, .46], feel: { front: 1.04, rear: .98, lean: .88, turn: .95, hand: 1.3, spin: 1.05, gears: 3, red: 4800, pull: 1 } },
  // хотрод: мотора больше, чем машины, задние колёса буксуют и срываются в занос. fat - во сколько раз передние и задние колёса на картинке больше и шире, физика считает их одинаковыми
  rod: { half: [2.10, .56, .96], cy: .80, wheelR: .37, wheelW: .24, axF: 1.55, axR: -1.25, track: .80, mass: 1180, power: 285, vmax: 66, grip: 1.2, brake: .82, steer: .60, cgY: .37, drive: 0, susp: .24, doorX: -.20, rear: false, frail: 1.2, cap: true, fat: [[.88, .85], [1.13, 1.5]],
    top: [.50, .68, .98, .98, .66, .70, .56], feel: { front: 1.06, rear: .92, lean: .82, turn: 1.1, hand: 1.35, spin: 1.1, gears: 3, red: 6800, pull: 1 } },
  // открытый клин с мотором за спиной: самая высокая скорость, держится за дорогу, но кузов нежный
  wedge: { half: [2.18, .47, .97], cy: .68, wheelR: .35, wheelW: .24, axF: 1.36, axR: -1.30, track: .80, mass: 1290, power: 212, vmax: 80, grip: 1.16, brake: 1.05, steer: .60, cgY: .38, drive: 0, susp: .19, doorX: .16, rear: false, frail: 1.4, rim: true, fat: [[1, 1.05], [1.04, 1.4]],
    top: [.78, .80, .90, .98, .72, .62, .44], feel: { front: 1.05, rear: 1.03, lean: .78, turn: 1.15, hand: 1.15, spin: 1.1, gears: 5, red: 7800, pull: 1 } },
  // багги: вдвое легче всех, ход подвески длинный, любой таран её отбрасывает. glide - доля притяжения, пока все колёса в воздухе: летит дальше; frail - во сколько раз сильнее бьётся
  buggy: { half: [1.80, .66, 1.00], cy: .92, wheelR: .42, wheelW: .30, axF: 1.22, axR: -1.10, track: .88, mass: 760, power: 122, vmax: 52, grip: 1.03, brake: .95, steer: .62, cgY: .52, drive: 0, susp: .44, doorX: -.05, rear: false, glide: .55, frail: 1.8,
    top: [.60, .84, 1, 1, .80, .50, .36], feel: { front: 1.05, rear: 1.03, lean: .82, turn: 1.2, hand: 1.25, spin: 1.15, gears: 4, red: 7000, pull: 1 } },
};

/* ---- не машины, но мнутся по тем же законам: колёс нет, поэтому ни подвески, ни мотора (crumple.js). yield - во сколько раз металл крепче, чем у машины того же веса: иначе мнётся под собственным весом; slack - насколько глубже, чем у машины, может промяться ---- */
export const BODIES = {
  booth: { half: [.51, 1.24, .51], cy: 1.24, cgY: 1.05, mass: 420, yield: 4, slack: 2.6, wheelR: .1, track: .4, axF: .4, axR: -.4, susp: .1, top: [1, 1, 1, 1, 1, 1, 1] },
};
/* ---- что отваливается: loose - болтается, off - отрывается (смятие, м), bang - с какой силы удара (м/с) ---- */
export const SHED = {
  bumper: { loose: .1, off: .33, bang: 9 }, hood: { loose: .2, off: .52, bang: 17 }, trunk: { loose: .2, off: .5, bang: 15 }, door: { loose: .13, off: .3, bang: 11 },
  lamp: .07, glassF: .115, glassR: .17, glassSide: .11, wheel: { bang: 15, off: .34, spread: .16 },
};
/* ---- здоровье: work - сколько работы удара (Дж/кг) убивает целую машину; land - урон от жёсткого приземления ---- */
export const HEALTH = { work: 760, land: .0022, landFrom: 6 };

/* доля урона, которую снимает (плюс) или добавляет (минус) сторона удара. nose - таранил носом, side - подставил бок или зад */
export const ARMOR = { nose: .55, side: -.6, time: .35, foe: { nose: 0, side: -2.6, wall: .85 } };                 // foe - то же для соперников: от машин им достаётся сильнее, о стены почти не бьются
export const REPAIR = { time: .9, speed: 7 };  // ремонт, с, и как быстро выправляется металл

/* ---- камера и управление ---- */
export const CAMERA = { fov: 56, fovPortrait: 72, dist: 6.4, distPerSpeed: .05, portraitK: 1.2, height: .75, pitch: .27, minPitch: .06, maxPitch: 1.2, minZoom: .55, maxZoom: 2.2, turn: 3.2, follow: 12, idle: 2.2, shake: .28, slow: .16, lift: 1.1 };   // lift - насколько приподняться, когда прижало к стене, м
/* чёткость картинки: точек на пиксель, не больше max; если кадр дольше slow, мс, снижаем шагами до min */
export const PIXELS = { max: 1.75, maxPhone: 1.5, min: 1, step: .2, slow: 18.5, wait: 1.5 };
export const STEER = { press: 7, release: 12, dead: .14, curve: 1.4 }; // скорость поворота руля с кнопок

/* ---- фонари: snap - с какой скорости ломаются, м/с; drag - какую долю скорости отнимают у маслкара; dent - вмятина, м; harm - урон ---- */
export const POST = { snap: 4.5, drag: .035, dent: .09, harm: .012, len: 6.4 };
/* ---- блоки со стрелками: пологая усечённая пирамида, с хода работает как трамплинчик. h - высота, long - половина длины по ходу, wide - на сколько половина ширины больше щита, flat - половина верхней площадки, side - длина боковых скатов, м; slip - трение кузова о бетон, маленькое, drag - как сильно газ стаскивает севшую на брюхо машину, м/с²; harm - доля урона от удара о скат, иначе соперники выбывают сами ---- */
export const RAMP = { h: 1.3, long: 3.5, wide: .9, flat: .25, side: 1.6, slip: .05, drag: 9, harm: .25 };
/* ---- деревья: удар серединой держит намертво, краем - сносит мимо ствола. edge - заход ствола за край, м: до первого числа чистое соскальзывание, после второго лобовой;
   flank - ствол уже ушёл за угол бампера, м; turn - насколько край отводит вбок, рад; grip - трение о кору; drag - какая доля скорости уходит за метр пути на метр захода; harm - сколько потерянного идёт в урон ---- */
export const TREE = { edge: [.2, .68], flank: [.35, .9], turn: .9, grip: .35, drag: 2.5, harm: .8 };
/* ---- светофоры и дорожные знаки: лёгкие, поэтому отлетают, а не падают на месте. press - сколько секунд выдерживают, если упереться и газовать; low и high - какую долю скорости машины получает низ и верх, up - насколько их подбрасывает: м/с и доля скорости; fast - быстрее скольких м/с уже не разгоняются, out - отлёт вбок, м/с; flicker - сколько секунд мигают огни, прежде чем погаснуть; cycle - секунд на полный круг огней ---- */
export const LIGHTS = { press: .25, drag: .02, dent: .06, harm: .006, len: 3.6, low: 1.5, high: .7, up: [2.2, .07], fast: 24, out: 3, flicker: .45, cycle: 14 };
export const SIGN = { press: .15, drag: .008, dent: .03, harm: .002, len: 3, low: 1.55, high: .75, up: [2.6, .1], fast: 24, out: 3.5 };
/* ---- телефонные будки. Слабый удар валит и мнёт, сильный разбивает на куски; лежачую сильный тоже разбивает. tip - с какой скорости валится, burst - с какой разлетается, м/с; most - сколько мятых может лежать сразу;
   spin - с какого вращения (рад/с) отрывается от земли, fall - с каким вращением валится, lean - с какого наклона отрывается, slide - как быстро лежачая тормозит, 1/с; bend - вмятина от бампера, м, и сколько добавляет каждый м/с; flop - насколько сминается верх, когда рухнула, м; up и out - с какой скоростью стенки летят вверх и в стороны, м/с ---- */
export const BOOTH = { tip: 2.5, burst: 11, most: 8, spin: 3.2, fall: 2, lean: .8, slide: 2.5, bend: [.24, .03], flop: .32, drag: .06, dent: .12, harm: .015, up: [2, 5], out: 2.6 };
/* ---- скамейки: доски и ножки разлетаются, числа как у будок ---- */
export const BENCH = { drag: .02, dent: .05, harm: .006, up: [2, 5.5], out: 1.6 };
/* ---- штакетник у изб: секция ломается пополам, машину почти не держит; press - сколько секунд выдерживает, если упереться и газовать ---- */
export const PICKET = { press: .2, drag: .012, dent: .03, harm: .003, up: [1.5, 4.5], out: 1.4 };

/* ---- сортиры у изб: доски летят во все стороны; press - как у штакетника, чтобы у избы никого не зажало; far - дальше скольких метров не рисуем ---- */
export const TOILET = { press: .25, drag: .03, dent: .06, harm: .006, up: [2.5, 6], out: 2.8, far: 150 };

/* ---- машина без водителя засыпает: after - через сколько после удара, с; speed - если медленнее, м/с и рад/с; time - и стоит так столько, с ---- */
export const REST = { after: .6, speed: .12, time: .6 };

/* ---- бочки с горючим: snap - с какой скорости взрываются, м/с; press - или сколько секунд давить на них с газом; radius - докуда достаёт волна, м; near - ближе скольких метров до середины машины бьёт в полную силу; push и lift - толчок машине вбок и вверх, м/с; lever - плечо толчка, от него машину кренит, м;
   harm - урон вплотную: игроку, сопернику от бочки игрока и сопернику от чужой, иначе они выбывают сами; fling - с какой скоростью отбрасывает зомби, м/с; fell - на какой доле радиуса валит фонари, будки и скамейки; fuse - через сколько рвётся соседняя бочка, с ---- */
export const BARREL = { snap: 3, press: .7, drag: .02, radius: 7.5, near: 2.8, push: 5, lift: 4.2, lever: .16, dent: .3, harm: { me: .15, foe: .4, own: .06 }, fling: 15, fell: .6, fuse: [.08, .35] };

/* ---- зомби: числа поведения из пробника ---- */
export const PEDS = { count: 150, crowd: 36, crowdAt: [-126, -114.5, -6.5, 6.5], clump: [4, 9], sight: 22, reach: 2.45, hurry: 1.35, turn: 1.4, killSpeed: 3.2, slow: .988, lie: 16, back: 8, apart: .62, dolls: 32 };

/* ---- заезд ---- */
export const RACE = { time: 90, count: 3.6, combo: 2.5, kill: 100, killTime: 1, comboTime: .5, killTimeMax: 3, styleTime: 1, style: 2, drift: 4, back: 2, repair: 8, leftover: 50,
  rev: { up: 1.35, down: 1, good: [.55, .85], push: 7, plain: 1.5, bonus: 5, spin: 1, spinGas: .3 }, low: 10 };

/* ---- снесённое игроком: секунды и очки; group - столько секунд новое складывается с прошлым в одну надпись ---- */
export const SMASH = { post: { time: .5, pts: 50 }, lights: { time: .5, pts: 50 }, sign: { time: 0, pts: 25 }, booth: { time: 2, pts: 200 }, bench: { time: .5, pts: 50 }, fence: { time: 0, pts: 25 }, toilet: { time: .5, pts: 100 }, barrel: { time: 0, pts: 50 }, group: 1 };

/* ---- миллиметраж: пронёсся впритирку к машине и не задел. gap - с какого зазора засчитываем, м; speed - не медленнее, past - и относительно той машины не медленнее, м/с; wait - сколько секунд после проезда ждём, не зацепит ли хвостом; calm - столько секунд после касания не считаем;
   again - через сколько секунд та же машина снова годится; tall - на сколько метров выше или ниже ещё считается, иначе это прыжок; time - секунды; pts - очки: зазор до скольких метров и сколько дают ---- */
export const GRAZE = { gap: .5, speed: 14, past: 10, wait: .2, calm: 1.5, again: 12, tall: 1.1, time: 1, pts: [[.15, 300], [.3, 200], [.5, 100]] };

/* ---- чекпоинты: gates - точки по порядку, laps - круги. Их, круг заезда и всю карту задаёт src/map.json ---- */
export const COURSE = { laps: 3, time: 10, pts: 500, win: 5000, reach: 9, gates: [] };

/* ---- соперники ----
   me - тяга к игроку, м; z - любовь к зомби; cp - как часто едет по чекпоинтам; sw - насколько жмётся к соседу на старте; brave - при каком здоровье бежит чиниться */
export const PERS = {
  devil: { me: 14, z: .1, cp: .1, sw: .5, brave: .2 }, brawler: { me: 0, z: .1, cp: .15, sw: .7, brave: .3 }, ghoul: { me: -8, z: .65, cp: .1, sw: .1, brave: .3 },
  heavy: { me: 4, z: .15, cp: .2, sw: .5, brave: .25 }, dandy: { me: -4, z: .35, cp: .5, sw: .2, brave: .45 },
};
export const RIVAL = { gang: 2, turnBack: 25, far: 95, bored: 150, corner: 10.5, brake: 7, repairs: 1, mend: 3, flee: 15, hang: 3.5, idle: 9, idleStep: 7, hide: 130,        // gang - сколько наседают на игрока сразу; idle - секунд на одном месте до возврата на трассу
  ram: 4, ramTime: .3, ramTimeMax: 6, wreckTime: 20, wreckPts: 3000, win: 10000, blame: 6, launch: [2, 6.5] };

/* ---- гараж за очки: first - с неё начинают; fresh - сколько соперников в заезде едут на машинах, которых у игрока ещё нет; price - цена в очках (пройденная трасса даёт 30-40 тысяч) ---- */
export const SHOP = { first: 'sedan', fresh: 2, price: { hatch: 15000, retro: 15000, loaf: 20000, van: 20000, suv: 25000, buggy: 25000, muscle: 30000, rod: 35000, pickup: 40000, baron: 50000, wedge: 60000 } };
/* ---- вода: tall - высота машины, м; float - насколько выталкивает вначале (1 - держится на плаву), leak - сколько теряет в секунду, sink - сколько остаётся у тонущей; choke - какая доля под водой глушит мотор, soak - через сколько секунд в воде он глохнет и на мелком, чтобы не висеть у берега, stall - через сколько секунд глохнет, drown - через сколько тонет ---- */
export const WATER = { tall: 1.25, float: 1.45, leak: .5, sink: .45, drag: .9, drag2: .16, choke: .5, soak: 5, stall: .5, drown: 2.8 };
/* ---- бонусы: turbo, heavy, freeze - сколько секунд действуют; push - прибавка разгона, м/с²; top - до какой скорости; jump - толчок вверх, м/с; mass - во сколько раз тяжелее; back - через сколько ящик вернётся ---- */
export const BONUS = { turbo: 4, push: 15, top: 55, jump: 8, heavy: 10, mass: 2.6, freeze: 10, reach: 2.6, back: 25, apart: 40 };
/* ---- повтор: секунд до и после удара, раз в сколько шагов пишем, с какой силы удара (м/с) запоминаем; wreck - оценка взрыва соперника, barrel - ближе скольких метров своя бочка идёт в повтор и её оценка; slow - во сколько раз замедлен сам удар ---- */
/* ---- заставки: splash - плакат при запуске, мс от открытия страницы, ready - сколько ещё он висит, когда игра готова; track - карточка трассы, с ---- */
export const INTRO = { splash: 2600, ready: 700, track: 2.9 };
export const REPLAY = { before: 1.8, after: 2.4, every: 2, least: 5, wreck: 25, barrel: [9, 16], slow: .22, rest: .6, around: .5 };
/* ---- взрыв разбитого соперника: size - поперечник главного клуба, м; balls - сколько клубов; life - сколько секунд горит; near - на сколько метров картинка выступает вперёд; clear - ближе скольких метров от камеры огонь исчезает и с какого расстояния виден целиком; px - точек на кадр ---- */
export const BLAST = { size: 6.2, balls: 7, life: 1.3, near: 2.6, clear: [2.5, 6], px: 256 };
/* ---- искры и осколки от удара: from и chipFrom - с какой силы удара (м/с) летят искры и чешуйки краски; sparks - сколько искр: всегда и на каждый м/с, max - потолок; fly - разлёт, м/с: слабый и предел; fade - доля обычной скорости угасания; near - на сколько искры выступают вперёд, м; streak - длина чёрточки в секундах полёта; wide - её толщина, м, px - не тоньше стольких точек экрана; chip, glass, lamp - размер осколков, м; flat - толщина осколка от его ширины ---- */
export const HIT = { from: 3, chipFrom: 5, sparks: [10, 3], max: 80, fly: [3, 7], fade: .75, streak: .04, wide: .045, px: 2.4, near: .9, chip: .085, glass: .095, lamp: .06, flat: .22 };
/* ---- стоп-сигналы: glow - яркость самого фонаря; size - высота ореола вплотную, м, полоса вдвое шире; far - с какого расстояния ореол уменьшается медленнее машины, м; near - на сколько он выступает вперёд, м; rise и fall - как быстро загорается и гаснет; flash - насколько ярче в момент нажатия, calm - как быстро это проходит ---- */
export const STOP = { glow: 2.6, size: 1.5, far: 9, near: .6, rise: 32, fall: 10, flash: .6, calm: 7 };
/* ---- музыка: gain - громкость; rise и fade - секунд на вход и на затухание; from и length - где в mp3 петля, секунды: целое число тактов, по краям запас (tools/metal.py, metal_village.py, metal_plant.py, metal_menu.py) ---- */
export const MUSIC = { race: { gain: .4, rise: 0, fade: .8, from: .1, length: 102.4 }, village: { gain: .38, rise: 0, fade: .8, from: .1, length: 96 }, plant: { gain: .42, rise: 0, fade: .8, from: .1, length: 92.16 }, menu: { gain: .7, rise: 1.2, fade: .8, from: .1, length: 76.8 } };
/* пиксельный режим: сколько точек по короткой стороне экрана */
export const PIXEL_ART = 216;
