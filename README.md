# PlateFit

PlateFit is a prototype for tracking food waste at the Koufu food court at NTU.

Students order food, take a photo of their plate after eating, and drop their tray at a smart bin. The app estimates how much food was left from the photo and checks it against the bin's weight. If the two match, the student gets points, which can be spent on vouchers.

Stall owners get a dashboard that shows how much food comes back on plates, which dishes and ingredients are wasted most, what that waste costs, and suggestions on where portions could be smaller.

This is a demo, not a finished product. The smart bin, payments and user accounts are simulated, and the six weeks of past data are generated.

## Running it

You need Node.js and an Anthropic API key for the photo analysis.

```bash
cp .env.example .env.local   # put your API key in .env.local
npm install
npm run dev
```

Then open http://localhost:3000. On the first run the app creates and seeds a local SQLite database in `prisma/dev.db`, which takes about 10 seconds.

The camera and location features only work over https or on localhost. To test on a phone, run a tunnel such as `npx cloudflared tunnel --url http://localhost:3000` and open the https link it gives you. `npm run dev:https` also works on the same Wi-Fi, but iOS Safari may block the camera with a self-signed certificate.

Useful commands:

| Command | What it does |
| --- | --- |
| `npm run db:reset` | Rebuilds the database and regenerates the sample history |
| `npm run typecheck` | Type checks the project |
| `npm run lint` | Runs ESLint |

## Pages

| Page | Path |
| --- | --- |
| Landing page | `/` |
| First-time setup | `/welcome` |
| Map of food courts | `/map` |
| Ordering | `/order`, `/order/<food court>/<stall>` |
| Plate scan | `/scan` |
| Points and rewards | `/points`, `/rewards` |
| Profile | `/profile` |
| Vendor dashboard | `/vendor`, `/vendor/<stall>` |

## How it works

1. The student orders a dish and picks a portion size (small, regular or large) plus options like less rice. The app works out how many grams of each food type (rice, protein, vegetables, noodles, soup) were served.
2. After eating, the student photographs the plate. The photo is sent from the server to Claude, along with what was served, and it returns the percentage left for each food type.
3. At the tray return, the bin weighs the leftovers. In this demo the weight is simulated from the photo estimate plus some random noise.
4. If the photo and the bin are within 15 percentage points of each other, the scan counts as verified. A verified scan earns 10 points, plus a 15 point bonus if less than 10% of the food was left.
5. Points can be swapped for vouchers on the rewards page.

The vendor suggestions are simple rules, not machine learning. If a food type on a dish is left over at least 20% of the time over the last two weeks, and enough of it is sold, the dashboard suggests serving less of it and estimates the weekly saving.

## Project layout

- `src/config/koufu.ts` has the stalls, dishes, prices, portion sizes, bins, points rules and rewards
- `src/config/food-courts.ts` has the food courts shown on the map
- `src/lib/claude.ts` handles the plate photo analysis
- `src/lib/waste.ts` simulates the bin and checks the photo against the bin
- `src/lib/vendor-stats.ts` calculates the dashboard numbers and suggestions
- `prisma/schema.prisma` is the database schema and `prisma/seed.ts` generates the sample data

After changing the menu in `koufu.ts`, run `npm run db:reset` so the sample data matches.

## Demo notes

- The before and after example is under Vendor, then Chinese Economy Rice. That stall cut its rice portion by 20% three weeks into the sample data.
- To show what happens when the photo and bin don't agree, open Demo controls on the bin screen and turn on Simulate a mismatch.
- If there's no internet, the photo screen offers an offline estimate, which is labelled as such.
- Reset demo orders (on the Points or Profile page) clears orders and vouchers made during the demo but keeps the sample history.

## Limitations

- There is one shared demo student and no login.
- Only Koufu has past data and a vendor dashboard. North Spine and Pioneer only have sample menus.
- The bin, the bin weight, payment and order preparation are all simulated.
- A web page can't fully prove a photo came straight from the camera. The app only allows live capture where it can and rejects photos older than two minutes, but a native app would be needed to do this properly.
- Map tiles come from the public OpenStreetMap server and the food court locations are approximate.

## Built with

Next.js 16, TypeScript, Tailwind CSS, shadcn/ui, Recharts, Leaflet with OpenStreetMap, Prisma with SQLite, and the Anthropic API.
