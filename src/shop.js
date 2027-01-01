/* Гараж за очки: что куплено, что уже разбито у соперников и поэтому продаётся, сколько очков в кошельке. Без DOM и three.js */
import { KINDS, SHOP } from './config.js';

export const shop = { cash: 0, own: new Set([SHOP.first]), sale: new Set() };
/* 'own' - своя, 'sale' - продаётся, 'locked' - сначала разбить такую у соперника */
export const state = kind => shop.own.has(kind) ? 'own' : shop.sale.has(kind) ? 'sale' : 'locked';
export function earn(pts) { if (pts > 0) shop.cash += Math.round(pts); }
/* игрок разбил соперника на такой машине; true - она появилась в продаже только что */
export function trophy(kind) { if (state(kind) !== 'locked') return false; shop.sale.add(kind); return true; }
export function buy(kind) { const p = SHOP.price[kind]; if (state(kind) !== 'sale' || shop.cash < p) return false; shop.cash -= p; shop.sale.delete(kind); shop.own.add(kind); return true; }

export const packShop = () => [shop.cash, [...shop.own].join(), [...shop.sale].join()].join(';');
/* из памяти браузера; чего игра не знает, то пропускаем, первая машина есть всегда */
export function loadShop(s) {
  const [cash, own, sale] = String(s || '').split(';'), list = v => (v || '').split(',').filter(k => Object.hasOwn(SHOP.price, k));
  shop.cash = /^\d{1,12}$/.test(cash) ? +cash : 0; shop.own = new Set([SHOP.first, ...list(own)]); shop.sale = new Set(list(sale).filter(k => !shop.own.has(k)));
}

/* на чём выедут соперники: n разных машин. hunt - среди них SHOP.fresh таких, которых ещё не разбивал, а когда разбиты все - которых ещё не купил */
export function lineup(n, hunt) {
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const all = mix(Object.keys(KINDS)), rank = { locked: 0, sale: 1, own: 2 }, out = hunt ? all.filter(k => state(k) !== 'own').sort((a, b) => rank[state(a)] - rank[state(b)]).slice(0, SHOP.fresh) : [];
  for (const k of all) if (out.length < n && !out.includes(k)) out.push(k);
  return mix(out);
}
