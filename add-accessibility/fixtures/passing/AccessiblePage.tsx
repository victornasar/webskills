"use client";

import { useId, useRef, useState } from "react";

export function AccessiblePage() {
  const emailId = useId();
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");

  function handleOpen() {
    setOpen(true);
    queueMicrotask(() => closeRef.current?.focus());
  }

  function handleClose() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <main id="main-content" tabIndex={-1}>
      <h1>Account Settings</h1>
      <h2>Profile</h2>

      <img src="/avatar.png" alt="Profile photo of Alex Rivera" />

      <p className="text-[#1f2937] bg-[#ffffff]">
        Update your email address below.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setStatus("Profile saved.");
        }}
      >
        <label htmlFor={emailId}>Email address</label>
        <input id={emailId} type="email" autoComplete="email" required />
        <button type="submit" className="outline-none focus-visible:ring-2">
          Save changes
        </button>
      </form>

      <button ref={triggerRef} type="button" onClick={handleOpen}>
        Delete account
      </button>

      <button type="button" aria-label="Close notification" onClick={() => setStatus("")}>
        <svg aria-hidden="true" viewBox="0 0 16 16" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onKeyDown={(e) => {
            if (e.key === "Escape") handleClose();
          }}
        >
          <h3 id={titleId}>Confirm deletion</h3>
          <button ref={closeRef} type="button" onClick={handleClose}>
            Cancel
          </button>
        </div>
      )}

      <div className="toast" role="status" aria-live="polite">
        {status}
      </div>
    </main>
  );
}
