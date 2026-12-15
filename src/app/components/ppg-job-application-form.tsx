"use client"

import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight, CheckCircle2, FileText, UploadCloud } from "lucide-react";
import { dispatchPpgTemplateEvent, PPG_TEMPLATE_EVENTS } from "./template/ppg-template-events";

type Field = { id: string; labelEn: string; type: string; required: boolean; placeholderEn?: string; options?: string[]; systemField?: string };
type FormConfig = { headingEn: string; descriptionEn: string; submitLabelEn: string; fields: Field[] };
export default function PpgJobApplicationForm({ jobSlug, jobTitle }: { jobSlug: string; jobTitle: string }) {
  const [config, setConfig] = useState<FormConfig | null>(null);
  const [loadingForm, setLoadingForm] = useState(true);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [resume, setResume] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/cms/jobs/application-form", { cache: "no-store" }).then(async (response) => {
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "The application form is unavailable. Please try again later.");
      if (!data || !Array.isArray(data.fields) || !data.fields.length) throw new Error("The application form is not configured in the CMS.");
      if (active) setConfig(data as FormConfig);
    }).catch((error: unknown) => {
      if (active) setMessage(error instanceof Error ? error.message : "Unable to load the application form.");
    }).finally(() => { if (active) setLoadingForm(false); });
    return () => { active = false; };
  }, []);

  function fieldValue(field: Field) { return values[field.id] ?? (field.type === "checkbox" ? false : ""); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSubmitting(true); setMessage(""); setSuccess(false);
    try {
      if (!config) throw new Error("The application form is not available from the CMS.");
      const customFields: Record<string, string | boolean> = { ...values };
      const honeypot = String(new FormData(event.currentTarget).get("website") || "");
      let resumeToken: string | undefined;
      const resumeField = config.fields.find((field) => field.type === "resume");
      if (resume && resumeField) {
        const upload = new FormData(); upload.set("resume", resume); upload.set("website", honeypot);
        const uploaded = await fetch("/api/cms/jobs/resume", { method: "POST", body: upload });
        const uploadResult = await uploaded.json();
        if (!uploaded.ok) throw new Error(uploadResult.error || "Unable to upload your PDF resume.");
        resumeToken = uploadResult.resumeToken;
      }
      const response = await fetch("/api/cms/jobs/apply", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobSlug, jobRouteParent: "/careers", website: honeypot, ...(resumeToken ? { resumeToken } : {}), customFields }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to submit your application.");
      setSuccess(true); setMessage(`Application received. Reference: ${result.reference || "submitted"}.`);
      dispatchPpgTemplateEvent(PPG_TEMPLATE_EVENTS.formSubmission, { form: "job-application", status: "success", context: jobSlug });
      setValues({}); setResume(null);
      (event.currentTarget as HTMLFormElement).reset();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to submit your application."); }
    finally { setSubmitting(false); }
  }

  if (!config) return (
    <div className="ppg-job-apply-form" role="status" aria-live="polite">
      <p>{loadingForm ? "Loading the application form…" : message || "The application form is unavailable. Please contact the recruitment team."}</p>
    </div>
  );

  return (
    <form className="ppg-job-apply-form" onSubmit={submit} encType="multipart/form-data">
      <div className="ppg-job-form-heading"><span><FileText size={19} /></span><div><small>APPLICATION FORM</small><h3>{config.headingEn || `Apply for ${jobTitle}`}</h3><p>{config.descriptionEn}</p></div></div>
      <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="ppg-form-honeypot" />
      <div className="ppg-job-form-grid">
        {config.fields.map((field) => {
          const label = <>{field.labelEn}{field.required ? " *" : ""}</>;
          if (field.type === "resume") return <label key={field.id} className="ppg-job-form-full ppg-job-upload"><span>{label}<small>PDF only · maximum 4 MB{!field.required ? " · optional" : ""}</small></span><span className="ppg-job-upload-control"><UploadCloud size={19} /> {resume?.name || "Choose a PDF file"}<input name={field.id} type="file" accept="application/pdf,.pdf" required={field.required && !resume} onChange={(event) => setResume(event.target.files?.[0] || null)} /></span></label>;
          if (field.type === "textarea") return <label key={field.id} className="ppg-job-form-full">{label}<textarea value={String(fieldValue(field))} required={field.required} maxLength={5000} rows={5} placeholder={field.placeholderEn} onChange={(event) => setValues((current) => ({ ...current, [field.id]: event.target.value }))} /></label>;
          if (field.type === "select") return <label key={field.id}>{label}<select value={String(fieldValue(field))} required={field.required} onChange={(event) => setValues((current) => ({ ...current, [field.id]: event.target.value }))}><option value="">Select an option</option>{(field.options || []).map((option) => <option key={option}>{option}</option>)}</select></label>;
          if (field.type === "checkbox") return <label key={field.id} className="ppg-job-form-full"><input type="checkbox" checked={Boolean(fieldValue(field))} required={field.required} onChange={(event) => setValues((current) => ({ ...current, [field.id]: event.target.checked }))} /> {label}</label>;
          return <label key={field.id}>{label}<input type={field.type === "tel" || field.type === "email" || field.type === "number" || field.type === "date" || field.type === "url" ? field.type : "text"} value={String(fieldValue(field))} required={field.required} placeholder={field.placeholderEn} onChange={(event) => setValues((current) => ({ ...current, [field.id]: event.target.value }))} /></label>;
        })}
      </div>
      <label className="ppg-job-application-consent"><input type="checkbox" required /> <span>I confirm that the information provided is accurate and agree that People Pulse Global Ltd may use these details and any CV supplied to assess this application and contact me about the recruitment process.</span></label>
      <div className="ppg-job-form-footer"><p>Your application is sent to the recruitment team for review.</p><button type="submit" className="ppg-button ppg-button-primary" disabled={submitting}>{submitting ? "Submitting…" : <>{config.submitLabelEn || "Submit application"} <ArrowUpRight size={16} /></>}</button></div>
      {message && <div className={`ppg-job-form-feedback ${success ? "is-success" : "is-error"}`}>{success && <CheckCircle2 size={16} />}{message}</div>}
    </form>
  );
}
