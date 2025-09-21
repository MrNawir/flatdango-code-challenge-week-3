// Flatadango - Keep It Simple and Commented
// This file handles:
// - Fetching data from json-server
// - Rendering the films list and movie details
// - Buying tickets (PATCH /films/:id + POST /tickets)
// - Deleting films (DELETE /films/:id)
// - Bonus: Click on a film to load its details

(function () {
  // Base URL for json-server (run: npx json-server --watch db.json --port 3000)
  const BASE_URL = 'http://localhost:3000';

  // Simple helpers to select DOM elements
  const $ = (selector) => document.querySelector(selector);

  // DOM references
  const filmsListEl = $('#films');
  const posterEl = $('#poster');
  const titleEl = $('#title');
  const runtimeEl = $('#runtime');
  const showtimeEl = $('#showtime');
  const availableEl = $('#available-tickets');
  const descriptionEl = $('#description');
  const buyBtn = $('#buy-ticket');

  // Local in-memory state to keep things simple
  let films = []; // array of film objects
  let currentFilm = null; // the film being shown in the details panel

  // Utility to calculate available tickets
  function getAvailableTickets(film) {
    // Make sure we are dealing with numbers
    const capacity = Number(film.capacity) || 0;
    const sold = Number(film.tickets_sold) || 0;
    return Math.max(capacity - sold, 0);
  }

  // Fetch helpers (KISS, handle errors in console for now)
  async function fetchJSON(path, options = {}) {
    const res = await fetch(`${BASE_URL}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}: ${text}`);
    }
    // Some DELETEs return empty object; handle no-content
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return res.json();
    }
    return null;
  }

  // Load and render the films list
  async function loadFilmsList() {
    try {
      films = await fetchJSON('/films');
      renderFilmsList();
    } catch (err) {
      console.error('Failed to load films list', err);
    }
  }

  // Render the left sidebar list
  function renderFilmsList() {
    // Clear existing items
    filmsListEl.innerHTML = '';

    films.forEach((film) => {
      const li = document.createElement('li');
      li.className = 'film item';
      li.dataset.id = film.id;

      // Apply sold-out style if needed
      if (getAvailableTickets(film) === 0) {
        li.classList.add('sold-out');
      }

      const titleSpan = document.createElement('span');
      titleSpan.textContent = film.title;
      titleSpan.className = 'film-title';

      // Delete button (small and red)
      const delBtn = document.createElement('button');
      delBtn.textContent = 'Delete';
      delBtn.className = 'btn small danger';

      // Clicking the LI loads that film's details (bonus)
      li.addEventListener('click', () => {
        loadFilmDetails(film.id);
      });

      // Clicking delete should NOT trigger the LI click
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleDeleteFilm(film.id);
      });

      li.appendChild(titleSpan);
      li.appendChild(delBtn);
      filmsListEl.appendChild(li);
    });
  }

  // Load details for a single film and render them
  async function loadFilmDetails(filmId) {
    try {
      // Keep it simple: always fetch fresh details
      const film = await fetchJSON(`/films/${filmId}`);
      currentFilm = film;
      renderFilmDetails(film);
    } catch (err) {
      console.error('Failed to load film details', err);
    }
  }

  // Update the details panel with a film object
  function renderFilmDetails(film) {
    posterEl.src = film.poster || '';
    posterEl.alt = film.title ? `${film.title} Poster` : 'Movie Poster';
    titleEl.textContent = film.title || 'Unknown Title';
    runtimeEl.textContent = String(film.runtime || '-');
    showtimeEl.textContent = film.showtime || '-';
    descriptionEl.textContent = film.description || '';

    const available = getAvailableTickets(film);
    availableEl.textContent = String(available);

    // Enable or disable Buy button
    if (available > 0) {
      buyBtn.disabled = false;
      buyBtn.textContent = 'Buy Ticket';
    } else {
      buyBtn.disabled = true;
      buyBtn.textContent = 'Sold Out';
    }
  }

  // Update the corresponding LI styling when tickets change
  function updateListItemSoldOutState(filmId, isSoldOut) {
    const li = filmsListEl.querySelector(`li[data-id="${filmId}"]`);
    if (!li) return;
    if (isSoldOut) li.classList.add('sold-out');
    else li.classList.remove('sold-out');
  }

  // Handle clicking Buy Ticket
  async function handleBuyTicket() {
    if (!currentFilm) return;

    const available = getAvailableTickets(currentFilm);
    if (available <= 0) {
      // Should already be disabled, but guard anyway
      buyBtn.disabled = true;
      buyBtn.textContent = 'Sold Out';
      return;
    }

    // Compute the new tickets_sold (increase by 1)
    const newTicketsSold = Number(currentFilm.tickets_sold || 0) + 1;

    // Optimistically disable button to prevent double-clicks
    buyBtn.disabled = true;
    buyBtn.textContent = 'Processing...';

    try {
      // 1) Persist the tickets_sold update
      const updated = await fetchJSON(`/films/${currentFilm.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ tickets_sold: newTicketsSold }),
      });

      // Update local state and UI
      currentFilm = updated;
      // Also update the film in the films array (if present)
      films = films.map((f) => (f.id === updated.id ? updated : f));

      // 2) POST a new ticket record (simple, 1 ticket)
      // If this fails, we still keep the PATCHed state but log the error
      try {
        await fetchJSON('/tickets', {
          method: 'POST',
          body: JSON.stringify({
            film_id: String(updated.id),
            number_of_tickets: 1,
          }),
        });
      } catch (postErr) {
        console.warn('Ticket POST failed (PATCH already applied):', postErr);
      }

      // Re-render details and list item state
      renderFilmDetails(updated);
      const nowAvailable = getAvailableTickets(updated);
      updateListItemSoldOutState(updated.id, nowAvailable === 0);
    } catch (err) {
      console.error('Failed to buy ticket', err);
      // Re-enable the button to allow retry
      buyBtn.disabled = false;
      buyBtn.textContent = 'Buy Ticket';
    }
  }

  // Handle deleting a film
  async function handleDeleteFilm(filmId) {
    const li = filmsListEl.querySelector(`li[data-id="${filmId}"]`);
    if (li) li.querySelector('button')?.setAttribute('disabled', 'true');

    try {
      await fetchJSON(`/films/${filmId}`, { method: 'DELETE' });

      // Remove from local state
      films = films.filter((f) => f.id !== filmId);

      // Remove from DOM
      li?.remove();

      // If we deleted the currently shown film, show the first available one
      if (currentFilm && String(currentFilm.id) === String(filmId)) {
        if (films.length > 0) {
          // Load fresh details for the first film
          loadFilmDetails(films[0].id);
        } else {
          // Clear the details panel if nothing left
          currentFilm = null;
          clearDetailsPanel();
        }
      }
    } catch (err) {
      console.error('Failed to delete film', err);
      // Re-enable delete button on error
      li?.querySelector('button')?.removeAttribute('disabled');
    }
  }

  // Clear details when no films are left
  function clearDetailsPanel() {
    posterEl.src = '';
    posterEl.alt = 'Movie Poster';
    titleEl.textContent = 'No films available';
    runtimeEl.textContent = '-';
    showtimeEl.textContent = '-';
    availableEl.textContent = '-';
    descriptionEl.textContent = '';
    buyBtn.disabled = true;
    buyBtn.textContent = 'Buy Ticket';
  }

  // Wire up events
  document.addEventListener('DOMContentLoaded', async () => {
    // Load list and first film details
    await loadFilmsList();
    // Load the first film's details by default (id "1") to meet core deliverable
    // If it fails (e.g. not present), we try to show the first film in the fetched list
    try {
      await loadFilmDetails('1');
    } catch (e) {
      if (films.length > 0) {
        await loadFilmDetails(films[0].id);
      } else {
        clearDetailsPanel();
      }
    }
  });

  buyBtn.addEventListener('click', handleBuyTicket);
})();

