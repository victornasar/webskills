"use client";

import { useState } from "react";

export function BrokenDialog() {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <section>
      <h1>Settings</h1>
      <h3>Account Details</h3>

      {/* Missing alt */}
      <img src="/avatar.png" />

      {/* Missing programmatic label */}
      <input type="text" placeholder="Display name" />

      {/* Low contrast arbitrary Tailwind hex (#aaaaaa on #ffffff = 2.32:1) */}
      <p className="text-[#aaaaaa] bg-[#ffffff]">Muted caption text</p>

      {/* Keyboard-inaccessible clickable div */}
      <div onClick={() => setOpen(true)} className="cursor-pointer">
        Open confirmation
      </div>

      {/* Icon-only button missing accessible name */}
      <button type="button" onClick={() => setSaved(true)}>
        <svg aria-hidden="true" viewBox="0 0 16 16" />
      </button>

      {/* Broken dialog: no aria-modal, no aria-labelledby/label, no Escape or focus management */}
      {open && (
        <div role="dialog" className="fixed inset-0 bg-black/50">
          <p>Are you sure?</p>
          <button type="button" onClick={() => setOpen(false)}>
            Confirm
          </button>
        </div>
      )}

      {/* Missing status announcement */}
      {saved && <div className="toast">Settings saved</div>}
    </section>
  );
}
