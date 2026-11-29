// Простая локализация интерфейса: RU / KZ / EN.
// Текст тем переводится в src/data/i18n (applyContentLang). Выбранный язык запоминаем в localStorage.
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { applyContentLang } from '@/data/i18n'

export type Lang = 'ru' | 'kz' | 'en'

// Код языка для распознавания речи (Web Speech API)
export const SPEECH_LANG: Record<Lang, string> = { ru: 'ru-RU', kz: 'kk-KZ', en: 'en-US' }

const dict = {
  ru: {
    nav: { how: 'Как работает', demo: 'Попробовать', why: 'Зачем', start: 'Начать' },
    hero: {
      badge: 'ITFest 2026 · Minds and Machines',
      title: 'Научи ИИ —',
      words: ['пойми сам', 'поймай ошибку', 'объясни'],
      desc: 'ReTeach — ИИ-ученик, который задаёт вопросы и специально ошибается. Объясни ему тему и поймай его ошибки — так ты действительно поймёшь материал.',
      cta: 'Попробовать демо',
      how: 'Как это работает',
      hint: 'Нажми на телевизор — он сменит эмоцию',
      scroll: 'Листай вниз',
      stats: ['эмоций у ИИ-ученика', 'языка интерфейса', 'готовых ответов'],
    },
    auth: {
      login: 'Вход', register: 'Регистрация', name: 'Имя', email: 'Email', password: 'Пароль',
      submitLogin: 'Войти', submitRegister: 'Создать аккаунт',
      noAccount: 'Нет аккаунта?', haveAccount: 'Уже есть аккаунт?',
      logout: 'Выйти', cabinet: 'Кабинет', signIn: 'Войти', hello: 'Привет',
      welcomeTitle: 'С возвращением!', welcomeSub: 'Войди, чтобы учить ИИ-ученика и копить очки.',
      joinTitle: 'Создай аккаунт', joinSub: 'Десять секунд — и ИИ-ученик ждёт твоих объяснений.',
      appSub: 'Выбери тему и режим — ИИ-ученик готов.',
      locked: 'Демо открывается после входа', lockedSub: 'Создай аккаунт за 10 секунд — и учи ИИ-ученика прямо в браузере.',
      demoNote: 'Демо-режим: аккаунт хранится только в этом браузере', back: 'На главную',
      peek: 'Не подглядываю!',
      errors: { invalid: 'Неверный email или пароль', exists: 'Такой email уже зарегистрирован', short: 'Пароль — минимум 6 символов', email: 'Проверь email', name: 'Введи имя', network: 'Сервер недоступен, попробуй позже' },
    },
    cta: {
      title: 'Научи ИИ — пойми сам',
      sub: 'Пять минут объяснения дают больше, чем час зубрёжки. Аккаунт создаётся за 10 секунд.',
      btn: 'Открыть демо',
    },
    steps: {
      title: 'Четыре шага к пониманию',
      sub: 'ИИ не подсказывает ответы. Он учится у тебя.',
      items: [
        ['Объясни', 'Расскажи тему голосом или текстом. ИИ-ученик задаёт наивные вопросы: «а почему так?»'],
        ['Поймай ошибку', 'ИИ пересказывает тему и прячет правдоподобные ошибки. Найди их — и получи очки.'],
        ['Увидь пробелы', 'Карта показывает, что ты понял, в чём сомневаешься и что стоит повторить.'],
        ['Ответь боту', 'В конце ИИ-ученик сам задаёт вопросы по теме — проверь, что всё усвоил.'],
      ],
    },
    demo: {
      title: 'Демо', topic: 'Тема:', teach: 'Научи меня', catch: 'Поймай ошибку',
      placeholder: 'Объясни тему своими словами…', mic: 'Говорить', send: 'Отправить',
      gaps: 'Карта пробелов', gapsSub: 'обновляется по ходу диалога',
      got: 'понял', doubt: 'сомневаюсь', none: 'ещё не разобрали',
      contentNote: 'Темы демо пока на русском',
      quiz: 'Ответь боту', step: 'Шаг', grade: 'класс', change: 'Сменить тему', listen: 'Озвучить',
      quizPlaceholder: 'Выбери вариант ответа выше 👆', done: 'пройдено',
    },
    land: {
      eyebrow: 'ИИ-ученик для школьников и студентов',
      title: ['Научи ИИ —', 'пойми сам'],
      facts: ['Объясняешь тему голосом или текстом', 'ИИ нарочно ошибается — ты ловишь', 'Карта пробелов покажет, что повторить'],
      try: 'Попробовать бесплатно',
      badge: 'Новое: живой голосовой разговор с роботом',
      trust: ['Математика и биология', '1–8 классы', 'Қазақша · Русский · English', 'Без готовых ответов'],
      live: ['Я не понял тему…', 'Ладно, давай я объясню! А потом проверю тебя.'],
      audTitle: 'Кому подойдёт ReTeach',
      aud: [
        ['Школьникам', 'Готовишься к СОР, СОЧ или ЕНТ и хочешь понять тему, а не зазубрить'],
        ['Студентам', 'Проверь перед экзаменом, сможешь ли объяснить материал сам'],
        ['Учителям', 'Тренажёр для класса: ученики учат ИИ, а не списывают у него'],
        ['Родителям', 'Видно, какие темы ребёнок понял, а какие стоит повторить'],
      ],
      stepsTitle: 'Как проходит занятие',
      featTitle: 'Почему ReTeach',
      statsTitle: 'ReTeach в цифрах',
      stats: [['12', 'эмоций у ИИ-ученика'], ['3', 'языка: қазақша, русский, English'], ['0', 'готовых ответов — только вопросы'], ['160', 'тем по математике и биологии с видеоуроками и тестами, 1–8 класс']],
      faqTitle: 'Частые вопросы',
      faq: [
        ['Это бесплатно?', 'Да. Создай аккаунт за 10 секунд и пользуйся демо.'],
        ['ИИ даёт готовые ответы?', 'Нет. Он задаёт вопросы и сам ошибается, а думать и объяснять приходится тебе.'],
        ['На каких языках работает?', 'Интерфейс — на казахском, русском и английском. Темы демо пока на русском.'],
        ['Сохраняется ли переписка?', 'Нет, диалог с ИИ-учеником не сохраняется.'],
        ['Нужно что-то устанавливать?', 'Нет, всё работает в браузере, в том числе на телефоне.'],
        ['Какие темы есть?', 'Математика и биология (окружающий мир) для 1–8 классов — по 4 темы на каждый класс. В конце каждой темы бот проверяет тебя вопросами.'],
      ],
      footer: 'Проект для ITFest 2026 · Astana IT University',
    },
    cat: {
      title: 'Темы 1–8 классов', sub: 'Математика и биология: выбери класс и тему — ИИ-ученик уже ждёт.',
      math: 'Математика', bio: 'Биология', all: 'Все', grade: 'класс', search: 'Найти тему…',
      random: 'Случайная тема', empty: 'Ничего не нашлось — попробуй другое слово', open: 'Открыть', current: 'Сейчас',
    },
    dash: {
      xp: 'Опыт', level: 'Уровень', streak: 'Дней подряд', topics: 'Тем на 3 звезды', toNext: 'до следующего уровня',
      achTitle: 'Достижения', stars: 'Звёзды: объяснил · поймал ошибку · ответил боту без ошибок', reset: 'Сбросить прогресс', resetAsk: 'Точно сбросить весь прогресс?',
      ach: [
        ['Первый урок', 'Объясни ИИ любую тему'],
        ['Ловкач', 'Поймай 5 ошибок'],
        ['Отличник', 'Ответь боту без единой ошибки'],
        ['Три дня подряд', 'Занимайся 3 дня подряд'],
        ['Юный биолог', 'Пройди 5 тем по биологии'],
        ['Лестница знаний', 'Пройди тему в каждом классе с 1 по 8'],
        ['Игроман', 'Сыграй в 3 разные игры'],
        ['Книгочей', 'Прочитай теорию 5 тем'],
      ],
    },
    app: {
      home: 'Главная', courses: 'Курсы', games: 'Игры', profile: 'Профиль', site: 'На сайт',
      continue: 'Продолжить', startFirst: 'Начни первый урок', goal: 'Цель дня', goalDone: 'Цель дня выполнена! 🎉', xpToday: 'XP сегодня',
      week: 'Активность за неделю', next: 'Следующий урок', bySubject: 'Прогресс по предметам', lessons: 'уроков', steps4: 'шага',
      allCourses: 'Все курсы', coursesSub: 'Выбери предмет и класс. Каждая тема — это теория, практика с роботом и игры.',
      courseOf: 'Курс', grade: 'класс', topicsN: 'тем',
      tabs: ['Теория', 'Практика с роботом', 'Игры'],
      readDone: 'Я прочитал — к практике', example: 'Разбор примера', remember: 'Запомни', nextSec: 'Далее', prevSec: 'Назад',
      chooseMode: 'Выбери режим тренировки с роботом',
      modes: [
        ['Научи меня', 'Объясни тему своими словами — робот задаёт вопросы'],
        ['Поймай ошибку', 'Робот пересказывает тему с ошибкой — найди её'],
        ['Ответь боту', 'Робот проверяет тебя вопросами по теме'],
      ],
      gamesTitle: 'Игры', gamesSub: 'Повторяй темы в игровом формате и зарабатывай XP.',
      play: 'Играть', best: 'Рекорд', again: 'Ещё раз', score: 'Очки', time: 'Время', lives: 'Жизни', result: 'Результат', exit: 'Выйти',
      scope: 'Вопросы', anyTopic: 'Из всех тем', thisTopic: 'По этой теме', earned: 'Получено',
      gamesList: {
        tf: ['Правда или ложь', 'Быстро решай: верно утверждение или нет. 60 секунд.'],
        match: ['Найди пару', 'Соедини вопросы с правильными ответами.'],
        blitz: ['Блиц-викторина', '10 вопросов, 3 жизни. Сколько продержишься?'],
        mental: ['Устный счёт', 'Решай примеры на скорость. 60 секунд.'],
      },
      profileTitle: 'Профиль', stats: 'Статистика', topicsDone: 'Тем пройдено', caught: 'Ошибок поймано', perfect: 'Идеальных квизов', gamesPlayed: 'Игр освоено',
      logout: 'Выйти из аккаунта', lang: 'Язык интерфейса',
      planTitle: 'Твой персональный план', planSub: 'Собран роботом по твоему классу, цели и диагностике', redo: 'Пройти знакомство заново', levelLbl: { start: 'Начинающий', mid: 'Уверенный', pro: 'Продвинутый' }, weakTag: 'пробел', voiceLbl: 'Голос робота', voiceOpts: ['Диктор', 'Дикторша', 'Браузер'], voiceTry: 'Послушать', voiceSample: 'Привет! Я Ретик. Так теперь звучит мой голос.',
    },
    voice: {
      btn: 'Поговорить голосом', btnSub: 'Живой разговор: объясни тему роботу вслух, а он ответит голосом',
      title: 'Живой разговор', start: 'Начать разговор', end: 'Завершить', mic: 'Говорить', interrupt: 'Перебить',
      type: 'Или напиши сообщение…', send: 'Отправить', you: 'Ты', bot: 'Ретик', covered: 'Объяснено',
      status: { idle: 'Нажми на микрофон', listening: 'Слушаю тебя…', thinking: 'Думаю…', speaking: 'Говорю…' },
      ai: 'ИИ Claude', demo: 'Демо-режим',
      hint: 'Говори, когда экран мерцает зелёным. Робота можно перебить в любой момент.',
      noMic: 'Этот браузер не распознаёт речь — пиши текстом. Голос лучше всего работает в Chrome и Edge.',
      denied: 'Нет доступа к микрофону. Разреши его в браузере или пиши текстом.',
      greet: 'Привет! Я Ретик. Сегодня ты учишь меня теме «{t}». Расскажи, с чего она начинается?',
      hello: 'Привет-привет! Рад тебя слышать. Давай про тему: что ты о ней знаешь?',
      short: ['Хм, я не совсем понял. Объяснишь подробнее, на примере?', 'Ой, слишком коротко для моих схем. Можно чуть подробнее?'],
      dunno: 'Ничего страшного, давай вместе. Подсказка: {h}',
      thanks: 'Пожалуйста! Ты отличный учитель.',
      praise: ['Ого, теперь понятно!', 'Класс, я понял!', 'Вот это объяснение!', 'Ага, у меня в схемах всё сошлось!'],
      done: 'Ура, ты объяснил мне всю тему! Спасибо, учитель! Можешь спросить меня что-нибудь, проверить.',
      bye: 'Пока! Было здорово учиться у тебя.',
    },
    why: {
      partner: ['ИИ — партнёр, а не шпаргалка', 'Большинство ИИ-сервисов отвечают за ученика. ReTeach делает наоборот: думать и объяснять приходится тебе, а ИИ помогает увидеть, где понимание проседает.'],
      langs: 'языка: казахский, русский, английский',
      zero: 'готовых ответов. ИИ только спрашивает и подсказывает',
      access: ['Доступно каждому', 'Голосовой ввод, крупный шрифт, работа в браузере на слабом интернете.'],
      ethics: ['Этично', 'Переписка не сохраняется, ИИ не делает задания за ученика.'],
    },
  },
  kz: {
    nav: { how: 'Қалай жұмыс істейді', demo: 'Байқап көру', why: 'Не үшін', start: 'Бастау' },
    hero: {
      badge: 'ITFest 2026 · Minds and Machines',
      title: 'ЖИ-ді үйрет —',
      words: ['өзің түсін', 'қатені тап', 'түсіндір'],
      desc: 'ReTeach — сұрақ қоятын және әдейі қателесетін ЖИ-оқушы. Оған тақырыпты түсіндір, қателерін тап — сонда материалды шынымен түсінесің.',
      cta: 'Демоны көру',
      how: 'Бұл қалай жұмыс істейді',
      hint: 'Теледидарды бас — ол эмоциясын ауыстырады',
      scroll: 'Төмен айналдыр',
      stats: ['ЖИ-оқушының эмоциясы', 'интерфейс тілі', 'дайын жауап'],
    },
    auth: {
      login: 'Кіру', register: 'Тіркелу', name: 'Аты', email: 'Email', password: 'Құпиясөз',
      submitLogin: 'Кіру', submitRegister: 'Аккаунт ашу',
      noAccount: 'Аккаунтың жоқ па?', haveAccount: 'Аккаунтың бар ма?',
      logout: 'Шығу', cabinet: 'Кабинет', signIn: 'Кіру', hello: 'Сәлем',
      welcomeTitle: 'Қайта оралуыңмен!', welcomeSub: 'ЖИ-оқушыны үйрету және ұпай жинау үшін кір.',
      joinTitle: 'Аккаунт аш', joinSub: 'Он секунд — және ЖИ-оқушы сенің түсіндірмеңді күтеді.',
      appSub: 'Тақырып пен режимді таңда — ЖИ-оқушы дайын.',
      locked: 'Демо кіргеннен кейін ашылады', lockedSub: '10 секундта аккаунт аш — және ЖИ-оқушыны браузерде үйрет.',
      demoNote: 'Демо-режим: аккаунт тек осы браузерде сақталады', back: 'Басты бетке',
      peek: 'Қарамаймын!',
      errors: { invalid: 'Email немесе құпиясөз қате', exists: 'Бұл email тіркелген', short: 'Құпиясөз — кемінде 6 таңба', email: 'Email-ді тексер', name: 'Атыңды жаз', network: 'Сервер қолжетімсіз, кейінірек көр' },
    },
    cta: {
      title: 'ЖИ-ді үйрет — өзің түсін',
      sub: 'Бес минут түсіндіру бір сағат жаттаудан артық. Аккаунт 10 секундта ашылады.',
      btn: 'Демоны ашу',
    },
    steps: {
      title: 'Түсінуге төрт қадам',
      sub: 'ЖИ жауап айтпайды. Ол сенен үйренеді.',
      items: [
        ['Түсіндір', 'Тақырыпты дауыспен не мәтінмен айт. ЖИ-оқушы аңғал сұрақтар қояды: «неге олай?»'],
        ['Қатені тап', 'ЖИ тақырыпты қайта айтып, сенімді көрінетін қателер жасырады. Оларды тап — ұпай ал.'],
        ['Олқылықты көр', 'Карта нені түсінгеніңді, неге күмәнданатыныңды және нені қайталау керегін көрсетеді.'],
        ['Ботқа жауап бер', 'Соңында ЖИ-оқушы тақырып бойынша өзі сұрақ қояды — бәрін меңгергеніңді тексер.'],
      ],
    },
    demo: {
      title: 'Демо', topic: 'Тақырып:', teach: 'Мені үйрет', catch: 'Қатені тап',
      placeholder: 'Тақырыпты өз сөзіңмен түсіндір…', mic: 'Сөйлеу', send: 'Жіберу',
      gaps: 'Олқылықтар картасы', gapsSub: 'диалог барысында жаңарады',
      got: 'түсіндім', doubt: 'күмәндімін', none: 'әлі талданбады',
      contentNote: 'Демо тақырыптары әзірге орыс тілінде',
      quiz: 'Ботқа жауап бер', step: 'Қадам', grade: 'сынып', change: 'Тақырыпты ауыстыру', listen: 'Дауыстап оқу',
      quizPlaceholder: 'Жоғарыдан жауап нұсқасын таңда 👆', done: 'өтті',
    },
    land: {
      eyebrow: 'Оқушылар мен студенттерге арналған ЖИ-оқушы',
      title: ['ЖИ-ді үйрет —', 'өзің түсін'],
      facts: ['Тақырыпты дауыспен не мәтінмен түсіндіресің', 'ЖИ әдейі қателеседі — сен табасың', 'Олқылықтар картасы нені қайталауды көрсетеді'],
      try: 'Тегін байқап көру',
      badge: 'Жаңа: роботпен тірі дауыстық әңгіме',
      trust: ['Математика және биология', '1–8 сыныптар', 'Қазақша · Русский · English', 'Дайын жауапсыз'],
      live: ['Тақырыпты түсінбедім…', 'Жарайды, түсіндірейін! Сосын сені тексеремін.'],
      audTitle: 'ReTeach кімге лайық',
      aud: [
        ['Оқушыларға', 'БЖБ, ТЖБ не ҰБТ-ға дайындалып, тақырыпты жаттамай түсінгің келсе'],
        ['Студенттерге', 'Емтихан алдында материалды өзің түсіндіре алатыныңды тексер'],
        ['Мұғалімдерге', 'Сыныпқа арналған тренажёр: оқушылар ЖИ-ден көшірмейді, оны үйретеді'],
        ['Ата-аналарға', 'Бала қай тақырыпты түсінгені, нені қайталау керегі көрінеді'],
      ],
      stepsTitle: 'Сабақ қалай өтеді',
      featTitle: 'Неге ReTeach',
      statsTitle: 'ReTeach сандармен',
      stats: [['12', 'ЖИ-оқушының эмоциясы'], ['3', 'тіл: қазақша, русский, English'], ['0', 'дайын жауап — тек сұрақтар'], ['160', 'математика мен биологиядан бейнесабақ пен тесті бар тақырып, 1–8 сынып']],
      faqTitle: 'Жиі қойылатын сұрақтар',
      faq: [
        ['Бұл тегін бе?', 'Иә. 10 секундта аккаунт ашып, демоны қолдана бер.'],
        ['ЖИ дайын жауап бере ме?', 'Жоқ. Ол сұрақ қояды және өзі қателеседі, ал ойлау мен түсіндіру — сенің ісің.'],
        ['Қай тілдерде жұмыс істейді?', 'Интерфейс қазақ, орыс және ағылшын тілдерінде. Демо тақырыптары әзірге орысша.'],
        ['Хат алмасу сақтала ма?', 'Жоқ, ЖИ-оқушымен диалог сақталмайды.'],
        ['Бірдеңе орнату керек пе?', 'Жоқ, бәрі браузерде, телефонда да жұмыс істейді.'],
        ['Қандай тақырыптар бар?', '1–8 сыныптарға арналған математика мен биология — әр сыныпқа 4 тақырыптан. Әр тақырыптың соңында бот сұрақтармен тексереді.'],
      ],
      footer: 'ITFest 2026 жобасы · Astana IT University',
    },
    cat: {
      title: '1–8 сынып тақырыптары', sub: 'Математика мен биология: сыныпты және тақырыпты таңда — ЖИ-оқушы күтіп тұр.',
      math: 'Математика', bio: 'Биология', all: 'Барлығы', grade: 'сынып', search: 'Тақырып іздеу…',
      random: 'Кездейсоқ тақырып', empty: 'Ештеңе табылмады — басқа сөзбен көр', open: 'Ашу', current: 'Қазір',
    },
    dash: {
      xp: 'Тәжірибе', level: 'Деңгей', streak: 'Қатарынан күн', topics: '3 жұлдызды тақырып', toNext: 'келесі деңгейге дейін',
      achTitle: 'Жетістіктер', stars: 'Жұлдыздар: түсіндірді · қатені тапты · ботқа қатесіз жауап берді', reset: 'Прогресті өшіру', resetAsk: 'Бүкіл прогресті өшіресің бе?',
      ach: [
        ['Алғашқы сабақ', 'ЖИ-ге кез келген тақырыпты түсіндір'],
        ['Епті', '5 қатені тап'],
        ['Үздік', 'Ботқа бір де қатесіз жауап бер'],
        ['Үш күн қатарынан', '3 күн қатарынан жаттық'],
        ['Жас биолог', 'Биологиядан 5 тақырып өт'],
        ['Білім баспалдағы', '1-ден 8-ге дейінгі әр сыныптан тақырып өт'],
        ['Ойыншы', '3 түрлі ойын ойна'],
        ['Кітапқұмар', '5 тақырыптың теориясын оқы'],
      ],
    },
    app: {
      home: 'Басты бет', courses: 'Курстар', games: 'Ойындар', profile: 'Профиль', site: 'Сайтқа',
      continue: 'Жалғастыру', startFirst: 'Алғашқы сабақты баста', goal: 'Күн мақсаты', goalDone: 'Күн мақсаты орындалды! 🎉', xpToday: 'Бүгінгі XP',
      week: 'Апталық белсенділік', next: 'Келесі сабақ', bySubject: 'Пәндер бойынша прогресс', lessons: 'сабақ', steps4: 'қадам',
      allCourses: 'Барлық курстар', coursesSub: 'Пән мен сыныпты таңда. Әр тақырып — теория, робот-пен жаттығу және ойындар.',
      courseOf: 'Курс', grade: 'сынып', topicsN: 'тақырып',
      tabs: ['Теория', 'Роботпен жаттығу', 'Ойындар'],
      readDone: 'Оқыдым — жаттығуға', example: 'Мысалды талдау', remember: 'Есте сақта', nextSec: 'Әрі қарай', prevSec: 'Артқа',
      chooseMode: 'Роботпен жаттығу режимін таңда',
      modes: [
        ['Мені үйрет', 'Тақырыпты өз сөзіңмен түсіндір — робот сұрақ қояды'],
        ['Қатені тап', 'Робот тақырыпты қатемен айтады — оны тап'],
        ['Ботқа жауап бер', 'Робот сені тақырып бойынша сұрақтармен тексереді'],
      ],
      gamesTitle: 'Ойындар', gamesSub: 'Тақырыптарды ойын түрінде қайтала және XP жина.',
      play: 'Ойнау', best: 'Рекорд', again: 'Тағы да', score: 'Ұпай', time: 'Уақыт', lives: 'Өмір', result: 'Нәтиже', exit: 'Шығу',
      scope: 'Сұрақтар', anyTopic: 'Барлық тақырыптан', thisTopic: 'Осы тақырып бойынша', earned: 'Алынды',
      gamesList: {
        tf: ['Шын ба, жалған ба', 'Тез шеш: тұжырым дұрыс па, жоқ па. 60 секунд.'],
        match: ['Жұбын тап', 'Сұрақтарды дұрыс жауаптарымен байланыстыр.'],
        blitz: ['Блиц-викторина', '10 сұрақ, 3 өмір. Қанша шыдайсың?'],
        mental: ['Ауызша есеп', 'Мысалдарды жылдамдыққа шеш. 60 секунд.'],
      },
      profileTitle: 'Профиль', stats: 'Статистика', topicsDone: 'Өтілген тақырып', caught: 'Табылған қате', perfect: 'Мінсіз квиз', gamesPlayed: 'Меңгерілген ойын',
      logout: 'Аккаунттан шығу', lang: 'Интерфейс тілі',
      planTitle: 'Сенің жеке жоспарың', planSub: 'Робот сыныбыңа, мақсатыңа және диагностикаға қарай құрды', redo: 'Танысуды қайта өту', levelLbl: { start: 'Бастаушы', mid: 'Сенімді', pro: 'Озық' }, weakTag: 'олқылық', voiceLbl: 'Робот дауысы', voiceOpts: ['Диктор (ер)', 'Диктор (әйел)', 'Браузер'], voiceTry: 'Тыңдау', voiceSample: 'Сәлем! Мен Ретикпін. Енді менің дауысым осылай естіледі.',
    },
    voice: {
      btn: 'Дауыспен сөйлесу', btnSub: 'Тірі әңгіме: тақырыпты роботқа дауыстап түсіндір, ол дауыспен жауап береді',
      title: 'Тірі әңгіме', start: 'Әңгімені бастау', end: 'Аяқтау', mic: 'Сөйлеу', interrupt: 'Бөлу',
      type: 'Немесе хабарлама жаз…', send: 'Жіберу', you: 'Сен', bot: 'Ретик', covered: 'Түсіндірілді',
      status: { idle: 'Микрофонды бас', listening: 'Тыңдап тұрмын…', thinking: 'Ойланып жатырмын…', speaking: 'Сөйлеп тұрмын…' },
      ai: 'ЖИ Claude', demo: 'Демо-режим',
      hint: 'Экран жасыл жыпылықтағанда сөйле. Роботты кез келген сәтте бөлуге болады.',
      noMic: 'Бұл браузер сөзді танымайды — мәтінмен жаз. Дауыс Chrome мен Edge-де жақсы жұмыс істейді.',
      denied: 'Микрофонға рұқсат жоқ. Браузерде рұқсат бер немесе мәтінмен жаз.',
      greet: 'Сәлем! Мен Ретикпін. Бүгін сен маған «{t}» тақырыбын үйретесің. Неден бастаймыз?',
      hello: 'Сәлем-сәлем! Сені естігеніме қуаныштымын. Тақырып туралы не білесің?',
      short: ['Хм, түсінбедім. Мысалмен толығырақ түсіндіресің бе?', 'Ой, тым қысқа. Сәл толығырақ айтшы?'],
      dunno: 'Ештеңе етпейді, бірге ойланайық. Кеңес: {h}',
      thanks: 'Оқасы жоқ! Сен керемет мұғалімсің.',
      praise: ['Ого, енді түсінікті!', 'Керемет, түсіндім!', 'Міне, түсіндіру деген осы!', 'Иә, схемаларымда бәрі сәйкес келді!'],
      done: 'Ура, сен маған бүкіл тақырыпты түсіндірдің! Рахмет, ұстаз! Енді мені тексеріп көр.',
      bye: 'Сау бол! Сенен үйрену керемет болды.',
    },
    why: {
      partner: ['ЖИ — серіктес, шпаргалка емес', 'Көп ЖИ-қызметтер оқушының орнына жауап береді. ReTeach керісінше: ойлау мен түсіндіру — сенің ісің, ал ЖИ түсінігің қай жерде әлсіз екенін көрсетеді.'],
      langs: 'тіл: қазақ, орыс, ағылшын',
      zero: 'дайын жауап. ЖИ тек сұрайды және бағыт береді',
      access: ['Барлығына қолжетімді', 'Дауыспен енгізу, ірі қаріп, әлсіз интернетте браузерде жұмыс.'],
      ethics: ['Әдепті', 'Хат алмасу сақталмайды, ЖИ тапсырманы оқушының орнына орындамайды.'],
    },
  },
  en: {
    nav: { how: 'How it works', demo: 'Try it', why: 'Why', start: 'Start' },
    hero: {
      badge: 'ITFest 2026 · Minds and Machines',
      title: 'Teach the AI —',
      words: ['understand it', 'catch the mistake', 'explain'],
      desc: 'ReTeach is an AI student that asks questions and makes mistakes on purpose. Explain a topic to it and catch its errors — that is how you truly understand the material.',
      cta: 'Try the demo',
      how: 'How it works',
      hint: 'Click the TV to change its mood',
      scroll: 'Scroll down',
      stats: ['AI student emotions', 'interface languages', 'ready-made answers'],
    },
    auth: {
      login: 'Sign in', register: 'Sign up', name: 'Name', email: 'Email', password: 'Password',
      submitLogin: 'Sign in', submitRegister: 'Create account',
      noAccount: 'No account yet?', haveAccount: 'Already have an account?',
      logout: 'Log out', cabinet: 'Dashboard', signIn: 'Sign in', hello: 'Hello',
      welcomeTitle: 'Welcome back!', welcomeSub: 'Sign in to teach the AI student and earn points.',
      joinTitle: 'Create an account', joinSub: 'Ten seconds — and the AI student is waiting for your explanations.',
      appSub: 'Pick a topic and a mode — the AI student is ready.',
      locked: 'The demo opens after sign-in', lockedSub: 'Create an account in 10 seconds and teach the AI student right in your browser.',
      demoNote: 'Demo mode: the account is stored only in this browser', back: 'Home',
      peek: 'Not peeking!',
      errors: { invalid: 'Wrong email or password', exists: 'This email is already registered', short: 'Password must be at least 6 characters', email: 'Check your email', name: 'Enter your name', network: 'Server unavailable, try later' },
    },
    cta: {
      title: 'Teach the AI — understand it yourself',
      sub: 'Five minutes of explaining beats an hour of cramming. An account takes 10 seconds.',
      btn: 'Open the demo',
    },
    steps: {
      title: 'Four steps to understanding',
      sub: 'The AI never gives answers. It learns from you.',
      items: [
        ['Explain', 'Tell the topic by voice or text. The AI student asks naive questions: “but why?”'],
        ['Catch the mistake', 'The AI retells the topic and hides plausible mistakes. Find them to earn points.'],
        ['See the gaps', 'The map shows what you understand, what you doubt and what to review.'],
        ['Answer the bot', 'At the end the AI student quizzes you on the topic — check that it really stuck.'],
      ],
    },
    demo: {
      title: 'Demo', topic: 'Topic:', teach: 'Teach me', catch: 'Catch the mistake',
      placeholder: 'Explain the topic in your own words…', mic: 'Speak', send: 'Send',
      gaps: 'Gap map', gapsSub: 'updates as you talk',
      got: 'got it', doubt: 'not sure', none: 'not covered yet',
      contentNote: 'Demo topics are in Russian for now',
      quiz: 'Answer the bot', step: 'Step', grade: 'grade', change: 'Change topic', listen: 'Read aloud',
      quizPlaceholder: 'Pick an answer above 👆', done: 'done',
    },
    land: {
      eyebrow: 'An AI student for school and university learners',
      title: ['Teach the AI —', 'understand it'],
      facts: ['Explain a topic by voice or text', 'The AI makes mistakes on purpose — you catch them', 'The gap map shows what to review'],
      try: 'Try it free',
      badge: 'New: live voice conversation with the robot',
      trust: ['Math and biology', 'Grades 1–8', 'Қазақша · Русский · English', 'No ready-made answers'],
      live: ['I don’t get this topic…', 'Okay, let me explain! Then I’ll check you.'],
      audTitle: 'Who ReTeach is for',
      aud: [
        ['School students', 'Preparing for tests or the UNT and want to understand, not cram'],
        ['University students', 'Check before an exam whether you can explain the material yourself'],
        ['Teachers', 'A class trainer where students teach the AI instead of copying from it'],
        ['Parents', 'See which topics your child understands and which need review'],
      ],
      stepsTitle: 'How a session works',
      featTitle: 'Why ReTeach',
      statsTitle: 'ReTeach in numbers',
      stats: [['12', 'AI student emotions'], ['3', 'languages: қазақша, русский, English'], ['0', 'ready-made answers — only questions'], ['160', 'math and biology topics with video lessons and tests, grades 1–8']],
      faqTitle: 'FAQ',
      faq: [
        ['Is it free?', 'Yes. Create an account in 10 seconds and use the demo.'],
        ['Does the AI give ready answers?', 'No. It asks questions and makes mistakes, so the thinking and explaining is up to you.'],
        ['Which languages are supported?', 'The interface is in Kazakh, Russian and English. Demo topics are in Russian for now.'],
        ['Are chats stored?', 'No, the conversation with the AI student is not saved.'],
        ['Do I need to install anything?', 'No, everything runs in the browser, including on phones.'],
        ['Which topics are there?', 'Math and biology (science) for grades 1–8, four topics per grade. At the end of each topic the bot quizzes you.'],
      ],
      footer: 'Project for ITFest 2026 · Astana IT University',
    },
    cat: {
      title: 'Topics for grades 1–8', sub: 'Math and biology: pick a grade and a topic — the AI student is waiting.',
      math: 'Math', bio: 'Biology', all: 'All', grade: 'grade', search: 'Find a topic…',
      random: 'Random topic', empty: 'Nothing found — try another word', open: 'Open', current: 'Now',
    },
    dash: {
      xp: 'XP', level: 'Level', streak: 'Day streak', topics: '3-star topics', toNext: 'to the next level',
      achTitle: 'Achievements', stars: 'Stars: explained · caught the mistake · aced the quiz', reset: 'Reset progress', resetAsk: 'Reset all progress?',
      ach: [
        ['First lesson', 'Explain any topic to the AI'],
        ['Sharp eye', 'Catch 5 mistakes'],
        ['Top marks', 'Answer the bot with no mistakes'],
        ['Three in a row', 'Practice 3 days in a row'],
        ['Young biologist', 'Finish 5 biology topics'],
        ['Knowledge ladder', 'Finish a topic in every grade from 1 to 8'],
        ['Gamer', 'Play 3 different games'],
        ['Bookworm', 'Read the theory of 5 topics'],
      ],
    },
    app: {
      home: 'Home', courses: 'Courses', games: 'Games', profile: 'Profile', site: 'Website',
      continue: 'Continue', startFirst: 'Start your first lesson', goal: 'Daily goal', goalDone: 'Daily goal reached! 🎉', xpToday: 'XP today',
      week: 'This week', next: 'Next lesson', bySubject: 'Progress by subject', lessons: 'lessons', steps4: 'steps',
      allCourses: 'All courses', coursesSub: 'Pick a subject and a grade. Every topic has theory, practice with the robot and games.',
      courseOf: 'Course', grade: 'grade', topicsN: 'topics',
      tabs: ['Theory', 'Practice with the robot', 'Games'],
      readDone: 'Done reading — to practice', example: 'Worked example', remember: 'Remember', nextSec: 'Next', prevSec: 'Back',
      chooseMode: 'Choose how to practice with the robot',
      modes: [
        ['Teach me', 'Explain the topic in your own words — the robot asks questions'],
        ['Catch the mistake', 'The robot retells the topic with a mistake — find it'],
        ['Answer the bot', 'The robot quizzes you on the topic'],
      ],
      gamesTitle: 'Games', gamesSub: 'Review topics through games and earn XP.',
      play: 'Play', best: 'Best', again: 'Play again', score: 'Score', time: 'Time', lives: 'Lives', result: 'Result', exit: 'Exit',
      scope: 'Questions', anyTopic: 'All topics', thisTopic: 'This topic', earned: 'Earned',
      gamesList: {
        tf: ['True or false', 'Decide fast whether the statement is right. 60 seconds.'],
        match: ['Match the pairs', 'Connect questions with their correct answers.'],
        blitz: ['Blitz quiz', '10 questions, 3 lives. How far can you go?'],
        mental: ['Mental math', 'Solve as many problems as you can. 60 seconds.'],
      },
      profileTitle: 'Profile', stats: 'Stats', topicsDone: 'Topics finished', caught: 'Mistakes caught', perfect: 'Perfect quizzes', gamesPlayed: 'Games played',
      logout: 'Sign out', lang: 'Interface language',
      planTitle: 'Your personal plan', planSub: 'Built by the robot from your grade, goal and diagnostic', redo: 'Redo the intro', levelLbl: { start: 'Beginner', mid: 'Confident', pro: 'Advanced' }, weakTag: 'gap', voiceLbl: 'Robot voice', voiceOpts: ['Male narrator', 'Female narrator', 'Browser'], voiceTry: 'Listen', voiceSample: 'Hi! I am Retik. This is how my voice sounds now.',
    },
    voice: {
      btn: 'Talk by voice', btnSub: 'Live conversation: explain the topic out loud and the robot answers by voice',
      title: 'Live conversation', start: 'Start talking', end: 'End', mic: 'Speak', interrupt: 'Interrupt',
      type: 'Or type a message…', send: 'Send', you: 'You', bot: 'Retik', covered: 'Explained',
      status: { idle: 'Tap the microphone', listening: 'Listening…', thinking: 'Thinking…', speaking: 'Speaking…' },
      ai: 'Claude AI', demo: 'Demo mode',
      hint: 'Speak when the screen glows green. You can interrupt the robot any time.',
      noMic: 'This browser can\'t recognise speech — type instead. Voice works best in Chrome and Edge.',
      denied: 'No microphone access. Allow it in the browser or type instead.',
      greet: 'Hi! I\'m Retik. Today you\'re teaching me «{t}». Where does it start?',
      hello: 'Hey there! Great to hear you. So, what do you know about the topic?',
      short: ['Hmm, I didn\'t quite get it. Can you explain with an example?', 'Oops, that\'s too short for my circuits. A bit more detail?'],
      dunno: 'No worries, let\'s figure it out together. Hint: {h}',
      thanks: 'You\'re welcome! You\'re a great teacher.',
      praise: ['Wow, now it makes sense!', 'Cool, I got it!', 'What an explanation!', 'Aha, my circuits all line up now!'],
      done: 'Hooray, you explained the whole topic! Thanks, teacher! Now you can quiz me.',
      bye: 'Bye! It was great learning from you.',
    },
    why: {
      partner: ['AI as a partner, not a cheat sheet', 'Most AI services answer for the student. ReTeach does the opposite: you do the thinking and explaining, and the AI shows where your understanding is weak.'],
      langs: 'languages: Kazakh, Russian, English',
      zero: 'ready-made answers. The AI only asks and nudges',
      access: ['Accessible to everyone', 'Voice input, large type, works in the browser on slow internet.'],
      ethics: ['Ethical', 'Chats are not stored, and the AI never does the homework for the student.'],
    },
  },
}

export type Dict = (typeof dict)['ru']

const LangCtx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: Dict }>({
  lang: 'ru',
  setLang: () => {},
  t: dict.ru,
})

const LANG_KEY = 'reteach-lang'

/** Стартовый язык: сохранённый выбор → язык браузера → русский */
function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY)
    if (saved === 'ru' || saved === 'kz' || saved === 'en') return saved
  } catch { /* localStorage недоступен */ }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : '').toLowerCase()
  if (nav.startsWith('kk')) return 'kz'
  if (nav.startsWith('en')) return 'en'
  return 'ru'
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const l = initialLang()
    applyContentLang(l)
    document.documentElement.lang = l === 'kz' ? 'kk' : l
    return l
  })
  const setLang = useCallback((l: Lang) => {
    // Сначала меняем текст тем, потом перерисовываем интерфейс
    applyContentLang(l)
    try { localStorage.setItem(LANG_KEY, l) } catch { /* ничего */ }
    document.documentElement.lang = l === 'kz' ? 'kk' : l
    setLangState(l)
  }, [])
  return <LangCtx.Provider value={{ lang, setLang, t: dict[lang] }}>{children}</LangCtx.Provider>
}

export const useLang = () => useContext(LangCtx)
