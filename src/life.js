// Життя міста: потреби, рішення, розмови, робота, гості. Кожен житель сам обирає справу з найвищою оцінкою.
import * as K from './kit.js';
import * as P from './people.js';
import * as N from './nav.js';
import * as TR from './traffic.js';
import {CAST, ME, NEW, NAMES, TRAITS, JOBS, TH, CHAT} from './cast.js';
import {PL, STROLL, REPAIR, EDGES, STOP, homeSpots, sp} from './places.js';
import {carousel} from './winter.js';
const {clamp, TAU} = K, rnd = (a, b) => a + Math.random() * (b - a), one = a => a[Math.floor(Math.random() * a.length)], yes = k => Math.random() < k;
export {rnd, one, yes};
export const HOUR = 30; // секунд на годину у швидкому часі; справи завжди тривають у цьому темпі
export const S = {t: 9, day: 1, real: false, winter: true, wet: 0, folk: [], me: null, news: [], rel: {}, tick: 0, onNews: null, guests: 64, clip: 0};
const DAYS = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', 'п’ятниця', 'субота'];
export const hhmm = (t = S.t) => String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor(t % 1 * 60)).padStart(2, '0');
export const tell = (s, who) => { S.news = [{s, t: hhmm()}, ...S.news.filter(x => x.s !== s)].slice(0, 24); S.onNews?.(s, who); };
export const say = (p, s, left = 3.4) => { p.say = {s, left}; };
export const note = (p, s) => { if (p.guest) return; (p.log ||= []).unshift({s, t: hhmm(), d: S.day}); p.log.length = Math.min(p.log.length, 14); };

