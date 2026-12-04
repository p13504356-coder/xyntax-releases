/* XYNTAX COMPLIANCE (4.35) — the review step, as plain rules without a page: which package a reviewer may confirm, which one still
 * waits for a confirmation, when the four-eyes setting holds an approval back, and how a confirmation reads. The database decides
 * (sql/4350-compliance-reviewer.sql: kyc_review_confirm, kyc_decide); these are the same rules for what the app shows.
 *
 *   a REVIEWER       memberships.caps contains "compliance_review": reads every file of the company, confirms a review, nothing else
 *   a confirmation   belongs to a package as last submitted — a resubmitted package is confirmed again (the server returns only
 *                    the confirmations that count as sub.reviews, newest first: { name, at } and, for officers and reviewers,
 *                    { user_id, note, status_at })
 */
(function (root, factory) { const api = factory(); if (typeof module !== "undefined" && module.exports) module.exports = api; if (root) root.KYCR = api; })(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const REVIEWABLE = ["submitted", "approved"]; // not a draft, not one sent back for changes, not a rejected one
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const reviewsOf = (sub) => (sub && Array.isArray(sub.reviews) ? sub.reviews : []);
  const reviewable = (sub) => !!sub && REVIEWABLE.includes(sub.status);
  const mine = (sub, uid) => !!uid && reviewsOf(sub).some((r) => r.user_id === uid);
  const latest = (sub) => reviewsOf(sub)[0] || null;
  // waits for a confirmation: submitted or approved, and nobody has confirmed the package as it stands
  const awaiting = (sub) => reviewable(sub) && reviewsOf(sub).length === 0;
  // the package that counts for a company: the one waiting for the officer, else the one its approval rests on
  function companySub(c, subs) { if (!c) return null; const own = (subs || []).filter((s) => s.company_id === c.id); if (c.stage === "submitted") { const s = own.find((x) => x.status === "submitted"); if (s) return s; } if (c.status === "approved" && c.current_submission) return own.find((x) => x.id === c.current_submission && x.status === "approved") || null; return null; }
  const companyAwaiting = (c, subs) => { const s = companySub(c, subs); return s && awaiting(s) ? s : null; };
  // may this person confirm this package? me = kyc_me(): { user_id, can_review }
  function canConfirm(sub, me) {
    if (!me || !me.can_review) return { ok: false, why: "role", text: "Only a reviewer confirms the review of an onboarding" };
    if (!reviewable(sub)) return { ok: false, why: "status", text: "A review is confirmed once the package is submitted or approved" };
    if (sub.status === "approved" && sub.decided_by && sub.decided_by === me.user_id) return { ok: false, why: "own", text: "You approved this onboarding yourself — its review is confirmed by another person" };
    if (mine(sub, me.user_id)) return { ok: false, why: "done", text: "You have already confirmed the review of this package" };
    return { ok: true, why: "", text: "" };
  }
  // four-eyes: an approval by this person is held back until a reviewer other than him has confirmed
  const required = (settings) => !!settings && settings.review_required === true;
  const gate = (sub, settings, uid) => required(settings) && !reviewsOf(sub).some((r) => r.user_id !== uid);
  // is the review step in use in this company: somebody is named a reviewer, or four-eyes review is on
  const inUse = (people, settings) => required(settings) || (people || []).some((p) => p && p.reviewer === true);
  // "4 Dec 2026 10:44 UTC" — a confirmation is read by people in several countries: one clock, said
  function utc(iso) { const d = new Date(iso); if (!iso || isNaN(d)) return ""; const p = (n) => String(n).padStart(2, "0"); return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear() + " " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + " UTC"; }
  const line = (r) => "Reviewed and confirmed by " + ((r && r.name) || "a reviewer") + " · " + utc(r && r.at);
  // what a person is in a company, for the Settings list: officer rights win over the reviewer's
  const roleOf = (p) => (!p ? "" : p.officer && p.reviewer ? "both" : p.officer ? "officer" : p.reviewer ? "reviewer" : "");
  return { REVIEWABLE, reviewsOf, reviewable, mine, latest, awaiting, companySub, companyAwaiting, canConfirm, required, gate, inUse, utc, line, roleOf };
});
