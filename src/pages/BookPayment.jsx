import "../styles/customer.css";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createBooking } from "../api/bookings";
import { createPayment } from "../api/payments";
import { getCurrentUser } from "../api/users";
import { registerUser } from "../api/auth";

export default function BookPaymentPage() {
  const navigate = useNavigate();

  // Load booking info from localStorage (set this from BookTickets/BookTime/Seats pages later)
  const booking = useMemo(() => {
    try {
      const raw = localStorage.getItem("cinemaFlow_booking");
      return raw
        ? JSON.parse(raw)
        : {
            movieTitle: "The Last Adventure",
            genre: "Action, Sci-Fi",
            date: "Nov 25, 2024",
            time: "07:45 PM",
            theater: "Cinema Listic Downtown",
            screen: "Screen 1 - IMAX",
            seats: ["F11", "H11"],
            qty: 2,
            price: 30.0,
            tax: 2.4,
            total: 32.4,
            poster:
              "/assets/last-adventure.jpg",
          };
    } catch {
      return null;
    }
  }, []);

  const [method, setMethod] = useState("qr"); // "qr" | "bank"
  const [email, setEmail] = useState(booking?.email || "john.doe@email.com");
  const [phone, setPhone] = useState(booking?.phone || "+1 (555) 123-4567");
  const [submitting, setSubmitting] = useState(false);

  const refCode = "REF-95673988888";
  const paymentId = "PMT-67398888";
  const qrPayload = useMemo(() => {
    const payload = {
      paymentId,
      refCode,
      amount: booking?.total ?? null,
      currency: "THB",
      movie: booking?.movieTitle ?? "",
      date: booking?.date ?? "",
      time: booking?.time ?? "",
      theater: booking?.theater ?? "",
      screen: booking?.screen ?? "",
    };
    return JSON.stringify(payload);
  }, [booking, paymentId, refCode]);

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
    qrPayload
  )}`;

  function parseNameFromUser(userLike) {
    const firstName = String(userLike?.firstName || "").trim();
    const lastName = String(userLike?.lastName || "").trim();
    if (firstName && lastName) return { firstName, lastName };

    const localPart = String(userLike?.email || "").split("@")[0] || "customer";
    const cleaned = localPart.replace(/[^a-zA-Z0-9]+/g, " ").trim();
    const parts = cleaned ? cleaned.split(/\s+/) : ["Customer"];
    return {
      firstName: parts[0] || "Customer",
      lastName: parts.slice(1).join(" ") || "User"
    };
  }

  async function completeBooking() {
    if (!booking) return;

    let user = null;
    try {
      const rawUser = localStorage.getItem("cinemaFlow_user");
      user = rawUser ? JSON.parse(rawUser) : null;
    } catch {
      user = null;
    }

    if (!user?.id && !user?.email) {
      alert("Please log in again to complete booking.");
      navigate("/login");
      return;
    }

    if (!booking.showtimeId) {
      alert("Showtime not selected. Please choose time again.");
      navigate("/customer/book/time");
      return;
    }

    const seats = Array.isArray(booking.seats) ? booking.seats : [];
    if (seats.length === 0) {
      alert("Please select seats first.");
      navigate("/customer/book/seats");
      return;
    }

    try {
      setSubmitting(true);
      let resolvedUser = null;
      try {
        resolvedUser = await getCurrentUser({
          id: user?.id,
          email: user?.email
        });
      } catch (error) {
        if (!String(error?.message || "").toLowerCase().includes("user not found")) {
          throw error;
        }

        const email = String(user?.email || "").trim().toLowerCase();
        if (!email) {
          throw new Error("User not found and email is missing. Please log in again.");
        }

        const { firstName, lastName } = parseNameFromUser(user);
        const temporaryPassword = `Cinema${Date.now()}!`;

        resolvedUser = await registerUser({
          firstName,
          lastName,
          email,
          phone: String(user?.phone || phone || "").trim(),
          password: temporaryPassword,
          confirmPassword: temporaryPassword,
          role: "CUSTOMER"
        });
      }

      if (!resolvedUser?.id) {
        throw new Error("User account not found in database. Please log in again.");
      }

      localStorage.setItem("cinemaFlow_user", JSON.stringify(resolvedUser));

      const seatPrice = Number(booking.subtotal || 0) / seats.length;
      const paymentMethod = method === "bank" ? "ONLINE_BANKING" : "WALLET";
      const transactionRef = `PAY-${Date.now()}`;
      const { bookingId, paymentId } = await createBooking({
        userId: resolvedUser.id,
        showtimeId: booking.showtimeId,
        status: "CONFIRMED",
        totalAmount: Number(booking.total || 0),
        paymentMethod,
        paymentStatus: "PAID",
        transactionRef,
        seats: seats.map((seatLabel) => ({
          seatLabel,
          price: Number.isFinite(seatPrice) ? +seatPrice.toFixed(2) : 0
        }))
      });

      let savedPaymentId = paymentId;
      if (!savedPaymentId) {
        savedPaymentId = await createPayment({
          bookingId,
          amount: Number(booking.total || 0),
          method: paymentMethod,
          status: "PAID",
          transactionRef
        });
      }

      if (!savedPaymentId) {
        throw new Error("Payment was not saved. Please try again.");
      }

      const newTicket = {
        id: `TKT-${bookingId}`,
        bookingId,
        paymentId: savedPaymentId,
        movieTitle: booking.movieTitle,
        genre: booking.genre,
        date: booking.date,
        time: booking.time,
        theater: booking.theater,
        screen: booking.screen,
        seats,
        qty: booking.qty,
        subtotal: booking.subtotal,
        tax: booking.tax,
        total: booking.total,
        poster: booking.poster,
        email,
        phone,
        method,
        transactionRef,
        status: "upcoming",
        createdAt: new Date().toISOString()
      };

      const raw = localStorage.getItem("cinemaFlow_tickets");
      const tickets = raw ? JSON.parse(raw) : [];
      tickets.unshift(newTicket);
      localStorage.setItem("cinemaFlow_tickets", JSON.stringify(tickets));
      localStorage.setItem("cinemaFlow_lastTicket", JSON.stringify(newTicket));
      navigate("/customer/book/confirmed");
    } catch (err) {
      alert(err.message || "Failed to complete booking.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="cf-page">
      {/* Top header */}
      <div className="cf-bookTop">
        <button
          className="cf-bookBack"
          onClick={() => navigate("/customer/movies")}
        >
          ← Back to Movies
        </button>

        <div className="cf-bookTitle">
          <span className="cf-bookIcon">🎟️</span>
          <span>Book Tickets</span>
        </div>
      </div>

      {/* Steps */}
      <div className="cf-bookSteps">
        <div className="cf-step done">
          <div className="cf-stepDot">✓</div>
          <div>Select Movie</div>
        </div>
        <div className="cf-step done">
          <div className="cf-stepDot">✓</div>
          <div>Choose Time</div>
        </div>
        <div className="cf-step done">
          <div className="cf-stepDot">✓</div>
          <div>Select Seats</div>
        </div>
        <div className="cf-step active">
          <div className="cf-stepDot">💳</div>
          <div>Payment</div>
        </div>
      </div>

      <main className="cf-mainFull">
        <div className="cf-containerWide">
          <div className="cf-bookGrid">
            {/* LEFT */}
            <div className="cf-card cf-payLeft">
              <h3 className="cf-h3">Select Payment Method</h3>

              {/* QR Payment */}
              <button
                type="button"
                className={`cf-payMethod ${method === "qr" ? "active" : ""}`}
                onClick={() => setMethod("qr")}
              >
                <div className="cf-payMethodTop">
                  <div className="cf-payIcon">⌁</div>
                  <div>
                    <div className="cf-payTitle">QR Code Payment</div>
                    <div className="cf-muted">
                      Scan to pay via mobile banking app
                    </div>
                  </div>
                </div>

                {method === "qr" && (
                  <div className="cf-payBody">
                    <div className="cf-qrBox">
                      <img
                        className="cf-qrImage"
                        src={qrUrl}
                        alt={`QR code for ${paymentId}`}
                        loading="lazy"
                      />
                      <div className="cf-qrText">
                        <div className="cf-qrMain">
                          Scan with your banking app
                        </div>
                        <div className="cf-muted">Payment ID: {paymentId}</div>
                      </div>
                    </div>

                    <div className="cf-payNote">
                      ⚡ Instant confirmation after payment
                    </div>
                  </div>
                )}
              </button>

              {/* Bank Transfer */}
              <button
                type="button"
                className={`cf-payMethod ${method === "bank" ? "active" : ""}`}
                onClick={() => setMethod("bank")}
              >
                <div className="cf-payMethodTop">
                  <div className="cf-payIcon blue">🏦</div>
                  <div>
                    <div className="cf-payTitle">Bank Transfer</div>
                    <div className="cf-muted">Transfer to our bank account</div>
                  </div>
                </div>

                {method === "bank" && (
                  <div className="cf-payBody">
                    <div className="cf-payCard">
                      <div className="cf-payField">
                        <div className="cf-muted">Bank Name</div>
                        <div className="cf-payValue">Cinema Listic Bank</div>
                      </div>
                      <div className="cf-payField">
                        <div className="cf-muted">Account Number</div>
                        <div className="cf-payValue">1234-5678-9012-3456</div>
                      </div>
                      <div className="cf-payField">
                        <div className="cf-muted">Account Name</div>
                        <div className="cf-payValue">
                          Cinema Listic Entertainment Ltd.
                        </div>
                      </div>
                      <div className="cf-payField">
                        <div className="cf-muted">Reference Number</div>
                        <div className="cf-payValue ref">{refCode}</div>
                      </div>
                    </div>

                    <div className="cf-payHint">
                      ℹ️ Please include the reference number in your transfer
                    </div>
                  </div>
                )}
              </button>

              {/* Contact form */}
              <div className="cf-payForm">
                <label className="cf-label">
                  Email Address <span className="cf-required">*</span>
                </label>
                <input
                  className="cf-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="john.doe@email.com"
                />
                <div className="cf-muted cf-help">
                  We'll send your tickets to this email
                </div>

                <label className="cf-label">
                  Phone Number <span className="cf-required">*</span>
                </label>
                <input
                  className="cf-input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 123-4567"
                />
                <div className="cf-muted cf-help">
                  For booking confirmation and updates
                </div>
              </div>
            </div>

            {/* RIGHT */}
            <div className="cf-card cf-bookRight">
              <h3 className="cf-h3">🎟️ Booking Summary</h3>

              <div
                className="cf-bookSummaryPoster"
                style={{
                  backgroundImage: `url(${booking?.poster})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />

              <div className="cf-bookSummaryName">{booking?.movieTitle}</div>
              <div className="cf-muted">{booking?.genre}</div>

              <div className="cf-bookInfo">
                <div className="cf-bookInfoRow">
                  <span>📅 Date</span>
                  <span>{booking?.date}</span>
                </div>
                <div className="cf-bookInfoRow">
                  <span>🕒 Time</span>
                  <span>{booking?.time}</span>
                </div>
                <div className="cf-bookInfoRow">
                  <span>📍 Theater</span>
                  <span>
                    {booking?.theater}
                    <div className="cf-muted" style={{ marginTop: 4 }}>
                      {booking?.screen}
                    </div>
                  </span>
                </div>
                <div className="cf-bookInfoRow">
                  <span>👥 Seats</span>
                  <span>{(booking?.seats || []).join(", ")}</span>
                </div>
              </div>

              <div className="cf-bookBill">
                <div className="cf-bookBillRow">
                  <span>Adult × {booking?.qty}</span>
                  <span>฿{Number(booking?.subtotal || 0).toFixed(2)}</span>
                </div>
                <div className="cf-bookBillRow">
                  <span>Subtotal</span>
                  <span>฿{Number(booking?.subtotal || 0).toFixed(2)}</span>
                </div>
                <div className="cf-bookBillRow">
                  <span>Tax (8%)</span>
                  <span>฿{Number(booking?.tax || 0).toFixed(2)}</span>
                </div>
              </div>

              <div className="cf-bookTotal">
                <span>Total</span>
                <span className="cf-price">฿{Number(booking?.total || 0).toFixed(2)}</span>
              </div>

              {/* ✅ FIXED: call completeBooking() */}
              <button className="cf-greenBtn" type="button" onClick={completeBooking} disabled={submitting}>
                {submitting ? "Processing..." : "✓ Complete Booking"}
              </button>

              <button
                className="cf-grayBtn"
                type="button"
                onClick={() => navigate("/customer/book/seats")}
                style={{ marginTop: 12 }}
              >
                ← Back
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