/* ================= Справи ================= */
const A = (going, doing, o) => ({going, doing, dur: 1, want: {}, gain: {}, base: 0, ...o});
export const ACT = {
  sleep: A('іде спати', 'спить', {dur: 7.5, gain: {rest: 13}, verb: 'Лягти спати', past: 'виспався|виспалася'}),
  eat: A('іде їсти додому', 'їсть удома', {dur: .7, want: {food: 1.45}, gain: {food: 75}, base: .02, verb: 'Поїсти', cost: 2, past: 'поїв удома|поїла вдома', carry: 'mug'}),
  cook: A('іде готувати', 'готує', {dur: .5, gain: {fun: 14}, verb: 'Приготувати їжу'}),
  tv: A('іде додому', 'відпочиває вдома', {dur: 1, want: {fun: .5, rest: .25}, gain: {fun: 24, rest: 5}, base: .06, verb: 'Сісти на диван', past: 'відпочив удома|відпочила вдома'}),
  home: A('іде додому', 'порається вдома', {dur: .5, want: {rest: .15}, gain: {rest: 4, fun: 10}, base: .06, verb: 'Повозитися по дому'}),
  work: A('іде працювати', 'працює', {dur: 2, gain: {money: 11, rest: -2, fun: -4}, pay: 14, verb: 'Працювати', past: 'попрацював|попрацювала'}),
  cafe: A('іде до «Зерна»', 'у кав’ярні «Зерно»', {dur: 1, h: [7.5, 22], want: {food: .55, talk: .75, fun: .25}, gain: {food: 30, talk: 24, fun: 12}, cost: 4, pre: {spots: 'order', dur: .1, doing: 'замовляє каву'}, carry: 'cup', verb: 'Сісти з кавою', rush: [[8, 10], [12.5, 14], [17.5, 20]], past: 'посидів у «Зерні»|посиділа в «Зерні»', pair: 1}),
  kiosk: A('іде по каву в «Обрій»', 'купує каву з собою', {dur: .15, h: [8.5, 21.5], want: {rest: .5, food: .3}, gain: {rest: 30, food: 40, fun: 20}, cost: 3, keep: 'cup', verb: 'Взяти каву з собою', past: 'взяв каву з собою|взяла каву з собою'}),
  foodcourt: A('іде на фудкорт', 'їсть на фудкорті', {dur: .8, h: [10, 21.5], want: {food: 1.3, talk: .2}, gain: {food: 78, talk: 8}, cost: 9, pre: {spots: 'fcOrder', dur: .12, doing: 'обирає, що з’їсти'}, carry: 'bun', verb: 'Поїсти тут', rush: [[12, 14.5], [18, 20]], past: 'поїв на фудкорті|поїла на фудкорті', pair: 1}),
  ramen: A('іде по рамен', 'їсть рамен', {dur: .7, h: [11, 22], want: {food: 1.2}, gain: {food: 85, fun: 10}, cost: 8, verb: 'Поїсти рамену', past: 'з’їв рамен|з’їла рамен'}),
  bakery: A('іде до пекарні Марка', 'у пекарні', {dur: .2, h: [6.5, 19], want: {food: 1}, gain: {food: 190, fun: 20}, cost: 3, keep: 'bun', verb: 'Купити булочку', rush: [[6.5, 9]], past: 'купив свіжу булку|купила свіжу булку'}),
  market: A('іде до «Кошика»', 'вибирає продукти', {dur: .22, h: [7, 23], want: {food: .6}, base: .06, gain: {food: 24}, cost: 12, hops: 3, post: {spots: 'till', dur: .1, doing: 'на касі'}, keep: 'bag', verb: 'Вибрати продукти', past: 'сходив по продукти|сходила по продукти'}),
  stalls: A('іде на базарчик', 'на базарчику', {dur: .3, h: [8, 18], out: 1, want: {food: .5, talk: .2}, gain: {food: 40, talk: 20}, cost: 6, keep: 'bag', verb: 'Купити фруктів', past: 'купив мандаринів|купила мандаринів'}),
  fashion: A('іде до «Моди»', 'приміряє одяг', {dur: .3, h: [10, 21], want: {fun: .6}, gain: {fun: 45}, cost: 25, hops: 2, keep: 'bag', verb: 'Глянути одяг', past: 'щось собі купив|щось собі купила'}),
  gadgets: A('іде глянути техніку', 'розглядає техніку', {dur: .5, h: [10, 21], want: {fun: .62}, gain: {fun: 42}, hops: 2, verb: 'Роздивитися техніку', past: 'роздивлявся техніку|роздивлялася техніку'}),
  books: A('іде до книгарні', 'читає в книгарні', {dur: .8, h: [10, 21], want: {fun: .62, rest: .15}, gain: {fun: 34, rest: 6}, verb: 'Погортати книжки', past: 'читав у книгарні|читала в книгарні'}),
  shopin: A('іде по крамницях', 'у крамниці', {dur: .3, h: [9.5, 21], want: {fun: .5}, base: .03, gain: {fun: 34}, cost: 10, keep: 'bag', verb: 'Зайти й глянути', past: 'пройшовся крамницями|пройшлася крамницями'}),
  window: A('іде роздивитися вітрини', 'дивиться на вітрину', {dur: .15, h: [8, 22], want: {fun: .45}, gain: {fun: 30}, verb: 'Роздивитися вітрину'}),
  hall: A('іде погуляти в «Обрій»', 'дивиться згори на залу', {dur: .4, h: [9, 22], want: {fun: .5, talk: .25}, gain: {fun: 28, talk: 12}, pose: 'stand', verb: 'Постояти біля поруччя'}),
  mallBench: A('іде посидіти в «Обрії»', 'сидить у залі «Обрію»', {dur: .5, h: [9, 22], want: {rest: .4, talk: .2}, gain: {rest: 14, talk: 10}, verb: 'Сісти'}),
  plaza: A('іде до ялинки в «Обрій»', 'стоїть у залі «Обрію»', {dur: .4, h: [9, 22], want: {talk: .85}, gain: {talk: 26, fun: 14}, verb: 'Постояти тут'}),
  cinema: A('іде в кіно', 'дивиться кіно', {dur: 1.8, h: [12, 23], want: {fun: .78}, gain: {fun: 32, rest: 3}, cost: 9, verb: 'Дивитися кіно', rush: [[17.5, 21.5]], past: 'сходив у кіно|сходила в кіно', pair: 1}),
  gym: A('іде до спортзалу', 'тренується', {dur: .8, h: [6.5, 22], want: {fun: .6}, base: .02, gain: {fun: 36, rest: -5}, cost: 5, verb: 'Потренуватися', past: 'потренувався|потренувалася'}),
  bench: A('іде посидіти надворі', 'сидить на лавці', {dur: .6, h: [6, 22.5], out: 1, want: {rest: .45, fun: .35}, gain: {rest: 12, fun: 18, talk: 6}, verb: 'Сісти на лавку', pair: 1, past: 'посидів на лавці|посиділа на лавці'}),
  pond: A('іде до ставка', 'стоїть біля ставка', {dur: .4, h: [6, 22], out: 1, want: {fun: .6, rest: .2}, gain: {fun: 34, rest: 8}, verb: 'Подивитися на ставок'}),
  skate: A('іде на ковзанку', 'катається на ковзанах', {dur: .9, h: [9, 22], out: 1, want: {fun: .72}, gain: {fun: 44, rest: -4}, cost: 4, verb: 'Кататися на ковзанах', past: 'катався на ковзанах|каталася на ковзанах', pair: 1}),
  carousel: A('іде на карусель', 'катається на каруселі', {dur: .5, h: [10, 21.5], out: 1, want: {fun: .75}, gain: {fun: 70}, cost: 3, verb: 'Покататися на каруселі', past: 'катався на каруселі|каталася на каруселі'}),
  fair: A('іде на ярмарок', 'п’є гаряче на ярмарку', {dur: .5, h: [10, 21.5], out: 1, want: {food: .5, talk: .6, fun: .3}, base: .08, gain: {food: 50, talk: 34, fun: 20}, cost: 5, verb: 'Взяти гаряче питво', past: 'грівся на ярмарку|грілася на ярмарку', pair: 1}),
  tree: A('іде фотографуватися', 'фотографує', {dur: .15, h: [8, 23], out: 1, want: {fun: .5}, gain: {fun: 60}, verb: 'Сфотографувати', past: 'зробив гарне фото|зробила гарне фото'}),
  playground: A('іде на майданчик', 'грається на майданчику', {dur: .6, h: [8, 20.5], out: 1, kid: 1, want: {fun: 1}, gain: {fun: 50, talk: 20}, verb: 'Погратися'}),
  snowball: A('іде грати в сніжки', 'грає в сніжки', {dur: .35, h: [8, 21.5], out: 1, want: {fun: .75}, gain: {fun: 80, talk: 30}, verb: 'Кидати сніжки', past: 'грав у сніжки|грала в сніжки', pair: 1}),
  play: A('іде на баскетбол', 'грає в баскетбол', {dur: .7, h: [9, 21], out: 1, want: {fun: .85}, gain: {fun: 50, talk: 20}, verb: 'Пограти в баскетбол', past: 'грав у баскетбол|грала в баскетбол'}),
  stroll: A('гуляє містом', 'гуляє містом', {dur: .04, h: [6, 23.5], out: 1, want: {fun: .55, talk: .3}, base: .05, gain: {fun: 120, talk: 60}, hops: 4, past: 'гуляв містом|гуляла містом'}),
  jog: A('бігає', 'бігає', {dur: .02, h: [6, 21], out: 1, want: {fun: .5}, base: -.12, gain: {fun: 160}, hops: 6, run: 1, past: 'пробігся містом|пробіглася містом'}),
  library: A('іде до бібліотеки', 'у бібліотеці', {dur: 1.2, h: [9, 19], want: {fun: .5, rest: .2}, gain: {fun: 30, rest: 8}, keep: 'book', verb: 'Зайти до бібліотеки', past: 'посидів у бібліотеці|посиділа в бібліотеці'}),
  music: A('іде до «Музики»', 'слухає платівки', {dur: .7, h: [10, 21], want: {fun: .62}, gain: {fun: 45}, verb: 'Послухати платівки', past: 'слухав платівки|слухала платівки'}),
  bikes: A('іде до «Вело»', 'у велокрамниці', {dur: .4, h: [9, 19], want: {fun: .4}, gain: {fun: 40}, verb: 'Зайти до «Вело»'}),
  wash: A('іде до пральні', 'у пральні', {dur: .6, h: [7, 22], base: .02, want: {rest: .1}, gain: {rest: 8, talk: 10}, verb: 'Зайти до пральні', past: 'виправ усе на світі|випрала все на світі'}),
  flowers: A('іде по квіти', 'вибирає квіти', {dur: .25, h: [8, 20], want: {fun: .4}, gain: {fun: 50}, cost: 8, verb: 'Зайти до «Квітів»', past: 'купив квіти|купила квіти'}),
  dance: A('іде на танці', 'на танцях', {dur: .8, h: [10, 21], want: {fun: .6}, gain: {fun: 46, rest: -4}, cost: 4, verb: 'Потанцювати', past: 'був на танцях|була на танцях', pair: 1}),
  bakerySeat: A('іде до пекарні посидіти', 'їсть булочку в пекарні', {dur: .5, h: [7, 19], want: {food: .8, talk: .3}, gain: {food: 60, talk: 16}, cost: 5, carry: 'bun', verb: 'З’їсти булочку тут', pair: 1}),
  office: A('іде до офісу', 'працює в офісі', {dur: 2.4, h: [8.5, 18], guest: 1, base: .62, gain: {money: 20, fun: -4}, verb: 'Сісти за вільний стіл'}),
  clinic: A('іде до клініки', 'чекає в клініці', {dur: .5, h: [8.5, 17.5], want: {rest: .18}, base: .03, gain: {rest: 12}, verb: 'Посидіти в клініці'}),
  visit: A('іде в гості', 'у гостях', {dur: 1, want: {}, gain: {talk: 40, fun: 26}}), look: A('біжить подивитися', 'дивиться, що сталося', {dur: .5, gain: {fun: 30, talk: 14}}), party: A('іде на свято', 'танцює', {dur: 1.4, gain: {fun: 50, talk: 40}, verb: 'Танцювати'}), follow: A('іде разом', 'гуляє з тобою', {dur: 99, gain: {fun: 20, talk: 30}}),
  leave: A('іде додому', 'іде додому', {dur: .01}), task: A('іде виконувати завдання', 'виконує завдання', {dur: 9, gain: {fun: 6}}), chase: A('шукає', 'шукає', {dur: .02})
};
/* ================= Робота ================= */
const WORK = {marko: {h: [6, 14], at: ['bakeryWork', 'bakeryWork', 'bakeryWork', 'sweep'], as: 'пече хліб'}, olia: {h: [8, 15], tour: 'letter', as: 'розносить листи'}, ivan: {h: [8, 17], fix: 1, as: 'лагодить'}, sofia: {h: [11.5, 18], at: ['easel'], as: 'малює ставок'}, nazar: {h: [7, 20], at: ['barista'], as: 'варить каву'}, liia: {h: [8, 14.5], at: ['schoolWork'], as: 'веде урок'}, vira: {h: [9, 20], at: ['tillWork'], as: 'на касі'}, danylo: {h: [8, 18], at: ['gymWork'], as: 'тренує'}, marta: {h: [9, 17.5], desk: 0, as: 'малює макет у «Студії»'}, andrii: {h: [12, 22.5], desk: 3, as: 'пише код у «Студії»'}, yurko: {h: [10, 20.5], tour: 'box', as: 'розвозить замовлення'}, katia: {h: [10, 20], at: ['fashionWork'], as: 'допомагає з розміром'}, ostap: {h: [10, 20], at: ['booksWork'], as: 'радить книжки'}, taras: {h: [12, 20], at: ['busk'], as: 'грає на гітарі'}, hanna: {h: [8, 17], at: ['flowersWork'], as: 'складає букети'}, stepan: {h: [8, 18], at: ['dutyWork'], as: 'чергує'}, nina: {h: [9, 18], at: ['libraryWork'], as: 'впорядковує книжки'}, zoia: {h: [8.4, 13.5], at: ['schoolDesk'], i: 1, as: 'на уроці', school: 1}, maks: {h: [8.4, 13.5], at: ['schoolDesk'], i: 4, as: 'на уроці', school: 1}, roman: {h: [9, 17], desk: 1, as: 'працює над лого в «Студії»'}, orest: {h: [9, 17], at: ['office'], i: 12, as: 'креслить'}, iryna: {h: [8, 16], at: ['clinicWork'], as: 'приймає пацієнтів'}};
const STAFF = [['Галина', 1, 'продавчиня на ярмарку', 'fairWork', 0, [10, 21.5], 'готує глінтвейн'], ['Юхим', 0, 'продавець на ярмарку', 'fairWork', 1, [10, 21.5], 'продає пряники'], ['Лесь', 0, 'продавець на ярмарку', 'fairWork', 3, [10, 21.5], 'пакує подарунки'], ['Лідія', 1, 'кухарка фудкорту', 'cook', 0, [10, 21.5], 'смажить бургери'], ['Кенджі', 0, 'майстер суші', 'cook', 1, [11, 21], 'крутить суші'], ['Аліна', 1, 'бариста в «Обрії»', 'kioskWork', 0, [8.5, 21.5], 'варить каву'], ['Аяко', 1, 'кухарка рамену', 'ramenWork', 0, [10.5, 22], 'варить рамен'], ['Роксолана', 1, 'адміністраторка', 'lobbyWork', 0, [8, 19], 'зустрічає відвідувачів'], ['Мирон', 0, 'продавець платівок', 'musicWork', 0, [10, 21], 'радить платівки'], ['Клим', 0, 'веломайстер', 'bikesWork', 0, [9, 19], 'лагодить велосипеди']];
const STAFFHOME = ['north3', 'north3', 'north4', 'brick2a', 'brick2b', 'south1', 'north4', 'south2', 'lib2', 'lib3'];
export const workOf = p => p.work || WORK[p.id];
export const doing = p => { if (p.task) return {думає: 'обмірковує завдання', іде: 'іде виконувати завдання', працює: 'виконує завдання'}[p.task.state] || 'виконує завдання'; const a = ACT[p.act]; if (!a) return p.manual ? 'слухається тебе' : 'думає, що робити'; if (p.waiting) return 'чекає на зелене'; const arrived = !p.path.length && !p.tr; if (p.act === 'work') return arrived ? workOf(p)?.as || a.doing : a.going; return arrived ? p.step?.doing || a.doing : p.with ? `${a.going} з компанією` : a.going; };

