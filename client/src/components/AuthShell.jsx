import { useState } from "react";

const APP_NAME = "Your App"; // replace with the client's product name

export default function AuthShell({ title, subtitle, children }) {
  return (
    <main className="ui-page">
      <div className="ui-card">
        <div className="ui-art" aria-hidden="true">
          <div className="ui-scene">
            {[0, 1, 2].map((n) => (
              <div key={n} className={`ui-slab ui-slab-${n}`} />
            ))}
          </div>
          <svg className="ui-key" viewBox="0 0 120 220">
            <defs>
              <linearGradient id="ui-metal" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ffffff" />
                <stop offset=".45" stopColor="#8fd0ff" />
                <stop offset="1" stopColor="#2432b8" />
              </linearGradient>
            </defs>
            <g
              fill="none"
              stroke="url(#ui-metal)"
              strokeWidth="18"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="60" cy="52" r="36" />
              <path d="M60 90v112M60 165h30M60 198h22" />
            </g>
          </svg>
        </div>
        <section className="ui-box">
          <strong className="ui-brand">{APP_NAME}</strong>
          <h1>{title}</h1>
          <p className="ui-muted">{subtitle}</p>
          {children}
        </section>
      </div>
    </main>
  );
}

export function Field({ label, name, type = "text", ...props }) {
  const [shown, setShown] = useState(false);
  const secret = type === "password";
  return (
    <div className="ui-field">
      <label htmlFor={name}>{label}</label>
      <div>
        <input
          id={name}
          name={name}
          type={secret && shown ? "text" : type}
          required
          {...props}
        />
        {secret && (
          <button
            type="button"
            onClick={() => setShown(!shown)}
            aria-label={`${shown ? "Hide" : "Show"} ${label.toLowerCase()}`}
          >
            {shown ? "Hide" : "Show"}
          </button>
        )}
      </div>
    </div>
  );
}
