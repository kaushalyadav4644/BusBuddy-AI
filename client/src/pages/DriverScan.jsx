
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Html5QrcodeScanner } from "html5-qrcode";

import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Camera,
  Bus,
  UserRound,
  CalendarDays,
  Armchair,
  IndianRupee,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import api from "../services/api";
import "./DriverScan.css";

function DriverScan() {
  const navigate = useNavigate();

  const [result, setResult] = useState(null);
  const [processing, setProcessing] = useState(false);

  const processingRef = useRef(false);
  const scannerRef = useRef(null);

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "busbuddy-qr-reader",
      {
        fps: 10,
        qrbox: {
          width: 250,
          height: 250,
        },
        rememberLastUsedCamera: true,
        showTorchButtonIfSupported: true,
      },
      false
    );

    scannerRef.current = scanner;

    const onScanSuccess = async (decodedText) => {
      if (processingRef.current) return;

      processingRef.current = true;
      setProcessing(true);
      setResult(null);

      try {
        const response = await api.post(
          "/bookings/scan-ticket",
          {
            ticketToken: decodedText,
          }
        );

        setResult({
          type: "success",
          message: response.data.message,
          booking: response.data.booking,
        });

      } catch (err) {
        const data = err.response?.data;

        setResult({
          type: data?.alreadyCheckedIn ? "already" : "error",
          message:
            data?.message || "Unable to verify this ticket.",
          booking: data?.booking || null,
        });

      } finally {
        setProcessing(false);

        // Stop repeated camera callbacks for the same QR.
        window.setTimeout(() => {
          processingRef.current = false;
        }, 2500);
      }
    };

    const onScanFailure = () => {
      // Normal while the scanner searches for a QR code.
    };

    scanner.render(onScanSuccess, onScanFailure);

    return () => {
      scannerRef.current = null;

      scanner.clear().catch((error) => {
        console.warn("Scanner cleanup:", error);
      });
    };
  }, []);

  const handleLogout = () => {
    sessionStorage.removeItem("busbuddy-token");
    sessionStorage.removeItem("busbuddy-user");
    navigate("/login");
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  };

  const formatTime = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const scanAnother = () => {
    setResult(null);
  };

  return (
    <div className="scan-page">

      {/* HEADER */}
      <header className="scan-topbar">

        <Link to="/driver-tracking" className="scan-back">
          <ArrowLeft size={19} />
          Driver Dashboard
        </Link>

        <div className="scan-brand">
          <div className="scan-brand-icon">
            <Bus size={21} />
          </div>

          <span>
            BusBuddy <strong>AI</strong>
          </span>
        </div>

        <button
          className="scan-logout"
          onClick={handleLogout}
        >
          Logout
        </button>

      </header>

      <main className="scan-container">

        {/* PAGE HEADING */}
        <section className="scan-heading">

          <span className="scan-eyebrow">
            DRIVER PORTAL / BOARDING
          </span>

          <h1>Scan Passenger Ticket</h1>

          <p>
            Scan the passenger's BusBuddy e-ticket QR code
            to verify the booking and confirm boarding.
          </p>

        </section>

        <div className="scan-layout">

          {/* CAMERA SECTION */}
          <section className="scan-camera-card">

            <div className="scan-card-heading">

              <div className="scan-camera-icon">
                <Camera size={21} />
              </div>

              <div>
                <h2>QR Code Scanner</h2>
                <p>
                  Position the passenger's QR code inside
                  the camera frame.
                </p>
              </div>

            </div>

            <div id="busbuddy-qr-reader" />

            {processing && (
              <div className="scan-processing">
                <RefreshCw
                  size={17}
                  className="scan-spin"
                />
                Verifying passenger ticket...
              </div>
            )}

            <div className="scan-camera-tip">
              <ShieldCheck size={18} />
              Only valid tickets for your assigned bus
              can be checked in.
            </div>

          </section>

          {/* RESULT SECTION */}
          <section className="scan-result-card">

            <div className="scan-result-title">
              <h2>Verification Result</h2>
              <span>LIVE STATUS</span>
            </div>

            {!result && (
              <div className="scan-empty">

                <div className="scan-empty-icon">
                  <Camera size={30} />
                </div>

                <h3>Waiting for QR scan</h3>

                <p>
                  Scan a passenger's ticket. Booking
                  information will appear here.
                </p>

              </div>
            )}

            {result?.type === "success" && (
              <div className="scan-success">

                <div className="scan-result-icon success">
                  <CheckCircle2 size={30} />
                </div>

                <h3>Passenger Checked In!</h3>

                <p className="scan-result-message">
                  {result.message}
                </p>

                <div className="scan-reference">
                  <span>BOOKING REFERENCE</span>
                  <strong>
                    {result.booking?.bookingReference || "—"}
                  </strong>
                </div>

                <div className="scan-details">

                  <div>
                    <UserRound size={17} />
                    <span>Passenger</span>
                    <strong>
                      {result.booking?.passengerName || "—"}
                    </strong>
                  </div>

                  <div>
                    <Bus size={17} />
                    <span>Bus</span>
                    <strong>
                      {result.booking?.busNumber || "—"}
                    </strong>
                  </div>

                  <div>
                    <CalendarDays size={17} />
                    <span>Journey Date</span>
                    <strong>
                      {formatDate(result.booking?.journeyDate)}
                    </strong>
                  </div>

                  <div>
                    <Armchair size={17} />
                    <span>Seats</span>
                    <strong>
                      {result.booking?.seatNumbers?.join(", ") || "—"}
                    </strong>
                  </div>

                  <div>
                    <IndianRupee size={17} />
                    <span>Total Fare</span>
                    <strong>
                      ₹{result.booking?.totalFare ?? "—"}
                    </strong>
                  </div>

                </div>

                <div className="scan-boarded-time">
                  Checked in at{" "}
                  {formatTime(result.booking?.checkedInAt)}
                </div>

              </div>
            )}

            {(result?.type === "error" ||
              result?.type === "already") && (
              <div className="scan-error">

                <div className="scan-result-icon error">
                  <XCircle size={30} />
                </div>

                <h3>
                  {result.type === "already"
                    ? "Already Checked In"
                    : "Verification Failed"}
                </h3>

                <p>{result.message}</p>

                {result.booking?.bookingReference && (
                  <div className="scan-reference">
                    <span>BOOKING REFERENCE</span>
                    <strong>
                      {result.booking.bookingReference}
                    </strong>
                  </div>
                )}

              </div>
            )}

            <button
              className="scan-reset-button"
              onClick={scanAnother}
              disabled={processing}
            >
              <RefreshCw size={17} />
              Scan Another Ticket
            </button>

          </section>

        </div>

        {/* INSTRUCTIONS */}
        <section className="scan-instructions">

          <h3>How to verify a passenger</h3>

          <ol>
            <li>Ask the passenger to open their BusBuddy e-ticket.</li>
            <li>Ask them to show the QR code on their phone.</li>
            <li>Place the QR code inside the scanner frame.</li>
            <li>Wait for the green success message before allowing boarding.</li>
          </ol>

        </section>

      </main>

    </div>
  );
}

export default DriverScan;