/* ================= Народження й дім ================= */
const COATS = ['#a4493a', '#33586b', '#c9a45d', '#5f7a55', '#4a4550', '#d8cfbd', '#c7705a', '#7a6188', '#2f3b45', '#8fa9ac', '#36536b', '#b98a35', '#a2463a', '#66714a'], LEGS = ['#4b4a52', '#2b3038', '#35455a', '#3a2f38', '#54483c'], SK = ['#d9a686', '#e3b797', '#c68b66', '#8d5a3e', '#d9a686', '#6f4632'], HR = ['#3b2a20', '#231d1c', '#a5562c', '#c79a55', '#6b4427', '#4a3a34', '#5a3d2b', '#8a5a34', '#dcd8d0'];
let gid = 0;
export function born(p, x, y, lv = 0) {
  Object.assign(p, {v: Math.random(), need: {food: rnd(50, 90), rest: rnd(60, 95), money: rnd(35, 70), talk: rnd(35, 80), fun: rnd(35, 75)}, face: [.7, .7], path: [], steps: [], step: null, walk: rnd(0, 9), chat: 0, met: {}, trail: [], act: null, left: 0, x, y, lv, z: N.grids[lv].z, recent: {}, seed: rnd(1, 99) | 0, icon: null, task: null}, p); p.sp = p.cane ? 1.9 : p.kid ? 2.5 : rnd(2.2, 2.8); P.make(p, S.winter); if (p.pet) Object.assign(p.pet, {x, y}); p.homes = K.homes[p.home] ? homeSpots(K.homes[p.home]) : null; S.folk.push(p); return p; }
