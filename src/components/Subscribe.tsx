import { useState } from "react";
import { Check, Mail, Send } from "lucide-react";
import { NEWSROOM_PUBLIC_API, SECTIONS } from "../lib/data";

const FREQUENCIES = [
  { id: "daily", label: "Daily digest" },
  { id: "weekly", label: "Weekly roundup" },
];

export function Subscribe() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [frequency, setFrequency] = useState("daily");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) {
      setState("error");
      setMsg("Please enter a valid email address.");
      return;
    }
    setState("sending");
    setMsg("");
    try {
      const res = await fetch(NEWSROOM_PUBLIC_API + "?resource=subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          display_name: name.trim(),
          sections: [...selected],
          frequency,
          status: "subscribe",
          source: "site",
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setState("done");
        setMsg(data.action === "subscribed" ? "Subscribed! Check your inbox to confirm." : "You're already subscribed — preferences updated.");
        setEmail("");
        setName("");
        setSelected(new Set());
      } else {
        setState("error");
        setMsg(data.error || "Could not subscribe. Please try again.");
      }
    } catch {
      setState("error");
      setMsg("Network error. Please try again.");
    }
  };

  if (state === "done") {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4">
        <Check className="h-5 w-5 shrink-0 text-emerald-700" strokeWidth={2.5} />
        <p className="text-[14px] font-semibold text-emerald-900">{msg}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (state === "error") { setState("idle"); setMsg(""); } }}
          placeholder="Your email address"
          autoComplete="email"
          aria-label="Email address"
          className="h-11 min-w-0 flex-1 border border-line bg-paper px-3.5 text-[15px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
        />
        <button
          type="submit"
          disabled={state === "sending"}
          className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-[15px] font-bold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
        >
          {state === "sending" ? (
            <>Sending...</>
          ) : (
            <>
              <Send className="h-4 w-4" strokeWidth={2.5} />
              Subscribe
            </>
          )}
        </button>
      </div>
      {msg && state === "error" && (
        <p className="text-[13px] text-red-600">{msg}</p>
      )}
      <div>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Display name (optional)"
          aria-label="Display name"
          className="h-9 w-full border border-line bg-paper px-3 text-[13px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
        />
      </div>
      <div>
        <p className="mb-1.5 text-[12px] font-bold uppercase tracking-wide text-muted">
          Choose your sections
        </p>
        <div className="flex flex-wrap gap-1.5">
          {SECTIONS.map((s) => {
            const active = selected.has(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => toggle(s.id)}
                className={"rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors " + (active ? "border-brand bg-brand-tint text-brand" : "border-line bg-paper text-muted hover:border-brand/50 hover:text-ink")}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[12px] font-bold uppercase tracking-wide text-muted">
          Update frequency
        </p>
        <div className="flex gap-2">
          {FREQUENCIES.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFrequency(f.id)}
              className={"h-9 rounded-lg border px-4 text-[13px] font-medium transition-colors " + (frequency === f.id ? "border-brand bg-brand-tint text-brand" : "border-line bg-paper text-muted hover:border-brand/50 hover:text-ink")}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <p className="flex items-center gap-1.5 text-[12px] text-off">
        <Mail className="h-3.5 w-3.5" />
        Free. Unsubscribe anytime. We never share your email.
      </p>
    </form>
  );
}
