"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ArrowUpRight, CheckCircle2, LoaderCircle } from "lucide-react";
import { dispatchPpgTemplateEvent, PPG_TEMPLATE_EVENTS } from "./template/ppg-template-events";

type FormState = { name: string; company: string; email: string; phone: string; interest: string; message: string };
const initialState: FormState = { name: "", company: "", email: "", phone: "", interest: "Recruitment & Employment Placement", message: "" };

function resolveInterest(interests: string[], initialInterest: string): string {
  if (!interests.length) return initialState.interest;
  const requested = initialInterest.trim().toLowerCase();
  if (!requested) return interests[0];
  const exact = interests.find((interest) => interest.toLowerCase() === requested);
  if (exact) return exact;
  const related = interests.find((interest) => interest.toLowerCase().includes(requested) || requested.includes(interest.toLowerCase()));
  if (related) return related;
  if (requested.startsWith("visa")) return interests.find((interest) => interest.toLowerCase().includes("visa")) ?? interests[0];
  return interests[0];
}

export default function PpgContactForm({ interests, initialInterest = "" }: { interests: string[]; initialInterest?: string }) {
  const [form, setForm] = useState<FormState>({ ...initialState, interest: resolveInterest(interests, initialInterest) });
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('service') || initialInterest;
    if (requested) setForm((current) => ({ ...current, interest: resolveInterest(interests, requested) }));
  }, [initialInterest, interests]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  function change(field: keyof FormState, value: string) { setForm((current) => ({ ...current, [field]: value })); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    setBusy(true);
    try {
      const response = await fetch("/api/cms/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, website: "" }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Your enquiry could not be sent.");
      setNotice({ type: "success", text: payload.message });
      dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.formSubmission, { form: "contact", status: "success", context: form.interest });
      setForm({ ...initialState, interest: interests[0] || initialState.interest });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Something went wrong. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="ppg-contact-form" onSubmit={submit}>
      <div className="ppg-form-grid">
        <label>Full name<input required maxLength={120} value={form.name} onChange={(event) => change("name", event.target.value)} placeholder="Your name" /></label>
        <label>Work email<input required type="email" maxLength={254} value={form.email} onChange={(event) => change("email", event.target.value)} placeholder="name@company.com" /></label>
        <label>Company / organisation <span>(optional)</span><input maxLength={160} value={form.company} onChange={(event) => change("company", event.target.value)} placeholder="Company name" /></label>
        <label>Phone <span>(optional)</span><input type="tel" maxLength={50} value={form.phone} onChange={(event) => change("phone", event.target.value)} placeholder="Your contact number" /></label>
        <label className="ppg-field-wide">How can we help?<select value={form.interest} onChange={(event) => change("interest", event.target.value)}>{interests.map((interest) => <option key={interest}>{interest}</option>)}</select></label>
        <label className="ppg-field-wide">Tell us about your requirements<textarea required minLength={10} maxLength={5000} rows={5} value={form.message} onChange={(event) => change("message", event.target.value)} placeholder="Share a few details about your requirements..." /></label>
      </div>
      {notice && <p className={`ppg-form-notice ${notice.type}`} role="status">{notice.type === "success" ? <CheckCircle2 size={17} /> : null}{notice.text}</p>}
      <button className="ppg-button ppg-button-primary" type="submit" disabled={busy}>{busy ? <LoaderCircle className="ppg-spin" size={17} /> : "Send enquiry"}<ArrowUpRight size={17} /></button>
      <p className="ppg-form-privacy">By submitting this form, you agree that our team may contact you about your enquiry.</p>
    </form>
  );
}