export function guest(x, y) { const fem = yes(.5), p = {id: 'g' + ++gid, guest: 1, n: one(NAMES[fem ? 'f' : 'm']), fem: fem ? 1 : 0, job: one(JOBS), trait: one(TRAITS), coat: one(COATS), legs: one(LEGS), hair: one(HR), skin: one(SK), long: fem && yes(.6), bun: fem && yes(.3), dress: fem && yes(.35), bag: yes(.3), beard: !fem && yes(.25), hat: yes(.08) ? 'cap' : 0, glasses: yes(.15), up: rnd(6, 10), stay: 2 + (Math.random() * 4 | 0), like: {}, say_: {}, back: one(['#8fa9ac', '#b9a58a', '#a3ad8c', '#b7a7b5']), ask: ['Посади дерево', 'Влаштуй свято', 'Порадь, куди сходити ввечері']}; for (let i = 0; i < 4; i++) p.like[one(Object.keys(ACT))] = rnd(.1, .35); if (yes(.07)) p.dog = one(['#2f2a28', '#e2d6c0', '#8a5a34']); return born(p, x, y); }
export const gone = p => { free(p); P.remove(p); const i = S.folk.indexOf(p); if (i >= 0) S.folk.splice(i, 1); p.dead = 1; };
export const say_ = p => p.say_ || {};

