# Cheapest Hours

![Cheapest Hours: a 3-hour run planned on German day-ahead prices](screenshot.png)

Picks the cheapest time to run a factory machine from the German day-ahead electricity prices.
Enter the machine's power and run time; it finds the cheapest window (or the cheapest separate
slots, if the run can be split) and shows the saving against the average price and the worst window.

- Vue 3 + TypeScript + Vite, chart drawn as inline SVG
- Prices: [Energy-Charts](https://api.energy-charts.info/) (Fraunhofer ISE), bidding zone DE-LU, 15-minute slots
- `api/prices.ts` is a small Vercel function that proxies the price API (it doesn't allow browser CORS); `vite.config.ts` proxies it in dev
- `src/plan.ts` holds the planner (sliding-window sum for the contiguous case), tested in `src/plan.test.ts`

```sh
npm install
npm run dev    # http://localhost:5173
npm test
```
