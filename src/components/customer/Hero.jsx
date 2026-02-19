import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { listMovies } from "../../api/movies";

const FALLBACK_FEATURED_MOVIE = {
  id: null,
  title: "The Last Adventure",
  desc:
    "An epic journey through space and time. Experience the ultimate adventure in stunning 4K with Dolby Atmos sound. A cinematic masterpiece that will leave you breathless.",
  age: "PG-13",
  duration: "2h 15m",
  status: "Now Showing",
  rating: 4.5,
  image:
    "/assets/last-adventure.jpg",
};

function toDuration(minutes) {
  const value = Number(minutes || 0);
  if (!value || value < 1) return "-";
  const h = Math.floor(value / 60);
  const m = value % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function mapFeatured(movie) {
  return {
    id: movie.id,
    title: movie.title || FALLBACK_FEATURED_MOVIE.title,
    desc: movie.description || FALLBACK_FEATURED_MOVIE.desc,
    age: movie.rating || "PG",
    duration: toDuration(movie.duration_min),
    status: movie.status === "NOW_SHOWING" ? "Now Showing" : "Coming Soon",
    rating: movie.rating || "NR",
    image: movie.poster_url || FALLBACK_FEATURED_MOVIE.image
  };
}

export default function Hero() {
  const navigate = useNavigate();
  const [featuredMovie, setFeaturedMovie] = useState(FALLBACK_FEATURED_MOVIE);

  useEffect(() => {
    let mounted = true;

    async function loadFeaturedMovie() {
      try {
        const movies = await listMovies({ status: "NOW_SHOWING", limit: 1 });
        if (!mounted || movies.length === 0) return;
        setFeaturedMovie(mapFeatured(movies[0]));
      } catch (_error) {
      }
    }

    loadFeaturedMovie();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <section className="cf-hero">
      <div className="cf-hero__left">
        <div className="cf-heroPill">
          <span className="cf-heroPill__icon">⭐</span>
          Featured This Week
        </div>

        <h1 className="cf-heroTitle">
          {featuredMovie.title}
        </h1>

        <p className="cf-heroDesc">{featuredMovie.desc}</p>

        <div className="cf-heroMeta">
          <span className="cf-heroTag">{featuredMovie.age}</span>

          <span className="cf-heroMetaItem">
            <span className="cf-heroMetaIcon">🕒</span>
            {featuredMovie.duration}
          </span>

          <span className="cf-heroMetaItem">
            <span className="cf-heroMetaIcon">📅</span>
            {featuredMovie.status}
          </span>

          <span className="cf-heroMetaItem">
            <span className="cf-heroMetaIcon">⭐</span>
            {featuredMovie.rating}{" "}
            <span className="cf-heroMetaMuted">/ 5</span>
          </span>
        </div>

        <div className="cf-heroActions">
          {/* ✅ CONNECTED TO BookTicketsPage */}
          <button
            className="cf-heroBtn cf-heroBtn--primary"
            type="button"
            onClick={() => navigate("/customer/book")}
          >
            <span className="cf-heroBtnIcon">▶</span>
            Book Tickets Now
          </button>

          <button
            className="cf-heroBtn cf-heroBtn--secondary"
            type="button"
            onClick={() =>
              featuredMovie.id
                ? navigate(`/customer/movies/${featuredMovie.id}`)
                : navigate("/customer/movies")
            }
          >
            <span className="cf-heroBtnIcon">ⓘ</span>
            More Info
          </button>
        </div>
      </div>

      <div className="cf-hero__right">
        <div className="cf-heroGlow" />
        <div className="cf-heroPosterWrap">
          <img
            className="cf-heroPoster"
            src={featuredMovie.image}
            alt={featuredMovie.title}
            onError={(e) => {
              e.currentTarget.src = FALLBACK_FEATURED_MOVIE.image;
            }}
          />
        </div>
      </div>
    </section>
  );
}
