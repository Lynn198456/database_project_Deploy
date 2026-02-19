import "../styles/movieDetail.css";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { getMovie } from "../api/movies";
import { listShowtimes } from "../api/showtimes";

const FALLBACK_POSTER =
  "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=60";

function toDuration(minutes) {
  const value = Number(minutes || 0);
  if (!value || value < 1) return "-";
  const h = Math.floor(value / 60);
  const m = value % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function mapShowtime(row) {
  const start = new Date(row.start_time);
  return {
    id: row.id,
    time: Number.isNaN(start.getTime())
      ? "-"
      : start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    date: Number.isNaN(start.getTime()) ? "-" : start.toLocaleDateString(),
    type: row.format || "Standard",
    price: Number(row.price || 0),
    location: row.theater_name || "Cinema",
    screen: row.screen_name || "Screen",
    seats: Number(row.screen_total_seats || 0)
  };
}

export default function MovieDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [movie, setMovie] = useState(null);
  const [showtimes, setShowtimes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadDetails() {
      try {
        setLoading(true);
        setError("");

        const movieId = Number.parseInt(id || "", 10);
        if (Number.isNaN(movieId) || movieId < 1) {
          throw new Error("Invalid movie id.");
        }

        const [movieRow, showtimeRows] = await Promise.all([
          getMovie(movieId),
          listShowtimes({ movieId, limit: 200 })
        ]);

        if (!mounted) return;

        setMovie({
          id: movieRow.id,
          title: movieRow.title || "Movie",
          genre: movieRow.description || "General",
          rating: movieRow.rating || "NR",
          duration: toDuration(movieRow.duration_min),
          age: movieRow.rating || "PG",
          poster: movieRow.poster_url || FALLBACK_POSTER
        });
        setShowtimes(showtimeRows.map(mapShowtime));
      } catch (err) {
        if (!mounted) return;
        setError(err.message || "Failed to load movie details.");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadDetails();

    return () => {
      mounted = false;
    };
  }, [id]);

  const safeMovie = useMemo(
    () =>
      movie || {
        id: id || "unknown",
        title: "Movie",
        genre: "Genre",
        rating: "NR",
        duration: "-",
        age: "-",
        poster: FALLBACK_POSTER
      },
    [id, movie]
  );

  function onClose() {
    navigate(-1);
  }

  function onBook(showtime) {
    const bookingDraft = {
      movieId: safeMovie.id,
      movieTitle: safeMovie.title,
      genre: safeMovie.genre,
      poster: safeMovie.poster,
      rating: safeMovie.rating,
      duration: safeMovie.duration,
      age: safeMovie.age,
      showtimeId: showtime.id,
      dateLabel: showtime.date,
      time: showtime.time,
      type: showtime.type,
      price: showtime.price,
      location: showtime.location,
      screen: showtime.screen,
      seatsAvailable: showtime.seats
    };

    localStorage.setItem("cinemaFlow_booking", JSON.stringify(bookingDraft));
    navigate("/customer/book/time");
  }

  return (
    <div className="md-overlay">
      <div className="md-card">
        <div className="md-header">
          <img className="md-poster" src={safeMovie.poster} alt={safeMovie.title} />

          <div className="md-titleArea">
            <h2 className="md-title">{safeMovie.title}</h2>
            <p className="md-sub">{safeMovie.genre}</p>

            <div className="md-metaRow">
              <span className="md-metaItem">
                <span className="md-ico">⏱</span> {safeMovie.duration}
              </span>
              <span className="md-metaItem">
                <span className="md-ico">⭐</span> {safeMovie.rating}
              </span>
              <span className="md-pill md-age">{safeMovie.age}</span>
            </div>
          </div>

          <button className="md-x" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="md-sectionTitle">
          <span className="md-ico">📅</span>
          <span>Available Showtimes</span>
        </div>

        {error && <div className="md-empty">{error}</div>}
        {loading ? (
          <div className="md-empty">Loading movie details from database...</div>
        ) : showtimes.length === 0 ? (
          <div className="md-empty">No showtimes available for this movie.</div>
        ) : (
          <div className="md-list">
            {showtimes.map((s) => (
              <div key={s.id} className="md-row">
                <div className="md-left">
                  <div className="md-time">{s.time}</div>
                  <div className="md-pill md-type">{s.type}</div>
                  <div className="md-price">฿{Number(s.price).toFixed(2)}</div>
                </div>

                <div className="md-mid">
                  <div className="md-info">
                    <span className="md-dot">📍</span> {s.location}
                  </div>
                  <div className="md-info">
                    <span className="md-dot">🎟</span> {s.screen}
                    <span className="md-seats">{s.seats} seats</span>
                  </div>
                </div>

                <div className="md-right">
                  <button className="md-bookBtn" type="button" onClick={() => onBook(s)}>
                    ▶ Book Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <button className="md-closeBtn" onClick={onClose} type="button">
          Close
        </button>
      </div>
    </div>
  );
}
