// Выгружает русские темы и теорию в JSON — исходник для перевода
import { writeFileSync } from 'node:fs'
import { TOPIC_LIST } from '../src/data/topics'
import { THEORY } from '../src/data/theory'
const out = TOPIC_LIST.map((t) => ({ id: t.id, topic: t, theory: THEORY[t.id] }))
writeFileSync(process.argv[2], JSON.stringify(out, null, 1))
console.log('topics:', out.length)
