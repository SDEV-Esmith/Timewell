import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";
import { useBusiness } from "../context/BusinessContext";
import "../styles/Settings.css";

type BusinessProfile = {
  name: string;
  slug: string;
  email: string;
  phone: string;
  description: string;
  timezone: string;
};

function Settings() {
  const { activeBusiness, refreshBusinesses } = useBusiness();

  const [bookingSaving, setBookingSaving] = useState(false);
  const [bookingError, setBookingError] = useState("");

  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [deletePhrase, setDeletePhrase] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const isOwner =
    activeBusiness?.memberships.some(
      (membership) => membership.role === "OWNER",
    ) ?? false;

  useEffect(() => {
    if (!activeBusiness || !isOwner) {
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    const businessId = activeBusiness.id;
    let cancelled = false;

    async function loadProfile() {
      setProfileLoading(true);
      setProfileError("");

      try {
        const result = await apiRequest(`/businesses/${businessId}/profile`);
        const business = result.business;

        if (!cancelled) {
          setProfile({
            name: business.name ?? "",
            slug: business.slug ?? "",
            email: business.email ?? "",
            phone: business.phone ?? "",
            description: business.description ?? "",
            timezone: business.timezone ?? "",
          });
        }
      } catch (err) {
        if (!cancelled) {
          setProfileError(
            err instanceof Error
              ? err.message
              : "Unable to load the business profile.",
          );
        }
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    }

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [activeBusiness, isOwner]);

  async function updateEmployeeChoice(enabled: boolean) {
    if (!activeBusiness) return;

    setBookingSaving(true);
    setBookingError("");

    try {
      await apiRequest(`/businesses/${activeBusiness.id}/booking-settings`, {
        method: "PATCH",
        body: JSON.stringify({
          allowCustomerToChooseEmployee: enabled,
        }),
      });

      await refreshBusinesses();
    } catch (err) {
      setBookingError(
        err instanceof Error ? err.message : "Unable to save this setting",
      );
    } finally {
      setBookingSaving(false);
    }
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeBusiness || !profile) return;

    setProfileSaving(true);
    setProfileError("");
    setProfileSuccess("");

    try {
      const result = await apiRequest(
        `/businesses/${activeBusiness.id}/profile`,
        {
          method: "PATCH",
          body: JSON.stringify(profile),
        },
      );

      const business = result.business;

      setProfile({
        name: business.name ?? "",
        slug: business.slug ?? "",
        email: business.email ?? "",
        phone: business.phone ?? "",
        description: business.description ?? "",
        timezone: business.timezone ?? "",
      });

      await refreshBusinesses();
      setProfileSuccess("Business profile saved.");
    } catch (err) {
      setProfileError(
        err instanceof Error
          ? err.message
          : "Unable to save the business profile.",
      );
    } finally {
      setProfileSaving(false);
    }
  }

  async function deleteAccount() {
    if (deletePhrase !== "DELETE ACCOUNT") {
      setDeleteError("Type DELETE ACCOUNT exactly to continue.");
      return;
    }

    setDeleteLoading(true);
    setDeleteError("");

    try {
      await apiRequest("/auth/account", {
        method: "DELETE",
        body: JSON.stringify({ confirmation: deletePhrase }),
      });

      window.location.assign("/login");
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete the account.",
      );
      setDeleteLoading(false);
    }
  }

  if (!activeBusiness) {
    return (
      <section className="settings-page">
        <h1>Settings</h1>
        <p>Select a business to manage its settings.</p>
      </section>
    );
  }

  return (
    <section className="settings-page">
      <h1>Business settings</h1>
      <p className="settings-intro">
        Manage your business details and booking preferences.
      </p>

      <section className="settings-card">
        <h2>Business profile</h2>
        <p className="settings-card-intro">
          These details appear on your public booking page. The contact email
          receives new booking request alerts.
        </p>

        {!isOwner ? (
          <p className="settings-note">
            Only the business owner can manage the business profile.
          </p>
        ) : profileLoading ? (
          <p className="settings-note">Loading business profile…</p>
        ) : profile ? (
          <form className="profile-form" onSubmit={saveProfile}>
            <label className="profile-field">
              <span>Business name</span>
              <input
                required
                minLength={2}
                maxLength={100}
                value={profile.name}
                onChange={(event) =>
                  setProfile({ ...profile, name: event.target.value })
                }
              />
            </label>

            <label className="profile-field">
              <span>Business contact email</span>
              <input
                type="email"
                maxLength={255}
                value={profile.email}
                onChange={(event) =>
                  setProfile({ ...profile, email: event.target.value })
                }
                placeholder="you@example.com"
              />
            </label>

            <label className="profile-field">
              <span>Phone</span>
              <input
                type="tel"
                maxLength={30}
                value={profile.phone}
                onChange={(event) =>
                  setProfile({ ...profile, phone: event.target.value })
                }
                placeholder="Optional"
              />
            </label>

            <label className="profile-field">
              <span>Timezone</span>
              <input
                required
                maxLength={100}
                value={profile.timezone}
                onChange={(event) =>
                  setProfile({ ...profile, timezone: event.target.value })
                }
                placeholder="America/New_York"
              />
              <small>Use an IANA timezone, such as America/New_York.</small>
            </label>

            <label className="profile-field profile-field-wide">
              <span>Description</span>
              <textarea
                maxLength={2000}
                rows={4}
                value={profile.description}
                onChange={(event) =>
                  setProfile({ ...profile, description: event.target.value })
                }
                placeholder="A short description shown on your booking page"
              />
            </label>

            <div className="profile-field profile-field-wide">
              <span>Public booking page</span>
              <code className="booking-slug">/{profile.slug}</code>
            </div>

            {profileError && (
              <p className="settings-error profile-field-wide" role="alert">
                {profileError}
              </p>
            )}

            {profileSuccess && (
              <p className="settings-success profile-field-wide" role="status">
                {profileSuccess}
              </p>
            )}

            <div className="profile-field-wide">
              <button
                className="settings-save-button"
                type="submit"
                disabled={profileSaving}
              >
                {profileSaving ? "Saving…" : "Save business profile"}
              </button>
            </div>
          </form>
        ) : (
          <p className="settings-error" role="alert">
            {profileError || "Unable to load the business profile."}
          </p>
        )}
      </section>

      <section className="settings-card">
        <h2>Booking settings</h2>
        <p className="settings-card-intro">
          Choose how customers are matched with your team.
        </p>

        <label className="settings-toggle-row">
          <span>
            <strong>Let customers choose an employee</strong>
            <small>
              When enabled, customers can choose from employees available for
              their service. When disabled, Timewell assigns an available
              employee without showing the customer who it is.
            </small>
          </span>

          <input
            type="checkbox"
            checked={activeBusiness.allowCustomerToChooseEmployee}
            disabled={!isOwner || bookingSaving}
            onChange={(event) =>
              updateEmployeeChoice(event.currentTarget.checked)
            }
          />
        </label>

        {!isOwner && (
          <p className="settings-note">
            Only the business owner can change this setting.
          </p>
        )}

        {bookingSaving && <p className="settings-note">Saving…</p>}
        {bookingError && (
          <p className="settings-error" role="alert">
            {bookingError}
          </p>
        )}
      </section>
      <section className="settings-card delete-account-card">
        <h2>Delete account</h2>
        <p className="settings-card-intro">
          This permanently deletes your Timewell account, removes your access to
          other businesses, and deletes every business you own with its related
          appointments, employees, and settings. This cannot be undone.
        </p>

        <label className="profile-field delete-account-field">
          <span>Type DELETE ACCOUNT to confirm</span>
          <input
            value={deletePhrase}
            onChange={(event) => setDeletePhrase(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            disabled={deleteLoading}
          />
        </label>

        {deleteError && (
          <p className="settings-error" role="alert">
            {deleteError}
          </p>
        )}

        <button
          className="delete-account-button"
          type="button"
          disabled={deleteLoading || deletePhrase !== "DELETE ACCOUNT"}
          onClick={() => void deleteAccount()}
        >
          {deleteLoading ? "Deleting account…" : "Delete account permanently"}
        </button>
      </section>
    </section>
  );
}

export default Settings;