/* ================= Рішення ================= */
const awake = p => (S.t - p.up + 24) % 24 < 16;
const isFree = (s, p) => s.many || !s.by || s.by === p;
export const free = p => { for (const s of [p.goal, ...(p.steps || []).map(q => q.s)]) if (s?.by === p) s.by = null; };
const open_ = a => !a.h || (S.t >= a.h[0] && S.t < a.h[1]);
function spotsFor(p, k) { if (k === 'stroll' || k === 'jog') return STROLL; if (/^(sleep|eat|tv|home|cook)$/.test(k)) return p.homes ? p.homes[k] : PL['d_' + p.home] || []; return PL[ACT[k].spots || k] || []; }
function choices(p) {
  const n = p.need, lack = k => ((100 - n[k]) / 100) ** 1.7, h = (S.t - p.up + 24) % 24, o = [], w = workOf(p), late = h > 15.6; const put = (k, sc) => o.push([k, sc + rnd(0, .3) - (p.recent[k] ? .45 * Math.max(0, 1 - (S.tick - p.recent[k]) / (HOUR * 5)) : 0) + (p.like?.[k] || 0)]);
  if (!p.guest) put('sleep', lack('rest') * .9 + (late ? 1.9 : S.real ? -2 : -.5));
  if (p.me && p.deskMate) put('work', 3); else if (w && S.t >= w.h[0] && S.t < w.h[1]) put('work', (w.school ? 2.2 : p.staff ? 1.35 : w.at ? .95 : .75) + lack('money') * .5 + (S.t > 12 && S.t < 14 && !w.school ? -.35 : 0));
  for (const k in ACT) { const a = ACT[k]; if (k === 'sleep' || k === 'work' || !Object.keys(a.want).length && !a.base) continue; if (a.kid && !p.kid) continue; if (p.guest && /^(eat|tv|home)$/.test(k) || a.guest && !p.guest) continue; if (k === 'office' && p.recent.office) continue; if (!open_(a) || !spotsFor(p, k).length) continue; if (a.cost && n.money < a.cost * 1.5) continue;
    let s = a.base; for (const q in a.want) s += a.want[q] * lack(q); if (a.rush?.some(([b, e]) => S.t > b && S.t < e)) s += .16; if (a.out) s -= S.wet * .75 * (a.k === 'skate' ? .3 : 1) + (S.t > 21.5 || S.t < 6.5 ? .3 : 0); if (late && !p.guest) s -= .6; if (a.cost > 15) s -= .1; put(k, s); }
  if (S.party) put('party', .8); return o.sort((a, b) => b[1] - a[1]);
}
const near = (p, l) => { const f = l.filter(s => isFree(s, p)); if (!f.length) return null; let b = null, bd = 1e9; for (let i = 0; i < Math.min(4, f.length); i++) { const s = one(f), d = Math.hypot(s.x - p.x, s.y - p.y) + (s.lv !== p.lv ? 14 : 0) + rnd(0, 26); if (d < bd) { bd = d; b = s; } } return b; };
export function stepsFor(p, k, spot) { // розкласти справу на кроки
  const a = ACT[k], main = spotsFor(p, k), st = [], mk = (s, o = {}) => ({s, dur: a.dur * rnd(.8, 1.25), pose: s.pose, carry: s.carry || a.carry, ...o});
  if (k === 'work') { const w = workOf(p); if (w.desk != null) { const d = PL.desk[w.desk]; if (yes(.2) && isFree(PL.officeSofa[0], p)) st.push(mk(PL.officeSofa[0], {dur: .4, doing: 'робить перерву'})); st.push(mk(isFree(d, p) ? d : near(p, PL.desk) || d, {dur: rnd(1.6, 3)})); } else if (w.tour) for (let i = 0; i < 4; i++) st.push(mk(PL[one(Object.keys(PL).filter(q => q.startsWith('d_')))][0], {dur: .06, pose: 'stand', out: 1, ride: p.scooter ? 'scooter' : 0, carry: w.tour, bye: i === 3 ? 0 : 1})); else if (w.fix) for (let i = 0; i < 2; i++) st.push(mk(near(p, REPAIR) || one(REPAIR), {dur: .6, pose: 'hammer'})); else { const l = PL[one(w.at)] || []; const s = l[w.i || 0] || l[0]; if (!s) return []; st.push(mk(s, {dur: rnd(1.2, 2.4)})); } return st; }
  if (a.hops) { const used = []; for (let i = 0; i < a.hops; i++) { const s = i || !spot ? near(p, main.filter(q => !used.includes(q))) : spot; if (s) { used.push(s); st.push(mk(s, {run: a.run})); } } } else { const s = spot || near(p, main); if (!s) return []; if (a.pre) { const o = near(p, PL[a.pre.spots]); if (o) st.push({s: o, dur: a.pre.dur, pose: 'stand', doing: a.pre.doing, soft: 1}); } st.push(mk(s)); }
  if (a.post) { const o = near(p, PL[a.post.spots]); if (o) st.push({s: o, dur: a.post.dur, pose: 'stand', doing: a.post.doing}); } return st;
}
export function start(p, k, o = {}) { // почати справу k
  if (p.tr) land(p, p.tr.link); free(p); const st = o.steps || stepsFor(p, k, o.spot); if (!st.length) return false; stopRide(p); p.act = k; p.recent[k] = S.tick; p.steps = st; p.step = null; p.with = o.with || null; p.moving = false; p.pose = ''; p.hidden = false; const last = st[st.length - 1].s; if (!last.many) last.by = p; const w = p.say?.left > 0, l = p.lines?.[k] || TH[k]; p.thought = o.thought || (l ? one(l) : ''); if (!w && p.thought && yes(p.me ? .5 : .22)) say(p, p.thought); next(p); return true;
}
const stopRide = p => { p.ride = 0; p.run = 0; p.orb = undefined; if (p.lv != null) p.z = N.grids[p.lv].z; };
function next(p) { const q = p.step = p.steps.shift(); if (!q) { finish(p); return; } if (p.hidden) p.hidden = false; const prev = p.goal; if (prev?.by === p && prev !== q.s && !p.steps.some(x => x.s === prev)) prev.by = null; p.goal = q.s; if (!q.s.many) q.s.by = p; p.left = q.dur; p.arrived = false; p.run = q.run || p.hurry; stopKeep(p); walkTo(p, q.s); }
const stopKeep = p => { p.orb = undefined; if (p.ride === 'skate') p.ride = 0; if (p.lv != null) p.z = N.grids[p.lv].z; };
export function walkTo(p, s) { const r = N.route(p, s, p.seed); if (!r) { S.lost = (S.lost || 0) + 1; (S.lostAt ||= []).push([p.n, p.act, +p.x.toFixed(1), +p.y.toFixed(1), p.lv, s.x, s.y, s.lv]); p.path = []; p.x = s.x; p.y = s.y; p.lv = s.lv; p.z = N.grids[s.lv].z; return; } p.path = r; }
const FEM = (p, s) => s.split('|')[p.fem ? 1 : 0] || s;
function finish(p) { const k = p.act, a = ACT[k]; free(p); p.goal = p.step = null; p.steps = []; p.pose = ''; p.carry = a?.keep && (p.me || yes(.75)) ? a.keep : p.manual && k === 'stroll' ? p.carry : 0; p.keepFor = p.carry ? S.tick + (p.manual ? 400 : rnd(20, 45)) : 0; if (a?.past && !p.guest && !(p.manual && k === 'stroll')) { const s = p.act === 'work' ? workOf(p)?.school ? FEM(p, 'був у школі|була в школі') : FEM(p, a.past) : FEM(p, a.past); if (s) note(p, s[0].toUpperCase() + s.slice(1) + (p.with && !p.with.dead ? ` разом із компанією (${p.with.n})` : '')); } if (p.guest && k !== 'leave') p.stay--; if (k === 'leave') return gone(p); p.with = null; stopRide(p); p.act = null; p.onDone?.(k); }
export function think(p) {
  if (p.guest && (p.stay <= 0 || S.t > 23.3 || S.t < 5.5)) return leave(p);
  const c = choices(p); for (const [k] of c.slice(0, 6)) { const a = ACT[k]; if (start(p, k)) { if (a.pair && yes(.38)) invite(p, k); return; } } start(p, 'stroll') || leave(p);
}
function leave(p) { const bus = yes(.3) && STOP.find(s => !s.by); if (bus) return start(p, 'leave', {steps: [{s: bus, dur: 1.5, pose: 'phone', doing: 'чекає на автобус', bus: 1}]}); start(p, 'leave', {steps: [{s: {...one(EDGES), many: 1}, dur: .01}]}); }
const CALM = /^(stroll|tv|home|bench|window|hall|plaza|mallBench|pond|shopin|books|gadgets)$/;
function invite(p, k) { const q = S.folk.filter(q => q !== p && !q.guest && !q.manual && !q.task && !q.hidden && !q.pose?.startsWith('lie') && CALM.test(q.act) && (q.like?.[k] || 0) > -.3 && (S.rel[pair(p, q)] || 0) > 25).sort((a, b) => (S.rel[pair(p, b)] || 0) - (S.rel[pair(p, a)] || 0))[0]; if (!q || p.guest) return; const mate = PL[k] && [...PL[k]].filter(s => isFree(s, q)).sort((a, b) => Math.hypot(a.x - p.steps.at(-1)?.s.x, a.y - p.steps.at(-1)?.s.y) - Math.hypot(b.x - p.steps.at(-1)?.s.x, b.y - p.steps.at(-1)?.s.y))[0]; if (start(q, k, {spot: mate, with: p})) { p.with = q; say(p, one(['Ходімо разом?', 'Складеш компанію?', 'Гайда зі мною!'])); say(q, one(['Залюбки!', 'Уже біжу.', 'Ходімо!']), 4.5); tell(`${p.n} і ${q.n}: ${ACT[k].going.replace(/^(іде|біжить) /, 'разом ідуть ')}`); } }
export const pair = (a, b) => [a.id, b.id].sort().join();

