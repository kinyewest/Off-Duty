// The panel you get at a counter: what they've got, what it costs, and how you're paying.
// The host decides what's for sale and whether you can have it. This only shows it.
import { $, icon, dollars } from './ui.js';
import { play } from './sound.js';

let shop = null, purse = null, pay = 'cash', post = () => {};
const SOUND = { cash: 'kaching', get: 'kaching', card: 'card', win: 'win', job: 'talk', no: 'nope' };

export const shopping = () => shop;
export function setupShop(send, leave) {
  post = send;
  $('payCash').onclick = () => payWith('cash');
  $('payCard').onclick = () => payWith('card');
  $('shopOut').onclick = leave;
}
export function openShop(m, inv) {
  shop = m;
  purse = inv;
  if (m.how) play(SOUND[m.how], null, 0.6);
  else play('talk', null, 0.4);
  draw();
}
export function closeShop() { shop = null; }

function payWith(how) {
  if (!shop?.cards || pay === how) return;
  pay = how;
  play('dry', null, 0.5);
  draw();
}
function choose(i) {
  const g = shop?.goods[i];
  if (!g) return;
  if (g.no) { play('nope', null, 0.5); return; }
  $('goods').children[i].classList.add('chosen');
  post({ t: 'buy', shop: shop.id, k: g.k, pay: shop.cards ? pay : 'cash' });
}
export function shopKey(code) {
  if (code === 'Tab') payWith(pay === 'cash' ? 'card' : 'cash');
  if (/^(Digit|Numpad)[1-9]$/.test(code)) choose(Number(code.at(-1)) - 1);
}

const add = (to, tag, text, name = '') => { const el = document.createElement(tag); el.textContent = text; el.className = name; to.append(el); return el; };
export const cardText = (inv) => {
  const whose = inv.whose ? `${inv.whose}'s card` : 'Card';
  return inv.card < 0 ? 'No card on you' : inv.frozen && !inv.whose || !inv.card ? `${whose} · BLOCKED` : `${whose} · ${dollars(inv.card)}${inv.whose ? '' : ' left'}`;
};

function draw() {
  const by = shop.cards ? pay : 'cash';
  $('shopName').textContent = shop.name;
  $('shopWho').textContent = shop.who;
  $('shopSays').textContent = shop.says;
  $('shopSays').classList.toggle('no', shop.how === 'no');
  $('shopInfo').textContent = shop.info;
  $('shopInfo').hidden = !shop.info;
  $('goods').replaceChildren(...shop.goods.map((g, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.classList.toggle('sold', !!g.no);
    add(b, 'kbd', i + 1);
    const pic = add(b, 'i', '');
    pic.innerHTML = icon(g.icon);
    if (g.tint) pic.style.color = g.tint;
    const text = add(b, 'span', g.name);
    add(text, 'small', g.no || g.about);
    const how = g.how === 'buy' ? by : g.how, short = how === 'cash' ? purse.cash < g.price : how === 'card' && purse.card < g.price;
    const earns = g.how === 'get' || g.how === 'job';
    const price = add(b, 'b', earns ? `+${dollars(g.price)}` : g.price ? dollars(g.price) : g.how === 'talk' || g.k === 'quit' ? '' : 'Free', earns ? 'get' : short && g.price ? 'short' : '');
    if (g.was) add(price, 'small', g.how === 'get' ? 'for a friend' : `was ${dollars(g.was)}`);
    if (shop.cards && (g.how === 'cash' || g.how === 'card')) add(price, 'small', g.how === 'cash' ? 'cash only' : 'on card');
    b.onclick = () => choose(i);
    return b;
  }));
  const choice = shop.goods.some((g) => g.how === 'buy');
  $('pay').hidden = !choice;
  $('payCash').textContent = `Cash · ${dollars(purse.cash)}`;
  $('payCard').textContent = shop.cards ? cardText(purse) : 'No cards here';
  $('payCard').disabled = !shop.cards;
  $('payCash').classList.toggle('on', by === 'cash');
  $('payCard').classList.toggle('on', by === 'card');
  $('shopTab').hidden = !choice || !shop.cards;
}
