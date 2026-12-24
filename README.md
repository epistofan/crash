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

Сейчас готов этап 3: район 400×400 м с площадью, стройкой, крышами для прыжков и графом дорог (`src/city.js`), вторая машина без ИИ. Файлы физики и логики в `src/` не импортируют three.js и запускаются в Node; рисуют остальные. Замер времени и мусора на шаг: `node --expose-gc --max-semi-space-size=256 test/bench.js`.

## Проверки пробника

```
node proto/test/phys.test.js   # сверка физики с C++ оригиналом, 8 сценариев
node proto/test/start.sim.js   # 12 стартов на шестерых: столкновения, потери, время шага
node proto/test/dolls.sim.js   # рэгдолл на разных скоростях
```

## Происхождение

Физика кузова и езды портирована с [GRIDLOCK '02](https://github.com/OminousIndustries/gridlock-02) (Unlicense).

Шрифт Russo One: Jovanny Lemonad, SIL Open Font License 1.1 (`src/assets/russo-one-LICENSE.txt`).
