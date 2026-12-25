# Crash

Браузерная гонка на уничтожение в духе Carmageddon: мягкое смятие кузова, пятеро соперников, зомби с рэгдоллом, заезд на время.

- `TASK.md`: задача, архитектура и этапы. Начинать отсюда.
- `proto/`: рабочий пробник «Крэш-полигон». Открыть `proto/index.html` в браузере, нужен интернет (three.js грузится с CDN).

`index.html` самодостаточен: внутри уже лежат копии `phys.js`, `ai.js`, `peds.js` и `dolls.js`. Правка отдельных файлов сама в него не попадёт.

## Игра

Нужен Node 22.12 или новее.

```
npm install
npm run dev      # локальный сервер, адрес для телефона в той же сети печатает сам
npm run build    # dist/index.html: один файл, работает офлайн
npm test         # сверка src/ с пробником и C++, езда по площадке и по району
```

Готовы все этапы из `TASK.md`. Меню с четырьмя машинами и покраской (`src/garage.js`, палитра в `src/paint.js`), бонусы (`src/bonus.js`), повтор лучшей аварии (`src/replay.js`), взрыв разбитого соперника из спрайтов (`src/blast.js`, картинки рисует шейдер при запуске), бочки с горючим, которые взрываются от удара и подрывают друг друга (`src/barrels.js`, места в конце `src/city.js`, числа в `BARREL` в `src/config.js`), геймпад, пиксельный режим, русский и английский (`src/text.js`). `npm run itch` кладёт в `dist/crash-itch.zip` архив для itch.io: тип проекта HTML, внутри один `index.html`. Заезд против пяти соперников по району 400×400 м, 150 зомби с рэгдоллом, 8 чекпоинтов на 3 круга, три победы (чекпоинты, все соперники, все зомби) и проигрыш по времени. Соперники ищут дорогу в `src/nav.js`, думают в `src/ai.js`; `src/round.js` считает шаг игры без картинки, на нём в `test/rivals.test.js` прогоняются целые заезды. Файлы физики и логики в `src/` не импортируют three.js и запускаются в Node; рисуют остальные. Замер времени и мусора на шаг: `node --expose-gc --max-semi-space-size=256 test/bench.js`.

## Проверки пробника

```
node proto/test/phys.test.js   # сверка физики с C++ оригиналом, 8 сценариев
node proto/test/start.sim.js   # 12 стартов на шестерых: столкновения, потери, время шага
node proto/test/dolls.sim.js   # рэгдолл на разных скоростях
```

## Происхождение

Пятиэтажки (`src/houses.js`), двухэтажки, гаражи, магазин, бочка с квасом, телефонные будки и детские площадки взяты из своей же игры [mopeds_race](https://github.com/epistofan/mopeds_race). Модели упакованы в `src/assets/models.bin`, пересобрать: `node tools/models.js ../mopeds_race/assets`.

Физика кузова и езды портирована с [GRIDLOCK '02](https://github.com/OminousIndustries/gridlock-02) (Unlicense).

Шрифт Russo One: Jovanny Lemonad, SIL Open Font License 1.1 (`src/assets/russo-one-LICENSE.txt`).
