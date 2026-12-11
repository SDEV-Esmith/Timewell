import { useEffect, useState, type FormEvent } from "react";
import {
  getEmployeeAvailability,
  updateEmployeeAvailability,
} from "../lib/availability.api";
import type { AvailabilityInterval } from "../types/availability";
import "../styles/AvailabilityForm.css";
import AvailabilityExceptions from "./AvailabilityExceptions";
interface AvailabilityFormProps {
  businessId: string;
  employeeId: string;
  employeeName: string;
  onClose: () => void;
  onSaved?: () => void;
}

interface DaySchedule {
  enabled: boolean;
  intervals: AvailabilityInterval[];
}

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const DEFAULT_INTERVAL: AvailabilityInterval = {
  dayOfWeek: 0,
  startTime: "09:00",
  endTime: "17:00",
};

function createEmptySchedule(): DaySchedule[] {
  return DAYS.map(() => ({
    enabled: false,
    intervals: [],
  }));
}

export default function AvailabilityForm({
  businessId,
  employeeId,

  onClose,
  onSaved,
}: AvailabilityFormProps) {
  const [schedule, setSchedule] = useState<DaySchedule[]>(createEmptySchedule);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadAvailability() {
      setLoading(true);
      setError("");

      try {
        const availability = await getEmployeeAvailability(
          businessId,
          employeeId,
        );

        if (cancelled) return;

        const updatedSchedule = createEmptySchedule();

        availability.forEach((interval) => {
          const day = updatedSchedule[interval.dayOfWeek];

          if (!day) return;

          day.enabled = true;
          day.intervals.push({
            dayOfWeek: interval.dayOfWeek,
            startTime: interval.startTime,
            endTime: interval.endTime,
          });
        });

        setSchedule(updatedSchedule);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load employee availability.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadAvailability();

    return () => {
      cancelled = true;
    };
  }, [businessId, employeeId]);

  function toggleDay(dayIndex: number) {
    setSchedule((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) return day;

        const enabled = !day.enabled;

        return {
          enabled,
          intervals: enabled
            ? day.intervals.length > 0
              ? day.intervals
              : [
                  {
                    ...DEFAULT_INTERVAL,
                    dayOfWeek: dayIndex,
                  },
                ]
            : [],
        };
      }),
    );
  }

  function updateInterval(
    dayIndex: number,
    intervalIndex: number,
    field: "startTime" | "endTime",
    value: string,
  ) {
    setSchedule((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) return day;

        return {
          ...day,
          intervals: day.intervals.map((interval, i) =>
            i === intervalIndex ? { ...interval, [field]: value } : interval,
          ),
        };
      }),
    );
  }

  function addInterval(dayIndex: number) {
    setSchedule((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) return day;

        return {
          ...day,
          intervals: [
            ...day.intervals,
            {
              dayOfWeek: dayIndex,
              startTime: "09:00",
              endTime: "17:00",
            },
          ],
        };
      }),
    );
  }

  function removeInterval(dayIndex: number, intervalIndex: number) {
    setSchedule((current) =>
      current.map((day, index) => {
        if (index !== dayIndex) return day;

        const intervals = day.intervals.filter((_, i) => i !== intervalIndex);

        return {
          enabled: intervals.length > 0,
          intervals,
        };
      }),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess(false);

    const availability = schedule.flatMap((day, dayIndex) =>
      day.enabled
        ? day.intervals.map((interval) => ({
            dayOfWeek: dayIndex,
            startTime: interval.startTime,
            endTime: interval.endTime,
          }))
        : [],
    );

    try {
      await updateEmployeeAvailability(businessId, employeeId, {
        availability,
      });

      setSuccess(true);
      onSaved?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save employee availability.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="availability-loading">Loading availability...</div>;
  }

  return (
    <div className="availability-form-container">
      <form className="availability-form" onSubmit={handleSubmit}>
        <div className="availability-days">
          {schedule.map((day, dayIndex) => (
            <div
              className={`availability-day ${day.enabled ? "is-enabled" : ""}`}
              key={DAYS[dayIndex]}
            >
              <div className="availability-day-header">
                <label className="availability-day-toggle">
                  <input
                    type="checkbox"
                    checked={day.enabled}
                    onChange={() => toggleDay(dayIndex)}
                  />
                  <span>{DAYS[dayIndex]}</span>
                </label>
                <span className="availability-day-status">
                  {day.enabled ? "Working" : "Day off"}
                </span>
              </div>
              {day.enabled && (
                <div className="availability-intervals">
                  {day.intervals.map((interval, intervalIndex) => (
                    <div className="availability-interval" key={intervalIndex}>
                      <div className="availability-time-field">
                        <label htmlFor={`start-${dayIndex}-${intervalIndex}`}>
                          Start
                        </label>
                        <input
                          id={`start-${dayIndex}-${intervalIndex}`}
                          type="time"
                          value={interval.startTime}
                          onChange={(event) =>
                            updateInterval(
                              dayIndex,
                              intervalIndex,
                              "startTime",
                              event.target.value,
                            )
                          }
                          required
                        />
                      </div>
                      <span className="availability-time-separator">to</span>
                      <div className="availability-time-field">
                        <label htmlFor={`end-${dayIndex}-${intervalIndex}`}>
                          End
                        </label>
                        <input
                          id={`end-${dayIndex}-${intervalIndex}`}
                          type="time"
                          value={interval.endTime}
                          onChange={(event) =>
                            updateInterval(
                              dayIndex,
                              intervalIndex,
                              "endTime",
                              event.target.value,
                            )
                          }
                          required
                        />
                      </div>
                      <button
                        type="button"
                        className="availability-remove-button"
                        onClick={() => removeInterval(dayIndex, intervalIndex)}
                        aria-label={`Remove ${DAYS[dayIndex]} interval`}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="availability-add-button"
                    onClick={() => addInterval(dayIndex)}
                  >
                    + Add hours
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        {error && (
          <p className="availability-message error" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="availability-message success" role="status">
            Availability saved successfully.
          </p>
        )}
        <div className="availability-form-actions">
          <button
            type="button"
            className="availability-cancel-button"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="availability-save-button"
            disabled={saving}
          >
            {saving ? "Saving..." : "Save availability"}
          </button>
        </div>
      </form>
      <AvailabilityExceptions businessId={businessId} employeeId={employeeId} />
    </div>
  );
}
