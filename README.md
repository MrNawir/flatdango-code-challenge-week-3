# Flatadango (Week 3 Code Challenge)

This is a small project where you can see a list of movies, click one to see details, buy a ticket, or delete a film. It uses `json-server` as a simple backend.

## Setup (quick)

1) Start the JSON server:

```bash
npx json-server --watch db.json --port 3000
```

2) Open the app:

- Open `index.html` with Live Server.
- Keep the JSON server running so the page can fetch data from `http://localhost:3000`.

## What you can do

- Click a movie title to load its details (poster, runtime, showtime, description, available tickets).
- Click "Buy Ticket" to reduce the available tickets by 1. When it hits 0, the button says "Sold Out" and is disabled, and the film shows as sold out in the list.
- Click "Delete" next to a film to remove it from the list and from the server.

