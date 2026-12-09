import { StrictMode, useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

type Seat = {
  number: number;
  status: "free" | "held" | "booked";
  holdId: string | null;
  holderName: string | null;
  heldUntil: string | null;
};
type Payment = { transactionId: string; status: string; amount: number };
const api = async <T,>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(path, {
    headers: { "content-type": "application/json" },
    ...init,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "Something went wrong");
  return body;
};

function App() {
  const [seats, setSeats] = useState<Seat[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [hold, setHold] = useState<{
    holdId: string;
    seatNumber: number;
    heldUntil: string;
  } | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [duplicateMessage, setDuplicateMessage] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const loadSeats = useCallback(async () => {
    try {
      setSeats(await api<Seat[]>("/api/seats"));
    } catch (error) {
      setMessage((error as Error).message);
    }
  }, []);
  useEffect(() => {
    void loadSeats();
    const timer = setInterval(loadSeats, 10000);
    return () => clearInterval(timer);
  }, [loadSeats]);
  const counts = useMemo(
    () =>
      seats.reduce(
        (acc, seat) => ({ ...acc, [seat.status]: acc[seat.status] + 1 }),
        { free: 0, held: 0, booked: 0 },
      ),
    [seats],
  );
  const submitHold = async () => {
    if (!selected || !name.trim())
      return setMessage("Choose a seat and enter your name first.");
    setLoading(true);
    setMessage("");
    try {
      const result = await api<{
        holdId: string;
        number: number;
        heldUntil: string;
      }>("/api/holds", {
        method: "POST",
        body: JSON.stringify({ seatNumber: selected, name }),
      });
      setHold({
        holdId: result.holdId,
        seatNumber: result.number,
        heldUntil: result.heldUntil,
      });
      await loadSeats();
    } catch (error) {
      setMessage((error as Error).message);
      await loadSeats();
    } finally {
      setLoading(false);
    }
  };
  const pay = async (isDuplicate = false) => {
    if (!hold) return;
    const hadPayment = Boolean(payment);
    setLoading(true);
    setMessage("");
    try {
      const result = await api<Payment>("/api/payments", {
          method: "POST",
          body: JSON.stringify({ holdId: hold.holdId, amount: 499 }),
        });
      setPayment(result);
      setDuplicateMessage(isDuplicate
        ? hadPayment
          ? "Duplicate request received — existing transaction returned."
          : "No previous payment existed; this request created the first transaction."
        : "");
      await loadSeats();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <main>
      <header>
        <div className="eyebrow">APPTAINS · FULL STACK CHALLENGE</div>
        <h1>Seat booking, built for the rush.</h1>
        <p>
          A focused reservation flow with database-backed holds and idempotent
          payments.
        </p>
      </header>
      <section className="shell">
        <div className="section-heading">
          <div>
            <div className="eyebrow blue">LIVE INVENTORY</div>
            <h2>Choose your seat</h2>
          </div>
          <button className="refresh" onClick={() => void loadSeats()}>
            ↻ Refresh
          </button>
        </div>
        <div className="legend">
          <span>
            <i className="dot free" /> Available <b>{counts.free}</b>
          </span>
          <span>
            <i className="dot held" /> Held <b>{counts.held}</b>
          </span>
          <span>
            <i className="dot booked" /> Booked <b>{counts.booked}</b>
          </span>
        </div>
        <div className="seat-grid">
          {seats.map((seat) => (
            <button
              key={seat.number}
              disabled={seat.status !== "free" || Boolean(hold)}
              className={`seat ${seat.status} ${selected === seat.number ? "selected" : ""}`}
              onClick={() => setSelected(seat.number)}
            >
              {String(seat.number).padStart(2, "0")}
            </button>
          ))}
        </div>
        <div className="booking-panel">
          <div>
            <div className="eyebrow blue">YOUR DETAILS</div>
            <h2>
              {hold
                ? `Seat ${String(hold.seatNumber).padStart(2, "0")} is yours`
                : "Hold a seat for 5 minutes"}
            </h2>
            <p>
              {hold
                ? `Held for ${name}. Complete payment below to confirm it.`
                : "Select any available seat, then tell us who it is for."}
            </p>
          </div>
          {!hold && (
            <div className="form-row">
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your full name"
              />
              <button
                className="primary"
                disabled={loading}
                onClick={() => void submitHold()}
              >
                Hold seat <span>→</span>
              </button>
            </div>
          )}
          {hold && !payment && (
            <div className="payment-row">
              <div className="amount">
                <small>TOTAL</small>
                <strong>₹499</strong>
              </div>
              <button
                className="primary"
                disabled={loading}
                onClick={() => void pay()}
              >
                Pay now <span>→</span>
              </button>
            </div>
          )}
          {payment && (
            <div className="success">
              <span>✓</span>
              <div>
                <strong>Payment confirmed</strong>
                <small>
                  {payment.transactionId} · Retrying this request returns the
                  same transaction.
                </small>
              </div>
              <button
                className="secondary"
                disabled={loading}
                onClick={() => void pay(true)}
              >
                Send duplicate
              </button>
              {duplicateMessage && <small className="duplicate-message">{duplicateMessage}</small>}
            </div>
          )}
          {message && <div className="message">{message}</div>}
        </div>
      </section>
      <footer>
        <span>PostgreSQL · Drizzle ORM · Hono · React</span>
        <span>Seat inventory updates every 10 seconds</span>
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
