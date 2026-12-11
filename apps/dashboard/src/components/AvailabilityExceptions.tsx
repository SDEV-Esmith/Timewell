import { useEffect, useState } from "react";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
import {
  getEmployeeAvailabilityExceptions,
  createEmployeeAvailabilityExceptions,
  deleteEmployeeAvailabilityException,
} from "../lib/availability-exception.api";
import type { AvailabilityException } from "../types/availability-exception";
import "../styles/AvailabilityExceptions.css";

interface AvailabilityExceptionsProps {
  businessId: string;
  employeeId: string;
}

export default function AvailabilityExceptions({
  businessId,
  employeeId,
}: AvailabilityExceptionsProps) {
  const [exceptions, setExceptions] = useState<AvailabilityException[]>([]);
  const [date, setDate] = useState("");
  const [type, setType] = useState<"CLOSED" | "CUSTOM_HOURS">("CLOSED");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [reason, setReason] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function loadExceptions() {
    try {
      setLoading(true);
      setError("");

      const data = await getEmployeeAvailabilityExceptions(
        businessId,
        employeeId,
      );

      setExceptions(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load availability exceptions.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadExceptions();
  }, [businessId, employeeId]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!date) {
      setError("Please select a date.");
      return;
    }

    if (type === "CUSTOM_HOURS" && startTime >= endTime) {
      setError("End time must be later than start time.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      const exception = {
        date,
        type,
        ...(type === "CUSTOM_HOURS" ? { startTime, endTime } : {}),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      };

      await createEmployeeAvailabilityExceptions(businessId, employeeId, {
        exceptions: [exception],
      });

      setDate("");
      setType("CLOSED");
      setStartTime("09:00");
      setEndTime("17:00");
      setReason("");

      await loadExceptions();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save this exception.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(exceptionId: string) {
    try {
      setDeletingId(exceptionId);
      setError("");

      await deleteEmployeeAvailabilityException(
        businessId,
        employeeId,
        exceptionId,
      );

      setExceptions((current) =>
        current.filter((exception) => exception.id !== exceptionId),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete this exception.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  function formatDate(value: string) {
    const dateValue = value.slice(0, 10);
    return new Date(`${dateValue}T00:00:00`).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  return (
    <section className="availability-exceptions">
      <div className="availability-section-heading">
        <div>
          <h4>Exceptions</h4>
          <p>Change this employee's hours for specific dates.</p>
        </div>
      </div>

      <form className="exception-form" onSubmit={handleSubmit}>
        <div className="exception-form-row">
          <label className="exception-field">
            <span>Date</span>
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </label>

          <label className="exception-field">
            <span>Availability</span>
            <select
              value={type}
              onChange={(event) =>
                setType(event.target.value as "CLOSED" | "CUSTOM_HOURS")
              }
            >
              <option value="CLOSED">Closed</option>
              <option value="CUSTOM_HOURS">Custom hours</option>
            </select>
          </label>
        </div>

        {type === "CUSTOM_HOURS" && (
          <div className="exception-form-row">
            <label className="exception-field">
              <span>Start time</span>
              <input
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                required
              />
            </label>

            <label className="exception-field">
              <span>End time</span>
              <input
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                required
              />
            </label>
          </div>
        )}

        <label className="exception-field">
          <span>
            Reason <small>(optional)</small>
          </span>
          <input
            type="text"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. Holiday, vacation, special hours"
            maxLength={255}
          />
        </label>

        {error && <p className="exception-error">{error}</p>}

        <button
          type="submit"
          className="exception-add-button"
          disabled={saving}
        >
          <Plus size={16} />
          {saving ? "Saving..." : "Add exception"}
        </button>
      </form>

      <div className="exception-list">
        <h5>Scheduled exceptions</h5>

        {loading ? (
          <p className="exception-empty">Loading exceptions...</p>
        ) : exceptions.length === 0 ? (
          <div className="exception-empty">
            <CalendarDays size={20} />
            <p>No date-specific exceptions yet.</p>
          </div>
        ) : (
          exceptions.map((exception) => (
            <div className="exception-item" key={exception.id}>
              <div className="exception-item-info">
                <strong>{formatDate(exception.date)}</strong>
                <span>
                  {exception.type === "CLOSED"
                    ? "Closed"
                    : `${exception.startTime} – ${exception.endTime}`}
                </span>
                {exception.reason && <small>{exception.reason}</small>}
              </div>

              <button
                type="button"
                className="exception-delete-button"
                onClick={() => handleDelete(exception.id)}
                disabled={deletingId === exception.id}
                aria-label="Delete exception"
                title="Delete exception"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
