<p align="center">
  <img src="island-logo.png" alt="Island Life Simulator by Shubh Nahar" width="320">
</p>

<h1 align="center">Island Life Simulator</h1>

<p align="center">
  A god-game sandbox where a castaway civilisation grows from the Stone Age to the Modern Age,<br>
  warned by a mysterious Light that a monster is coming. Whether it ever does is up to you.
</p>

<p align="center">
  <a href="https://island-sim.island-life-simulator.workers.dev"><b>Play it live</b></a> (sign in with GitHub)
  · by <b>Shubh Nahar</b>
</p>

---

## The story

On day one a blinding Light rises over the sea and warns the first islanders:
*a horrific creature will come from the deep to destroy every human on the island.
Build walls. Fill your stores. Train your strongest. Stand together.*

The first generation heard it with their own eyes. Their children only hear it as a story.
As the years pass quietly, belief fades, sceptics argue it away, and some civilisations
slack off while others keep building. The Civilisations board ranks who is most prepared.
When you decide the warning was true, release **the prophesied Beast** and see who survives
with the fewest losses.

## Features

**People who live real lives**
- Each person has a personality (aggression, kindness, intelligence, ambition), a job, a partner, children and memories.
- They gather, farm, hunt, herd, build, heal, invent, fall in love, grow old and die.
- They talk to each other: two-line conversations about the Beast, food, wars, allies, their work and their families.
- Detailed figures with their own hair, beards and skin tones. Clothes change with the era, from furs to tunics, cloaks, coats and jeans.
- Tools match the job: spears, bows and muskets, hoes, hammers, axes, baskets.

**Civilisations (up to 5 at a time)**
- Each has a character: *devout, smart, strong, greedy, peaceful, warlike* or *traders*.
- They trade food and inventions, form alliances, go to war, split, merge and colonise.
- A tech tree from fire and spears to farming, bronze, iron, masonry, gunpowder, industry, electricity and computers.
- Towns grow from huts to stone houses, brick buildings and towers, with walls, barns, bathhouses and markets.

**History happens**
- Coups, betrayals between allies, forbidden love across a war, prophets and doubters, and epidemics.
- Heroes earn titles like *the Brave*, *the Beast-slayer* or *the Usurper*.
- The **Chronicle of legends** in the Story tab records the moments people will remember.

**A living world**
- Seasons, a day/night cycle (or always day or always night), rain, storms, snow, fog and heat waves.
- Crops that grow and turn golden, roads worn by footsteps, fishing boats, chimney smoke, birds, and torches at night.
- Animated animals that graze, herd, hunt and get tamed.

**You are the god**
- Change the weather, bless, smite, call lightning, earthquakes, meteors, fire and plague.
- Pick people up and drop them anywhere. Create people, animals, monsters and dinosaurs from the Create panel.
- Follow anyone, read their memories, and see the conversations they've had.

**Sound**
- Generative music that shifts with calm days, night, festivals and danger.
- Zoom in to hear people talking, animals calling, rain, wind, waves and fire, placed left or right by where they are on screen.

## Play

- **Online:** [island-sim.island-life-simulator.workers.dev](https://island-sim.island-life-simulator.workers.dev). Sign in with GitHub.
- **Offline:** download [`index.html`](index.html) and open it in any modern browser. The whole game is one file with no build step and no dependencies.
- **Streamlit:** `pip install -r requirements.txt` then `streamlit run streamlit_app.py`. See [Run on Streamlit](#run-on-streamlit).

Controls: drag to move the map, scroll or pinch to zoom, and click anyone to inspect them.
**View** toggles panels, light and sound. The 🔊 button mutes everything.

## Project layout

```
index.html          the whole game: simulation, canvas rendering, UI, audio
streamlit_app.py    Streamlit wrapper that embeds index.html full-screen
requirements.txt    Python dependency for the Streamlit app
island-logo.png     logo
island-app/         the hosted web app (Cloudflare Workers + D1, free tier)
  src/worker.js     GitHub OAuth sign-in, sessions, activity API, admin API
  schema.sql        database tables
  public/           login, account ("My data") and admin pages, tracker
  scripts/          copies the game into public/ before each deploy
```

See [`island-app/README.md`](island-app/README.md) to run the web app locally or deploy your own copy for free.

## Run on Streamlit

`streamlit_app.py` embeds `index.html` in a full-screen frame, so the game itself is unchanged and `index.html` stays the single source of truth.

```
pip install -r requirements.txt
streamlit run streamlit_app.py
```

To deploy free on [Streamlit Community Cloud](https://share.streamlit.io): choose this repo, branch `main`, and set **Main file path** to `streamlit_app.py`.

The Streamlit version has no GitHub sign-in or activity logging (those live in `island-app/`). Click once in the game to start sound, since browsers block audio until you interact.

## Privacy

The hosted version records gameplay actions (powers used, speed, scenario and so on) to show players their own history and to give the admin an activity dashboard.
It stores only the GitHub username, display name and avatar. Players can view, download and delete their data on the **My data** page.

## Credits

Created by **Shubh Nahar**. Built with the help of [Claude Code](https://claude.com/claude-code).
