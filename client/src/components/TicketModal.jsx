import { X, Ticket, CheckCircle, Download } from "lucide-react";

function TicketModal({ ticket, error, onClose }) {
  const formatDate = (date) => {
    if (!date) return "Unavailable";

    const value = String(date).slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

    if (!match) return "Unavailable";

    const [, year, month, day] = match;

    return new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    ).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatFare = (fare) =>
    Number(fare || 0).toLocaleString("en-IN");

  return (
    <div
      className="ticket-modal-backdrop"
      onClick={onClose}
    >
      <section
        className="ticket-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ticket-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="ticket-modal-close"
          onClick={onClose}
          aria-label="Close ticket"
        >
          <X size={21} />
        </button>

        {error ? (
          <div className="ticket-modal-error">
            <h2>Ticket unavailable</h2>
            <p>{error}</p>

            <button onClick={onClose}>
              Close
            </button>
          </div>
        ) : ticket ? (
          <>
            <div className="ticket-modal-heading">
              <div className="ticket-modal-icon">
                <Ticket size={25} />
              </div>

              <div>
                <h2 id="ticket-modal-title">
                  Your E-Ticket
                </h2>

                <p>
                  Keep this QR code ready when boarding.
                </p>
              </div>
            </div>

            <div className="ticket-qr-wrap">
              <img
                src={ticket.qrCode}
                alt="BusBuddy digital ticket QR code"
                className="ticket-qr-image"
              />

              <span className="ticket-verified-label">
                <CheckCircle size={15} />
                Booking confirmed
              </span>
            </div>

            <div className="ticket-reference">
              <span>BOOKING REFERENCE</span>
              <strong>
                {ticket.bookingReference}
              </strong>
            </div>

            <div className="ticket-modal-details">
              <div>
                <span>Journey</span>
                <strong>
                  {ticket.route?.source || "—"} →{" "}
                  {ticket.route?.destination || "—"}
                </strong>
              </div>

              <div>
                <span>Travel Date</span>
                <strong>
                  {formatDate(ticket.journeyDate)}
                </strong>
              </div>

              <div>
                <span>Bus Number</span>
                <strong>
                  {ticket.bus?.busNumber || "—"}
                </strong>
              </div>

              <div>
                <span>Departure</span>
                <strong>
                  {ticket.route?.departureTime || "—"}
                </strong>
              </div>

              <div>
                <span>Seats</span>
                <strong>
                  {ticket.seatNumbers?.join(", ") || "—"}
                </strong>
              </div>

              <div>
                <span>Total Fare</span>
                <strong>
                  ₹{formatFare(ticket.totalFare)}
                </strong>
              </div>
            </div>

            <a
              className="ticket-download-button"
              href={ticket.qrCode}
              download={`BusBuddy-${ticket.bookingReference}.png`}
            >
              <Download size={17} />
              Download QR Ticket
            </a>

            <p className="ticket-modal-note">
              This QR code is your signed ticket.
              Do not share it with others.
            </p>
          </>
        ) : null}
      </section>
    </div>
  );
}

export default TicketModal;