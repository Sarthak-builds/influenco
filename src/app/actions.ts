"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "../lib/db";
import { ensureAccountId } from "../lib/account";
import { joinWaitlist, requestInvite, setNote, toggleShortlist } from "../lib/engagement";
import { startRemoval, TooManyRequestsError, type VerificationMethod } from "../lib/removal";
import { adminConfirmAndComplete, deliverEmailCode } from "../lib/removalOps";
import { getSender } from "../lib/email";

const safeBack = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "/find");
  return s.startsWith("/") && !s.startsWith("//") ? s : "/find";
};

export async function shortlistAction(form: FormData) {
  await toggleShortlist(db, await ensureAccountId(), String(form.get("creatorId")));
  revalidatePath("/find");
  revalidatePath("/shortlist");
  redirect(safeBack(form.get("back")));
}

export async function noteAction(form: FormData) {
  await setNote(db, await ensureAccountId(), String(form.get("creatorId")), String(form.get("note") ?? ""));
  revalidatePath("/shortlist");
  redirect("/shortlist");
}

export async function inviteAction(form: FormData) {
  await requestInvite(db, await ensureAccountId(), String(form.get("creatorId")));
  revalidatePath("/find");
  redirect(safeBack(form.get("back")));
}

export async function waitlistAction(form: FormData) {
  const res = await joinWaitlist(db, {
    email: String(form.get("email") ?? ""),
    handle: String(form.get("handle") ?? ""),
    country: String(form.get("country") ?? ""),
  });
  redirect(res.ok ? "/creators?joined=1" : `/creators?error=${encodeURIComponent(res.error)}`);
}

export async function removalAction(form: FormData) {
  const username = String(form.get("username") ?? "").trim().replace(/^@/, "");
  const method: VerificationMethod = form.get("method") === "business_email" ? "business_email" : "bio_code";
  if (!/^[A-Za-z0-9._]{1,30}$/.test(username)) redirect("/remove?error=Enter+a+valid+Instagram+handle");
  let code: string;
  try {
    code = await startRemoval(db, username, method);
  } catch (e) {
    if (e instanceof TooManyRequestsError) redirect(`/remove?error=${encodeURIComponent(e.message)}`);
    throw e;
  }
  if (method === "bio_code") redirect(`/remove?code=${code}&handle=${encodeURIComponent(username)}`);
  // For business_email the code goes only to the profile's public email, never back to the requester.
  const req = await db.removalRequest.findFirstOrThrow({ where: { code } });
  await deliverEmailCode(db, getSender(), req.id).catch(() => false);
  redirect("/remove?sent=1");
}

export async function adminEmailAction(form: FormData) {
  await deliverEmailCode(db, getSender(), String(form.get("id")));
  revalidatePath("/admin/removals");
  redirect("/admin/removals");
}

export async function adminCompleteAction(form: FormData) {
  await adminConfirmAndComplete(db, String(form.get("id")));
  revalidatePath("/admin/removals");
  redirect("/admin/removals");
}
