import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarCheck,
  CalendarDays,
  Clock,
  DollarSign,
  Users,
} from "lucide-react";
import { useBusiness } from "../context/BusinessContext";
import { apiRequest } from "../lib/api";
import "../styles/Dashboard.css";

type DashboardAppointment = {
  id: string;
  startAt: string;
  endAt: string;
  serviceNameSnapshot: string;
  customerName: string;
  status: string;
  employee: {
    firstName: string;
    lastName: string;
  } | null;
};

type DashboardActivity = {
  id: string;
  type: string;
  description: string | null;
  createdAt: string;
  appointment: {
    customerName: string;
    serviceNameSnapshot: string;
  };
};

type DashboardSummary = {
  stats: {
    todaysAppointments: number;
    upcomingAppointments: number;
    totalCustomers: number;
    bookedValueThisMonth: number;
  };
  todaysSchedule: DashboardAppointment[];
  recentActivity: DashboardActivity[];
};

function formatTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatDateTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function Dashboard() {
  const { activeBusiness, loading: businessLoading } = useBusiness();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (businessLoading) return;

    if (!activeBusiness) {
      setSummary(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadSummary() {
      setLoading(true);
      setError("");

      try {
        const result = await apiRequest(
          `/businesses/${activeBusiness!.id}/dashboard/summary`,
        );

        if (!cancelled) {
          setSummary(result.data as DashboardSummary);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load the dashboard.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadSummary();

    return () => {
      cancelled = true;
    };
  }, [activeBusiness, businessLoading]);

  if (businessLoading || loading) {
    return <p className="dashboard-loading">Loading your dashboard…</p>;
  }

  if (!activeBusiness) {
    return <p className="dashboard-loading">Select a business to continue.</p>;
  }

  const stats = summary
    ? [
        {
          label: "Today's appointments",
          value: String(summary.stats.todaysAppointments),
          note: "Scheduled or requested today",
          icon: CalendarCheck,
        },
        {
          label: "Upcoming appointments",
          value: String(summary.stats.upcomingAppointments),
          note: "Over the next 7 days",
          icon: CalendarDays,
        },
        {
          label: "Total customers",
          value: String(summary.stats.totalCustomers),
          note: "Based on appointment history",
          icon: Users,
        },
        {
          label: "Booked value this month",
          value: new Intl.NumberFormat(undefined, {
            style: "currency",
            currency: "USD",
          }).format(summary.stats.bookedValueThisMonth),
          note: "Confirmed and completed appointments",
          icon: DollarSign,
        },
      ]
    : [];

  return (
    <div className="overview-page">
      <div className="overview-welcome">
        <div>
          <h2>{activeBusiness.name} overview</h2>
          <p>Your business activity and appointment schedule.</p>
        </div>
        <Link className="button" to="/appointments/new">
          Create appointment
        </Link>
      </div>

      {error && (
        <p className="dashboard-error" role="alert">
          {error}
        </p>
      )}

      {summary && (
        <>
          <section className="stats-grid">
            {stats.map((stat) => {
              const Icon = stat.icon;

              return (
                <div className="card stat-card" key={stat.label}>
                  <div className="stat-top">
                    <span>{stat.label}</span>
                    <div className="stat-icon">
                      <Icon size={19} />
                    </div>
                  </div>

                  <h3>{stat.value}</h3>
                  <span className="stat-change">{stat.note}</span>
                </div>
              );
            })}
          </section>

          <section className="overview-grid">
            <div className="card schedule-card">
              <div className="section-heading">
                <div>
                  <h3>Today’s schedule</h3>
                  <p>
                    {summary.todaysSchedule.length} active appointments in{" "}
                    {activeBusiness.timezone}
                  </p>
                </div>

                <Link className="text-button" to="/appointments">
                  View requests
                </Link>
              </div>

              {summary.todaysSchedule.length === 0 ? (
                <div className="empty-state">
                  <Clock size={28} />
                  <p>No appointments scheduled for today.</p>
                </div>
              ) : (
                <div className="schedule-list">
                  {summary.todaysSchedule.map((appointment) => (
                    <article className="schedule-row" key={appointment.id}>
                      <time className="schedule-time">
                        {formatTime(
                          appointment.startAt,
                          activeBusiness.timezone,
                        )}
                      </time>
                      <div className="schedule-main">
                        <strong>{appointment.serviceNameSnapshot}</strong>
                        <span>
                          {appointment.customerName}
                          {appointment.employee
                            ? ` · ${appointment.employee.firstName} ${appointment.employee.lastName}`
                            : ""}
                        </span>
                      </div>
                      <span
                        className={`schedule-status status-${appointment.status.toLowerCase()}`}
                      >
                        {appointment.status.replaceAll("_", " ")}
                      </span>
                    </article>
                  ))}
                </div>
              )}
            </div>

            <div className="card activity-card">
              <div className="section-heading">
                <div>
                  <h3>Recent activity</h3>
                  <p>Latest appointment updates</p>
                </div>
              </div>

              {summary.recentActivity.length === 0 ? (
                <div className="empty-state">
                  <CalendarDays size={28} />
                  <p>Recent activity will appear here.</p>
                </div>
              ) : (
                <div className="activity-list">
                  {summary.recentActivity.map((activity) => (
                    <article className="activity-row" key={activity.id}>
                      <span className="activity-type">
                        {activity.type.replaceAll("_", " ")}
                      </span>
                      <strong>
                        {activity.appointment.serviceNameSnapshot}
                      </strong>
                      <span>{activity.appointment.customerName}</span>
                      <time>
                        {formatDateTime(
                          activity.createdAt,
                          activeBusiness.timezone,
                        )}
                      </time>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default Dashboard;