const timers = []; export const after = (sec, f) => timers.push([S.tick + sec, f]); // відкладене в часі міста: пауза зупиняє й це
/* ================= Рух і час ================= */
const GAINS = (p, a, h) => { for (const k in a.gain) p.need[k] += a.gain[k] * h; };
export function move(p, dt) { // крок шляхом; true, якщо ще йде
  if (p.tr) { const q = p.tr; q.t += dt; if (q.link.kind === 'esc') { const T = p.run ? 2.6 : 5, u = Math.min(1, q.t / T), a = q.link.a, b = q.link.b, za = N.grids[a.lv].z, zb = N.grids[b.lv].z, f = clamp((u - .1) / .8, 0, 1); p.hidden = false; p.x = a.x + (b.x - a.x) * u; p.y = a.y; p.z = za + (zb - za) * f; p.face = [b.x - a.x, 0]; p.moving = false; p.pose = 'stand'; if (u >= 1) land(p, q.link); } else { p.hidden = q.t > .25; p.moving = false; if (q.t > (q.link.quick ? .7 : 2)) { p.hidden = false; land(p, q.link); } } return true; }
  let m = p.sp * dt * (p.ride === 'scooter' ? 2 : p.run ? 1.85 : 1) * (S.wet > .5 && !p.ride ? 1.12 : 1); p.moving = true; p.waiting = false;
  if (p.lv === 0 && !p.manual && !(p.rush && p.puppet)) { const q = p.path[0], d = Math.hypot(q.x - p.x, q.y - p.y) || 1, ax = p.x + (q.x - p.x) / d * .55, ay = p.y + (q.y - p.y) / d * .55, z = N.zeb(ax, ay); if (z && !N.zeb(p.x, p.y) && !TR.walkOK(z)) { p.waiting = true; p.moving = false; p.pose = p.v < .3 ? 'phone' : 'stand'; p.face = [q.x - p.x, q.y - p.y]; return true; } if (N.cls(0, p.x, p.y) === 2) m *= 1.12; }
  p.walk += m; while (m > 0 && p.path.length) { const q = p.path[0]; if (q.link) { p.path.shift(); p.tr = {link: q.link, t: 0}; return true; } const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d > .02) p.face = [dx, dy]; if (d <= m) { p.x = q.x; p.y = q.y; p.path.shift(); m -= d; } else { p.x += dx / d * m; p.y += dy / d * m; m = 0; } }
  p.pose = ''; return p.path.length > 0 || !!p.tr;
}
const land = (p, l) => { p.x = l.b.x; p.y = l.b.y; p.lv = l.b.lv; p.z = N.grids[p.lv].z; p.tr = null; };
export function perform(p, dt, h) { // житель на місці
  const q = p.step, s = p.goal, a = ACT[p.act]; if (!p.arrived) { p.arrived = true; p.moving = false; if (s.f) p.face = s.f; p.hidden = !!s.inside && !q.out; p.pose = q.pose === 'look0' ? 'stand' : q.pose === 'drink0' ? 'stand' : q.pose || a.pose || 'stand'; if (q.pose !== 'stand' || q.carry === 'letter' || q.carry === 'box') p.carry = q.carry || (p.keepFor > S.tick ? p.carry : 0); if (s.z) p.z = N.grids[p.lv].z + s.z; if (q.ride) p.ride = 0; if (a.cost && !p.paid) { p.need.money -= a.cost * .6; if (p.me) p.cash = Math.max(0, p.cash - a.cost); p.paid = 1; } q.at?.(p); if (p.act === 'gadgets') p.pose = 'phone'; }
  p.moving = false; if (s.move) s.move(p, dt); if (s.spin != null) { const an = -carousel.rotation.y + s.spin / 6 * TAU + .3; p.x = carousel.position.x + Math.cos(an) * 1.6; p.y = carousel.position.z + Math.sin(an) * 1.6; p.z = .35 + (s.spin % 2) * .2; p.face = [Math.sin(an) * -1, Math.cos(an)]; }
  GAINS(p, a, h); if (p.me && p.act === 'work') p.cash += a.pay * h; p.left -= h; if (q.bus) return; if (p.act === 'task') return;
  if (p.left <= 0 && !(p.act === 'sleep' && !(p.me && p.deskMate) && (S.real ? !awake(p) : p.need.rest < 92 && !awake(p)))) { p.paid = 0; if (p.steps.length) next(p); else finish(p); }
}
export function live(dt) {
  const h = dt / HOUR; S.tick += dt; for (let i = timers.length - 1; i >= 0; i--) if (timers[i][0] <= S.tick) timers.splice(i, 1)[0][1](); carousel.rotation.y -= dt * (S.t > 9.8 && S.t < 21.8 ? .55 : 0);
  if (!S.real) { S.t += h; if (S.t >= 24) { S.t -= 24; S.day++; tell('Почався день ' + S.day); } }
  for (const p of [...S.folk]) {
    const n = p.need; p.sayT = 0; n.food -= 4.2 * h; n.talk -= 3.5 * h; n.fun -= 4 * h; n.money += (p.guest ? 1 : .2) * h; n.rest -= 4.3 * (S.real ? h * .25 : h); if (p.say && (p.say.left -= dt) <= 0) p.say = null; if (p.me) n.money = clamp(p.cash, 0, 100); if (p.keepFor && S.tick > p.keepFor && !p.step?.carry) { p.carry = 0; p.keepFor = 0; }
    if (p.control) { /* керує гравець: play.js */ } else if (p.puppet) { p.puppet(p, dt); }
    else if (p.chat > 0) { p.chat -= dt; p.moving = false; if (!/sit|eat|drink|watch|type/.test(p.pose)) p.pose = p.icon === 'grr' ? 'stand' : 'talk'; n.talk += 60 * h; if (p.chat <= 0) { p.icon = null; if (p.path.length) p.pose = ''; else p.arrived = false; } }
    else if (p.pause > 0) { p.pause -= dt; p.moving = false; if (p.pause <= 0) { p.pose = ''; p.carry = p.keepC || 0; } }
    else if (p.path.length || p.tr) { if (p.step?.ride && p.lv === 0 && !p.tr) p.ride = p.step.ride; if (p.tr) p.ride = 0; move(p, dt); if (p.moving && !p.guest === !p.guest && yes(dt * .012)) quirk(p); }
    else if (p.goal) perform(p, dt, h); if (p.dead) continue;
    for (const k in n) n[k] = clamp(n[k], 3, 100);
    if (!p.goal && !p.task && !p.manual && !p.puppet && !(p.idle > 0 && (p.idle -= dt) > 0)) think(p);
    side(p, dt); if (p.pet && !p.pet.lost) { p.trail.push([p.x, p.y, p.z]); if (p.trail.length > 26) p.trail.shift(); }
  }
  meetAll(dt); guests(dt);
}
function side(p, dt) { let ox = 0, oy = 0; if (p.moving && !p.manual && !p.tr && p.path.length > 1 && !p.path[0].soft) { const d = Math.hypot(...p.face) || 1, k = .12 + p.v * .42; ox = -p.face[1] / d * k; oy = p.face[0] / d * k; const fx = p.face[0] / d, fy = p.face[1] / d; for (const q of [-.3, 0, .35, .8]) if (N.solid(p.lv, p.x + ox * 1.2 + fx * q, p.y + oy * 1.2 + fy * q)) ox = oy = 0; } const e = Math.min(1, dt * (ox || oy ? 3 : 9)); p.ox = (p.ox || 0) + (ox - (p.ox || 0)) * e; p.oy = (p.oy || 0) + (oy - (p.oy || 0)) * e; }
/* Випадкові дрібниці дорогою */
const QUIRK = [['phone', 'phone', 3, ['Хто це пише?', 'Ха!', 'Уже йду, йду…']], ['look', 0, 2.4, ['Гарне небо.', 'Літак!', 'Пташка…']], ['photo', 'camera', 2, ['Зачекай, знімок.', 'Це піде в сторіс.']], ['wave', 0, 1.8, ['Привіт!', 'Агов!']], ['stretch', 0, 2, ['Ох, спина.']], ['crouch', 0, 1.9, ['Шнурок.', 'О, монетка!']]];
function quirk(p) { if (p.ride || p.task || p.lv && yes(.5)) return; if (S.winter && p.lv === 0 && !p.cane && yes(.14) && N.cls(0, p.x, p.y) === 1) { p.trip = 1.3; p.pause = 1.5; p.keepC = p.carry; say(p, one(['Ой! Слизько.', 'Я так і хотів.', 'Ніхто не бачив…'].filter(s => !p.fem || s !== 'Я так і хотів.')), 2.6); return; } const [q, c, d, l] = one(QUIRK); p.keepC = p.carry; p.pose = q; p.pause = d; if (c) p.carry = c; if (yes(.6)) say(p, one(l), d + .8); }

