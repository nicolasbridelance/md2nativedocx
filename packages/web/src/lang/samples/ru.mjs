/**
 * The sample documents "Load an example" draws from (samples.mjs), in Russian: same documents, same order and same
 * diagrams as en.mjs, only the words change.
 */

const FENCE = '```';

/** @type {string[]} */
export const samples = [
  `---
title: Запуск мобильного приложения
---

# Путь идеи

${FENCE}mermaid
flowchart LR
  idea([Идея]) --> proto[Прототип]
  proto --> test{Проверено?}
  test -- да --> launch[[Запуск]]
  test -- нет --> rethink[Переосмыслить]
  launch --> metrics[(Метрики)]
  classDef warm fill:#FDE68A,stroke:#B45309,color:#78350F
  classDef cool fill:#BFDBFE,stroke:#1D4ED8,color:#1E3A8A
  classDef green fill:#BBF7D0,stroke:#15803D,color:#14532D
  class idea,launch warm
  class proto,test,rethink cool
  class metrics green
${FENCE}

## План работ

${FENCE}mermaid
gantt
  title Шесть недель до запуска
  dateFormat YYYY-MM-DD
  section Проектирование
  Макеты           :done, m1, 2026-03-02, 7d
  Тесты с пользователями :active, m2, after m1, 5d
  section Разработка
  Программирование :crit, d1, after m2, 14d
  Запуск           :milestone, l1, after d1, 0d
${FENCE}

## Доска команды

${FENCE}mermaid
kanban
  todo[Сделать]
    t1[Главный экран]
    t2[Уведомления]
  doing[В работе]
    t3[Оплата]@{ assigned: 'Лея' }
  done[Готово]
    t4[Вход]
${FENCE}

## Что проживает пользователь

${FENCE}mermaid
journey
  title Первый день с приложением
  section Знакомство
    Скачать: 5: Клиент
    Создать аккаунт: 3: Клиент
  section Использование
    Первый заказ: 4: Клиент, Поддержка
    Получить доставку: 5: Клиент
${FENCE}

## Куда направить усилия

${FENCE}mermaid
quadrantChart
  title Усилия и ценность функций
  x-axis Мало усилий --> Много усилий
  y-axis Мало ценности --> Много ценности
  quadrant-1 Запланировать
  quadrant-2 Сделать сразу
  quadrant-3 Отказаться
  quadrant-4 Обсудить
  Уведомления: [0.25, 0.8] color: #16A34A
  Тёмная тема: [0.3, 0.3] color: #F59E0B
  Оплата: [0.75, 0.85] color: #2563EB
  Видеочат: [0.85, 0.25] color: #DC2626
${FENCE}

## История кода

${FENCE}mermaid
gitGraph
  commit id: "Начало"
  branch payment
  commit id: "Корзина"
  commit id: "Карта"
  checkout main
  commit id: "Главная"
  merge payment id: "Версия 1.0"
${FENCE}
`,

  `---
title: Итоги года кооператива
---

# Год в цифрах

${FENCE}mermaid
pie showData
  title Откуда выручка
  "Овощи" : 42
  "Фрукты" : 28
  "Сыры" : 18
  "Хлеб" : 12
${FENCE}

## Месяц за месяцем

${FENCE}mermaid
xychart-beta
  title "Продажи по месяцам (тыс. ₽)"
  x-axis [янв, фев, мар, апр, май, июн]
  y-axis "Продажи" 0 --> 60
  bar [22, 25, 31, 38, 47, 55]
  line [20, 24, 30, 35, 44, 50]
${FENCE}

## Что говорят пайщики

${FENCE}mermaid
radar-beta
  title Удовлетворённость (из 10)
  axis q["Качество"], p["Цена"], a["Приём"], c["Выбор"], h["Часы работы"]
  curve n["В этом году"]{9, 7, 8, 7, 6}
  curve v["В прошлом году"]{8, 6, 8, 5, 5}
  max 10
${FENCE}

## Куда идёт каждый рубль

${FENCE}mermaid
sankey-beta

Продажи,Производители,62
Продажи,Зарплаты,21
Продажи,Аренда,9
Продажи,Резерв,8
Производители,Овощи,30
Производители,Фрукты,20
Производители,Сыры,12
${FENCE}

## Доля каждого отдела

${FENCE}mermaid
treemap-beta
"Бакалея"
    "Овощи": 42
    "Фрукты": 28
"Молочный отдел"
    "Сыры": 18
    "Йогурты": 6
"Пекарня"
    "Хлеб": 12
${FENCE}

## Главные события года

${FENCE}mermaid
timeline
  title Год в кооперативе
  section Весна
    Март : Новый поставщик клубники
    Май : Праздник десятилетия
  section Осень
    Сентябрь : Больше товаров на развес
    Ноябрь : 500 пайщиков
${FENCE}
`,

  `---
title: Архитектура интернет-магазина
---

# Общий вид

${FENCE}mermaid
architecture-beta
  group cloud(cloud)[Хостинг]
  service web(internet)[Сайт]
  service api(server)[API] in cloud
  service db(database)[База данных] in cloud
  service files(disk)[Файлы] in cloud
  web:R --> L:api
  api:R --> L:db
  api:B --> T:files
${FENCE}

## Окружение

${FENCE}mermaid
C4Context
  title Магазин и его окружение
  Person(customer, "Клиент", "Покупает онлайн")
  System(shop, "Магазин", "Каталог и заказы")
  System_Ext(bank, "Банк", "Оплата картой")
  System_Ext(carrier, "Перевозчик", "Доставка")
  Rel(customer, shop, "Заказывает")
  Rel(shop, bank, "Списывает оплату")
  Rel(shop, carrier, "Отправляет")
${FENCE}

## Заказ, шаг за шагом

${FENCE}mermaid
sequenceDiagram
  autonumber
  actor C as Клиент
  participant S as Магазин
  participant P as Оплата
  C->>S: Оформить корзину
  S->>P: Списать с карты
  P-->>S: Одобрено
  Note over S,P: Не больше трёх попыток
  S-->>C: Подтверждение
${FENCE}

## Данные

${FENCE}mermaid
erDiagram
  CUSTOMER["Клиент"] {
    int id PK
    string email
  }
  ORDER["Заказ"] {
    int id PK
    date day
  }
  ITEM["Товар"] {
    int id PK
    string name
  }
  CUSTOMER ||--o{ ORDER : "делает"
  ORDER ||--|{ ITEM : "содержит"
${FENCE}

## Блоки сервиса

${FENCE}mermaid
block-beta
  columns 3
  front["Сайт"] space api["API"]
  space:3
  cache[("Кэш")] space db[("База")]
  front --> api
  api --> db
  api --> cache
  style front fill:#FBCFE8,stroke:#BE185D
  style api fill:#DDD6FE,stroke:#6D28D9
  style db fill:#BBF7D0,stroke:#15803D
${FENCE}

## Сетевой пакет заказа

${FENCE}mermaid
packet-beta
  0-15: "Порт источника"
  16-31: "Порт назначения"
  32-63: "Номер последовательности"
  64-95: "Номер подтверждения"
  96-127: "Данные"
${FENCE}
`,

  `---
title: Проектирование сервиса бронирования
---

# Объекты

${FENCE}mermaid
classDiagram
  direction LR
  class Booking["Бронь"] {
    +Date day
    +int seats
    +confirm() void
  }
  class Customer["Клиент"] {
    +String name
    +book() Booking
  }
  class Room["Зал"] {
    +String name
    +int capacity
  }
  Customer "1" --> "*" Booking : делает
  Booking --> Room : занимает
${FENCE}

## Жизнь брони

${FENCE}mermaid
stateDiagram-v2
  state "Запрошена" as Requested
  state "Подтверждена" as Confirmed
  state "Отменена" as Cancelled
  state "Завершена" as Finished
  [*] --> Requested
  Requested --> Confirmed : оплата
  Requested --> Cancelled : срок истёк
  Confirmed --> Finished : день прошёл
  Confirmed --> Cancelled : отмена
  Finished --> [*]
  Cancelled --> [*]
${FENCE}

## Требования

${FENCE}mermaid
requirementDiagram
  requirement live {
    id: 1
    text: Показывать свободные места в реальном времени.
    risk: medium
    verifymethod: test
  }
  performanceRequirement fast {
    id: 1.1
    text: Отвечать быстрее чем за секунду.
    risk: high
    verifymethod: analysis
  }
  element app {
    type: application
  }
  app - satisfies -> live
  fast - derives -> live
${FENCE}

## Вызов сервиса

${FENCE}mermaid
zenuml
  title Забронировать
  @Actor Customer as Клиент
  @Database Store as База
  Service as Сервис бронирования
  Customer->Service.забронировать(день) {
    Store.свободно(день)
    if(место) {
      Store.сохранить(день)
      return подтверждено
    } else {
      return мест нет
    }
  }
${FENCE}

## Формат кода брони

${FENCE}mermaid
railroad-ebnf-beta
title "Код брони"

code = letter letter "-" digit digit digit ;
letter = "A" | "B" | "C" ;
digit = "0" | "1" | "2" ;
${FENCE}

## События

${FENCE}mermaid
eventmodeling
tf 01 ui RoomScreen
tf 02 cmd Book ->> 01
tf 03 evt BookingMade ->> 02
tf 04 rmo FreeSeats ->> 03
tf 05 ui ScreenUpdated ->> 04
${FENCE}
`,

  `---
title: Стратегическая сессия
---

# Идеи сессии

${FENCE}mermaid
mindmap
  root((Стратегия 2027))
    Клиенты
      Удержать
      Новые рынки
    Продукт
      Качество
      Честная цена
    Команда
      Нанять
      Обучить
${FENCE}

## Что умеет команда

${FENCE}mermaid
venn-beta
  title Навыки
  set A ["Дизайн"]
  set B ["Код"]
  set C ["Продажи"]
  union A,B
    text ["Продукт"]
  union B,C
    text ["Демо"]
  style A fill:#FBCFE8
  style B fill:#BFDBFE
  style C fill:#FDE68A
${FENCE}

## Почему опаздывают доставки

${FENCE}mermaid
ishikawa-beta
  Доставки с опозданием
  Метод
    Заказы пачками
    Нет приоритетов
  Техника
    Фургон слишком мал
  Люди
    Мало сотрудников
  Среда
    Ремонт дорог в городе
${FENCE}

## Карта цепочки ценности

${FENCE}mermaid
wardley-beta
title Доставленная корзина
anchor Клиент [0.95, 0.65]
component Заказ [0.8, 0.6]
component Сайт [0.65, 0.75]
component Склад [0.5, 0.45]
component Доставка [0.35, 0.7] (buy)
component Электричество [0.15, 0.9] (outsource)
Клиент->Заказ
Заказ->Сайт
Заказ->Склад
Склад->Доставка
Сайт->Электричество
evolve Склад 0.7
${FENCE}

## Разложить темы

${FENCE}mermaid
cynefin-beta
  title Наши темы
  complex
    "Новый рынок"
  complicated
    "Логистика"
  clear
    "Счета"
  chaotic
    "Сайт упал"
${FENCE}

## Папки сессии

${FENCE}mermaid
treeView-beta
  "Сессия/"
    "Заметки/"
      день-1.md
      день-2.md
    "Решения/"
      дорожная-карта.md
    фото/
${FENCE}
`,

  `---
title: Команда и её агенты
---

# Кто что делает

${FENCE}mermaid
swimlane-beta TB
  subgraph Customer[Клиент]
    request[Запрос]
    gets([Получает ответ])
  end
  subgraph Support[Поддержка]
    triage{Срочно?}
    reply[Отвечает]
  end
  subgraph Tech[Техотдел]
    fix[Исправляет]
  end
  request --> triage
  triage -- да --> fix
  triage -- нет --> reply
  fix --> reply
  reply --> gets
  style request fill:#FBCFE8,stroke:#BE185D
  style triage fill:#FDE68A,stroke:#B45309
  style fix fill:#BFDBFE,stroke:#1D4ED8
  style gets fill:#BBF7D0,stroke:#15803D
${FENCE}

## Агенты-помощники

${FENCE}mermaid
agentflow-beta TB
  ticket["Заявка получена"]@{ shape: input }
  flow triage["Агент сортировки"]
    read["Прочитать заявку"]@{ shape: task }
    faq["поиск_faq"]@{ shape: tool }
    read --> faq
  end
  flow writer["Агент ответа"]
    write["Написать ответ"]@{ shape: task }
    ok["Верно?"]@{ shape: decision }
    write --> ok
  end
  send["Отправить"]@{ shape: action }
  ticket --> triage
  triage --> writer
  ok --> send
${FENCE}

## Сценарии использования

${FENCE}mermaid
usecase-beta
direction LR
actor Клиент
actor Агент
systemBoundary Поддержка
  Ask("Задать вопрос")
  Track("Следить за заявкой")
end
Клиент --> Ask
Клиент --> Track
Агент --> Track
${FENCE}

## Обычная неделя

${FENCE}mermaid
flowchart TB
  subgraph monday [Понедельник]
    plan[Планирование]
  end
  subgraph week [Со вторника по четверг]
    handle[Разбор заявок] --> review[Проверка ответов]
  end
  subgraph friday [Пятница]
    wrap[Итоги]
  end
  plan --> handle
  review --> wrap
  classDef pink fill:#FBCFE8,stroke:#BE185D
  classDef blue fill:#BFDBFE,stroke:#1D4ED8
  classDef green fill:#BBF7D0,stroke:#15803D
  class plan pink
  class handle,review blue
  class wrap green
${FENCE}
`,
];

