/* Язык. Ключ - сама русская строка, {0} {1} - подстановки: T('Круг {0} из {1}', 1, 3). Без DOM и three.js */
const EN = {
  'Заезд': 'Race', 'Стоп': 'Stop', 'Починить': 'Repair', 'Заново': 'Restart', 'Краш-тест, км/ч': 'Crash test, km/h', 'Замедление': 'Slow motion', 'Звук': 'Sound', 'Без звука': 'Muted', 'Меню': 'Menu', 'Редактор карты': 'Map editor', 'Трасса': 'Track', 'Глушково': 'Glushkovo', 'Село': 'Village', 'Сейчас включена твоя карта из редактора.': 'You are playing your own map from the editor.', 'Просто кататься': 'Free ride', 'Ещё раз': 'Race again', 'Повтор аварии': 'Crash replay',
  'Пиксели': 'Pixels', 'Влево': 'Left', 'Вправо': 'Right', 'Ещё': 'More', 'Ручник': 'Drift', 'Тормоз': 'Brake', 'Газ': 'Gas', 'км/ч': 'km/h', 'Держи газ в зелёной зоне': 'Hold the revs in the green', 'Повтор. Нажми, чтобы выйти': 'Replay. Tap to skip', 'Строю район…': 'Building the district…', 'Предыдущая машина': 'Previous car', 'Следующая машина': 'Next car',
  'Пять соперников, толпа зомби и таймер. Победи любым способом: чекпоинты, все соперники или все зомби.': 'Five rivals, a zombie crowd and a ticking clock. Win any way you like: checkpoints, every rival or every zombie.',
  'Enter: заезд. WASD или стрелки: ехать. Пробел: ручник. E: бонус. R: починить. Esc: меню. Геймпад тоже работает.': 'Enter: race. WASD or arrows: drive. Space: handbrake. E: bonus. R: repair. Esc: menu. Gamepads work too.',
  'Скорость': 'Speed', 'Разгон': 'Punch', 'Масса': 'Weight', 'Комета': 'Comet', 'Волна': 'Wave', 'Зубр': 'Bison', 'Оса': 'Wasp', 'Пеликан': 'Pelican', 'Семейный, но не уступает дорогу': 'A family van that never gives way', 'Короткая и вертлявая': 'Short and nimble', 'Быстрый и лёгкий': 'Fast and light', 'Спокойный и послушный': 'Calm and obedient', 'Тяжёлый, таранит лучше всех': 'Heavy, the best rammer',
  'Покрасить': 'Paint shop', 'Цвет': 'Colour', 'Полосы': 'Stripes', 'Шипы': 'Spikes', 'Готово': 'Done',
  'Бирюза': 'Teal', 'Синий': 'Blue', 'Зелёный': 'Green', 'Охра': 'Ochre', 'Жёлтый': 'Yellow', 'Красный': 'Red', 'Розовый': 'Pink', 'Фиолетовый': 'Purple', 'Белый': 'White', 'Чёрный': 'Black', 'Без полос': 'No stripes', 'Белые': 'White', 'Чёрные': 'Black', 'Красные': 'Red', 'Жёлтые': 'Yellow',
  'Кирпич': 'Brick', 'Пижон': 'Dandy', 'Рогач': 'Horns', 'Мамонт': 'Mammoth', 'Упырь': 'Ghoul',
  'Турбо': 'Turbo', 'Прыжок': 'Jump', 'Тяжёлая масса': 'Heavyweight', 'Заморозка времени': 'Time freeze', 'Бонус: {0}': 'Bonus: {0}',
  'ДАВИ!': 'GO!', 'Идеальный старт! +{0} с': 'Perfect start! +{0} s', 'Перегазовал!': 'Too many revs!', 'В прыжке! ': 'Airborne! ', 'Задом! ': 'In reverse! ', 'В заносе! ': 'Drifting! ', 'с': 's', 'Ремонт: −{0} с': 'Repair: −{0} s',
  'Чекпоинт {0} из {1}': 'Checkpoint {0} of {1}', 'Круг {0} из {1}': 'Lap {0} of {1}', 'Таран! +{0} +{1} с': 'Ram! +{0} +{1} s', '{0} разбит! +{1} с': '{0} wrecked! +{1} s', '{0} выбыл': '{0} is out', '{0} утонул': '{0} drowned', '{0} утоплен! +{1} с': '{0} sunk! +{1} s', 'Утонул! Вытащили на дорогу': 'You sank! Towed back to the road', '{0} тебя разбил': '{0} wrecked you', 'Мотор мёртв': 'Engine dead',
  'Столб: ': 'Lamp post: ', 'Будка: ': 'Phone booth: ', 'Скамейка: ': 'Bench: ', 'Забор: ': 'Fence: ', 'Бочка: ': 'Barrel: ', 'Погром: ': 'Rampage: ',
  'Район зачищен!': 'District cleared!', 'Все соперники в хлам!': 'All rivals wrecked!', 'Время вышло': 'Time is up', 'Все чекпоинты пройдены!': 'All checkpoints done!',
  'Очки: {0}, новый рекорд!': 'Score: {0}, new record!', 'Очки: {0}\nРекорд: {1}': 'Score: {0}\nRecord: {1}', 'Соперников разбито: {0}': 'Rivals wrecked: {0}', 'Кругов: {0} из {1}': 'Laps: {0} of {1}', 'Сбито зомби: {0} из {1}': 'Zombies hit: {0} of {1}', 'Лучшая серия: {0}': 'Best streak: {0}',
  '{0} очков, зомби: {1}\nкруг {2} из {3}, чекпоинт {4} из {5}': '{0} pts, zombies: {1}\nlap {2} of {3}, checkpoint {4} of {5}', '{0}, в строю {1}': '{0}, {1} left', 'Соперников нет': 'No rivals left',
  'Выправляю кузов': 'Fixing the body', 'Мотор мёртв. Жми «Починить»': 'Engine dead. Hit Repair', 'Еле едет': 'Barely moving', 'Кузов помят': 'Dented', 'Кузов цел': 'No damage', 'Удар {0} км/ч': 'Hit at {0} km/h', 'Смятие до {0} см': 'Crushed by {0} cm',
};
export const text = { lang: 'ru' };
export function T(key, ...a) { const s = text.lang === 'en' ? EN[key] ?? key : key; return a.length ? s.replace(/\{(\d)\}/g, (_, n) => a[n]) : s; }
export const translated = key => key in EN;