/* ================= Зустрічі ================= */
let meetT = 0; const TALK = [(a, b) => `${a} і ${b} обговорили погоду й усіх сусідів`, (a, b) => `${a} і ${b} сміялися на пів вулиці`, (a, b) => `${a} і ${b} шепотілися. Про що, ніхто не знає`, (a, b) => `${a} і ${b} сперечалися, чия кава краща`, (a, b) => `${a} і ${b} домовилися колись разом піти в кіно`, (a, b) => `${a} і ${b} постояли разом і нічого не сказали. Гарно вийшло`, (a, b) => `${a} і ${b} обмінялися рецептами`, (a, b) => `${a} і ${b} вирішують, чи буде завтра сніг`];
function meetAll(dt) { if ((meetT -= dt) > 0) return; meetT = .35; const f = S.folk; for (let i = 0; i < f.length; i++) { const a = f[i]; if (busy(a)) continue; for (let j = i + 1; j < f.length; j++) { const b = f[j]; if (a.lv !== b.lv || busy(b) || Math.abs(a.x - b.x) > 1.7 || Math.abs(a.y - b.y) > 1.7) continue; if (a.guest && b.guest && !yes(.12) || (a.guest || b.guest) && !yes(.2)) { continue; } const k = pair(a, b); if (S.tick - (a.met[k] ?? -999) < HOUR * 2.4) continue; a.met[k] = S.tick; meet(a, b, k); break; } } }
const busy = p => p.chat > 0 || p.hidden || p.off || p.tr || p.task || p.control || p.puppet || p.ride || p.run || p.pause > 0 || p.pose === 'lie' || p.waiting || p.goal?.spin != null || p.act === 'cinema' || N.cls(0, p.x, p.y) === 2 && p.lv === 0;
export function meet(a, b, k = pair(a, b)) {
  const r = S.rel[k] ?? (S.rel[k] = Math.round(rnd(5, 30))), bad = r < 0 && yes(.75), v = S.rel[k] = clamp(r + (bad ? 4 : 7), -50, 100), local = !a.guest && !b.guest, pals = `${a.n} і ${b.n}`; const sit = p => /sit|eat|drink|watch|type/.test(p.pose); if (!sit(a)) a.face = [b.x - a.x, b.y - a.y + .01]; if (!sit(b)) b.face = [a.x - b.x, a.y - b.y + .01];
  if (bad) { a.icon = b.icon = 'grr'; a.chat = b.chat = 1; if (local) tell(v >= 0 ? pals + ' помирилися!' : pals + ' удали, що не помітили одне одного'); return; }
  a.chat = b.chat = rnd(3.4, 5.6); a.icon = 'dots'; b.icon = v > 60 || yes(.3) ? 'heart' : 'dots'; if (yes(.6)) { const [q, w] = one(CHAT); say(a, q, 2.4); after(1.5, () => !b.dead && say(b, w, 2.6)); }
  if (local) { const m = r < 60 && v >= 60; tell(r < 0 && v >= 0 ? pals + ' помирилися!' : m ? pals + ' тепер друзі' : one(TALK)(a.n, b.n)); if (m) { note(a, `Подружився з кимось новим: ${b.n}`.replace('Подружився', a.fem ? 'Подружилася' : 'Подружився')); note(b, `Подружився з кимось новим: ${a.n}`.replace('Подружився', b.fem ? 'Подружилася' : 'Подружився')); } }
}