/** The entries of "Load an example"’s list (samples.mjs). */
export const menu = {
  random: 'Случайный',
  minutes: 'Протокол совещания',
  procedure: 'Регламент',
  orgchart: 'Оргструктура',
  quality: 'Улучшение качества',
  launch: 'Запуск продукта',
  review: 'Годовой отчёт',
  architecture: 'Архитектура ПО',
  design: 'Проектирование сервиса',
  workshop: 'Стратегическая сессия',
  support: 'Работа команды',
};

/** Short documents of everyday work, offered by name. */
export const jobs = {
  minutes: `---
title: Открытие клиентского портала
---

## Решение от 8 июня

Комитет выбрал постепенный запуск. Десять пилотных отделений получат доступ 15 июня. Общее развёртывание будет зависеть от их отзывов.

${FENCE}mermaid
flowchart LR
  a["Подготовка"] --> b["Пилот"] --> c["Итоги"] --> d["Открытие"]
  style d fill:#BBF7D0,stroke:#15803D
${FENCE}

## Согласованные действия

| Ответственный | Действие | Срок |
|---|---|---|
| Лина | Разослать приглашения | 12 июня |
| Самир | Собрать инциденты | 18 июня |
| Зоя | Представить итоги | 19 июня |
`,
  procedure: `---
title: Заказы в ожидании
---

## Как возобновить

Если заказ остаётся в ожидании дольше десяти минут, перед повторной попыткой найдите его номер в журнале платежей.

${FENCE}mermaid
flowchart TD
  a["Найти заказ"] --> b{"Оплата получена?"}
  b -- "Да" --> c["Подтвердить заказ"]
  b -- "Нет" --> d["Связаться с клиентом"]
  style b fill:#FDE68A,stroke:#B45309
${FENCE}

## Заключительная проверка

Запишите в заявке номер платежа или дату обращения. Закройте заявку после подтверждения клиента.
`,
  orgchart: `---
title: Служба поддержки
---

## Кто кому подчиняется

Клиентам отвечают три команды, у каждой свой руководитель.

${FENCE}mermaid
flowchart TD
  n0["Руководитель поддержки"]
  n1["Первая линия"]
  n2["Техническая"]
  n3["Расчёты"]
  n4["Телефон"]
  n5["Чат"]
  n6["Инциденты"]
  n7["Интеграции"]
  n8["Счета"]
  n0 --> n1
  n0 --> n2
  n0 --> n3
  n1 --> n4
  n1 --> n5
  n2 --> n6
  n2 --> n7
  n3 --> n8
${FENCE}

## Контакты

В срочных случаях вне рабочих часов звоните техническому руководителю.
`,
  quality: `---
title: Сокращаем сроки ответа
---

Команда поддержки стремится давать первый ответ в течение четырёх часов. На прошлой неделе это удалось для 36 обращений из 50.

## Почему ответы запаздывают

${FENCE}mermaid
ishikawa-beta
  Поздние ответы
  Люди
    Отсутствия
    Ночной завал
  Метод
    Нет приоритетов
    Ручная сортировка
  Инструменты
    Медленный поиск
    Два почтовых ящика
${FENCE}

## Проба этой недели

Каждое утро один сотрудник разбирает обращения, поступившие за ночь. В пятницу команда сохранит этот порядок, если не менее 45 обращений из 50 получили ответ в течение четырёх часов.
`,
};
