// Реплики робота в уроке-чате (useReTeach) и демо-ответы ИИ (api.ts) на трёх языках.
// {t} — название темы, {n}/{total} — числа, {a} — правильный ответ, {x} — пояснение.
import type { Lang } from '@/lib/i18n'

export const CHAT: Record<Lang, {
  hi: string; catchIntro: string; quizIntro: string; learned: string; netErr: string; myTurn: string
  tapSentence: string; pickOption: string
  right: string; wrong: string; perfect: string; good: string; vague: string; caught: string; correctSentence: string
}> = {
  ru: {
    hi: 'Привет! Я ученик ReTeach 📺 Я ничего не знаю про тему «{t}». Объяснишь?',
    catchIntro: 'Я пересказал тему, но где-то ошибся. Нажми на неверное предложение 👇',
    quizIntro: 'Теперь я задаю вопросы по теме «{t}» — посмотрим, что ты запомнил! Вопросов {n}.',
    learned: 'Ура, теперь я понял всю тему! Спасибо 💚 Давай проверим, внимательный ли ты: я перескажу тему с ошибкой.',
    netErr: 'Ой, связь с сервером потерялась. Попробуй ещё раз.',
    myTurn: 'А теперь моя очередь спрашивать! Готов ответить на 3 вопроса? 🎤',
    tapSentence: 'В этом режиме нажми на предложение с ошибкой 👆',
    pickOption: 'Выбери один из вариантов ответа под вопросом 👆',
    right: 'Верно! {x}',
    wrong: 'Хм, не совсем. Правильный ответ: «{a}». {x}',
    perfect: 'Итог: {n} из {total}. Идеально! Тема «{t}» пройдена на отлично 🏆',
    good: 'Итог: {n} из {total}. Неплохо! Повтори тему и попробуй ещё раз — за ответы без ошибок дам третью звезду ⭐',
    vague: 'Хм, я не очень понял 😵 Можешь объяснить подробнее, на примере?',
    caught: 'Точно, поймал! {x}',
    correctSentence: 'Это предложение верное 😉 {x}',
  },
  kz: {
    hi: 'Сәлем! Мен ReTeach оқушысымын 📺 «{t}» тақырыбы туралы ештеңе білмеймін. Түсіндіріп бересің бе?',
    catchIntro: 'Мен тақырыпты айтып бердім, бірақ бір жерде қателестім. Қате сөйлемді бас 👇',
    quizIntro: 'Енді «{t}» тақырыбы бойынша мен сұрақ қоямын — не есте қалғанын көрейік! Сұрақ саны: {n}.',
    learned: 'Жасасын, енді бүкіл тақырыпты түсіндім! Рақмет 💚 Енді зейініңді тексерейік: тақырыпты қатемен айтып беремін.',
    netErr: 'Ой, сервермен байланыс үзілді. Қайта көріп көр.',
    myTurn: 'Енді сұрақ қою кезегі менде! 3 сұраққа жауап беруге дайынсың ба? 🎤',
    tapSentence: 'Бұл режимде қатесі бар сөйлемді бас 👆',
    pickOption: 'Сұрақтың астындағы жауаптардың бірін таңда 👆',
    right: 'Дұрыс! {x}',
    wrong: 'Хм, онша емес. Дұрыс жауап: «{a}». {x}',
    perfect: 'Нәтиже: {total} сұрақтың {n}-і дұрыс. Керемет! «{t}» тақырыбы өте жақсы меңгерілді 🏆',
    good: 'Нәтиже: {total} сұрақтың {n}-і дұрыс. Жаман емес! Тақырыпты қайталап, тағы көр — қатесіз жауапқа үшінші жұлдыз беремін ⭐',
    vague: 'Хм, онша түсінбедім 😵 Мысалмен толығырақ түсіндіре аласың ба?',
    caught: 'Дәл таптың! {x}',
    correctSentence: 'Бұл сөйлем дұрыс 😉 {x}',
  },
  en: {
    hi: 'Hello! I\'m a ReTeach student 📺 I know nothing about “{t}”. Can you explain it to me?',
    catchIntro: 'I retold the topic, but I made a mistake somewhere. Tap the wrong sentence 👇',
    quizIntro: 'Now I\'ll ask you questions about “{t}” — let\'s see what you remember! {n} questions.',
    learned: 'Hooray, now I understand the whole topic! Thank you 💚 Let\'s check how attentive you are: I\'ll retell it with a mistake.',
    netErr: 'Oops, lost connection to the server. Please try again.',
    myTurn: 'Now it\'s my turn to ask! Ready for 3 questions? 🎤',
    tapSentence: 'In this mode, tap the sentence with the mistake 👆',
    pickOption: 'Pick one of the answers under the question 👆',
    right: 'Correct! {x}',
    wrong: 'Hmm, not quite. The right answer is “{a}”. {x}',
    perfect: 'Result: {n} of {total}. Perfect! You aced “{t}” 🏆',
    good: 'Result: {n} of {total}. Not bad! Review the topic and try again — a perfect score earns the third star ⭐',
    vague: 'Hmm, I didn\'t quite get it 😵 Can you explain in more detail, with an example?',
    caught: 'Got it, well spotted! {x}',
    correctSentence: 'That sentence is correct 😉 {x}',
  },
}

/** Подставить значения в шаблон */
export const fillChat = (s: string, v: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''))

/** Реплики на нужном языке (неизвестный код — русский) */
export const chatText = (lang: string) => CHAT[(lang as Lang) in CHAT ? (lang as Lang) : 'ru']