/* ================= Гості міста: приїздять і їдуть ================= */
let gT = 2; const CURVE = [[0, .06], [5, .04], [7, .3], [9, .7], [12, .95], [15, .85], [18, 1], [20, .85], [22, .4], [24, .08]]; export const flow = t => { let i = 1; while (CURVE[i][0] < t) i++; const [a, u] = CURVE[i - 1], [b, w] = CURVE[i]; return u + (w - u) * (t - a) / (b - a); };
const wantG = () => Math.round(S.guests * flow(S.t) * (1 - S.wet * .3)); export const nG = () => S.folk.reduce((n, p) => n + (p.guest ? 1 : 0), 0);
function guests(dt) { if ((gT -= dt) > 0) return; gT = rnd(1, 3); if (nG() < wantG()) { const e = one(EDGES); guest(e.x, e.y); } }
export function onBus(c) { for (const p of S.folk) if (p.step?.bus && p.arrived && !p.path.length) after(rnd(.6, 4), () => !p.dead && gone(p)); for (let i = 0; i < (yes(.8) ? 1 + Math.random() * 3 | 0 : 0); i++) after(rnd(1.2, 5), () => { if (nG() < wantG() + 6) guest(c.x + rnd(-2, 2), 58.2); }); }

/* ================= Старт і перестановка на годину ================= */
export function populate() { for (const c of CAST) { const h = K.homes[c.home], d = PL['d_' + c.home]?.[0]; born({...c, lines: c.say, say: null}, h ? h.x + 4 : d.x, h ? h.y + 7 : d.y, h ? h.lv : 0); } STAFF.forEach(([n, fem, job, at, i, h, as], k) => { if (!PL[at]?.length) return; const d = PL.d_north[0]; born({id: 's' + k, staff: 1, extraHome: 1, n, fem, job, trait: one(TRAITS), coat: one(COATS), legs: one(LEGS), hair: one(HR), apron: 1, bun: fem, up: 8, home: STAFFHOME[k], like: {}, ask: ['Порадь, що взяти', 'Влаштуй свято'], back: '#b9a58a', work: {h, at: [at], i, as}}, d.x, d.y); });
  const h = K.homes.z1; S.me = born({...ME, lines: ME.say, say: null, cash: 40}, h.x + 4, h.y + 7, 0); P.silhouette(S.me); return S.me; }
export function moveIn(n) { const c = NEW[n], h = K.homes[c.home]; return born({...c, lines: c.say, say: null}, h.x + 4, h.y + 10.5, 0); }
export function settle() { // розставити всіх так, ніби вони вже давно живуть цією годиною
  for (const p of [...S.folk]) if (p.guest) gone(p); for (const p of S.folk) { if (p.manual || p.task || p.puppet) continue; p.chat = 0; p.tr = null; p.path = []; p.hidden = false; p.need.rest = clamp(100 - ((S.t - p.up + 24) % 24) * 4.6, 15, 100); think(p); jump(p); } for (let i = wantG(); i > 0; i--) { const e = one(EDGES), p = guest(e.x, e.y); think(p); if (p.act !== 'leave') jump(p, yes(.45)); } }
function jump(p, half) { if (p.steps.length && !half) { while (p.steps.length) next(p); } if (half && p.path.length > 3) { const i = Math.floor(rnd(.2, .8) * p.path.length), q = p.path[i]; if (!q.link && N.cls(q.lv, q.x, q.y) !== 2) { p.path = p.path.slice(i); p.x = q.x; p.y = q.y; p.lv = q.lv; p.z = N.grids[q.lv].z; return; } } const s = p.goal; if (!s) return; p.path = []; p.tr = null; p.x = s.x; p.y = s.y; p.lv = s.lv; p.z = N.grids[s.lv].z; p.left *= rnd(.3, 1); p.arrived = false; if (p.pet) Object.assign(p.pet, {x: s.x + .6, y: s.y + .5}); }
export const roads = () => S.folk.filter(p => p.lv === 0 && !p.hidden && !p.off && (N.cls(0, p.x, p.y) === 2 || N.cls(0, p.x, p.y) === 5));
export const lit = r => { if (r.none) return false; if (r.open && S.t > r.open[0] && S.t < r.open[1]) return true; if (r.lot) return S.folk.some(p => p.home?.startsWith('lot') && K.homes[p.home].x === r.x && p.act !== 'sleep'); const t = S.t; if (r.x > 18 && r.x < 55 && r.y > 18 && r.y < 42 && !r.who) return t > 7.5 && t < 23; if (r.x > 84 && r.x < 101 && r.y > 60 && r.y < 72) return t > 6.5 && t < 23.2; if (r.x === 70 && r.y === 61.4) return t > 6 && t < 23; return S.folk.some(p => p.lv === (r.lv || 0) && !p.hidden && p.pose !== 'lie' && p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h); };
