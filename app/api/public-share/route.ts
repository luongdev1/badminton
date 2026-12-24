import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabasePublicServerClient } from "@/lib/supabase/public-server";
import { hashPublicShareToken } from "@/lib/public-share-token";
import {
  publicSessionShareSchema,
  publicShareRequestSchema,
} from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RPCErrorSchema = z.object({
  ok: z.literal(false),
  code: z.enum(["invalid_link", "rate_limited", "invalid_request", "payment_not_found", "payment_not_reportable", "participant_not_found", "roster_closed"]),
  retry_after_seconds: z.number().int().positive().optional(),
}).strict();
const AddParticipantSchema = z.object({
  ok: z.literal(true),
  added: z.boolean(),
}).strict();
const PaymentReportSchema = z.object({
  ok: z.literal(true),
  payment_id: z.string().uuid(),
  reported_paid_at: z.string().nullable(),
  changed: z.boolean(),
}).strict();
const RemoveParticipantSchema = z.object({
  ok: z.literal(true),
  removed: z.literal(true),
}).strict();

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (!contentType.toLowerCase().startsWith("application/json") || contentLength > 2048) {
    return json({ error: "Yêu cầu không hợp lệ." }, 400);
  }

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 2048) return json({ error: "Yêu cầu quá lớn." }, 413);
    body = JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: "Nội dung JSON không hợp lệ." }, 400);
    throw error;
  }

  const parsed = publicShareRequestSchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: parsed.error.issues[0]?.message ?? "Yêu cầu không hợp lệ." }, 400);
  }

  const supabase = createSupabasePublicServerClient();
  const tokenHash = hashPublicShareToken(parsed.data.token);

  if (parsed.data.action === "add_participant") {
    const { data, error } = await supabase.rpc("add_public_session_participant", {
      p_token_hash: tokenHash,
      p_name: parsed.data.name,
      p_gender: parsed.data.gender,
    });
    if (error) return json({ error: "Không thể thêm người tham gia. Vui lòng thử lại." }, 503);
    const failure = parseRpcFailure(data);
    if (failure) return rpcErrorResponse(failure);
    const result = AddParticipantSchema.safeParse(data);
    if (!result.success) return json({ error: "Phản hồi thêm người tham gia không hợp lệ." }, 503);
    return json(result.data, 200);
  }

  if (parsed.data.action === "remove_participant") {
    const { data, error } = await supabase.rpc("remove_public_session_participant", {
      p_token_hash: tokenHash,
      p_participant_id: parsed.data.participant_id,
    });
    if (error) return json({ error: "Không thể xóa người tham gia. Vui lòng thử lại." }, 503);
    const failure = parseRpcFailure(data);
    if (failure) return rpcErrorResponse(failure);
    const result = RemoveParticipantSchema.safeParse(data);
    if (!result.success) return json({ error: "Phản hồi xóa người tham gia không hợp lệ." }, 503);
    return json(result.data, 200);
  }

  if (parsed.data.action === "report_payment") {
    const { data, error } = await supabase.rpc("report_public_payment", {
      p_token_hash: tokenHash,
      p_payment_id: parsed.data.payment_id,
      p_reported_paid: parsed.data.reported_paid,
    });
    if (error) return json({ error: "Không thể cập nhật trạng thái thanh toán. Vui lòng thử lại." }, 503);
    const failure = parseRpcFailure(data);
    if (failure) return rpcErrorResponse(failure);
    const report = PaymentReportSchema.safeParse(data);
    if (!report.success) return json({ error: "Phản hồi cập nhật thanh toán không hợp lệ." }, 503);
    return json({ ok: true }, 200);
  }

  const { data, error } = await supabase.rpc("get_public_session_share", { p_token_hash: tokenHash });
  if (error) return json({ error: "Không thể tải dữ liệu buổi đánh. Vui lòng thử lại." }, 503);
  const failure = parseRpcFailure(data);
  if (failure) return rpcErrorResponse(failure);
  const share = publicSessionShareSchema.safeParse(data);
  if (!share.success) return json({ error: "Dữ liệu chia sẻ không hợp lệ." }, 503);
  return json(share.data, 200);
}

function parseRpcFailure(value: unknown) {
  const parsed = RPCErrorSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function rpcErrorResponse(error: { code: string; retry_after_seconds?: number }) {
  if (error.code === "rate_limited") {
    return json({ error: "Đã đạt giới hạn thao tác. Vui lòng thử lại sau.", code: error.code }, 429, {
      "Retry-After": String(error.retry_after_seconds ?? 60),
    });
  }
  if (error.code === "payment_not_found") {
    return json({ error: "Không tìm thấy khoản thanh toán trong buổi này.", code: error.code }, 404);
  }
  if (error.code === "roster_closed") {
    return json({ error: "Danh sách đã chốt hoặc buổi đánh không còn mở để thay đổi người tham gia.", code: error.code }, 409);
  }
  if (error.code === "participant_not_found") {
    return json({ error: "Người tham gia không tồn tại hoặc đã được gỡ khỏi buổi đánh.", code: error.code }, 404);
  }
  if (error.code === "payment_not_reportable") {
    return json({ error: "Khoản thanh toán này không thể cập nhật.", code: error.code }, 409);
  }
  const status = error.code === "invalid_link" ? 404 : 400;
  return json({ error: error.code === "invalid_link" ? "Liên kết không hợp lệ hoặc đã bị thu hồi." : "Không thể tải thông tin chia sẻ.", code: error.code }, status);
}

function json(body: unknown, status: number, headers: Record<string, string> = {}) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", ...headers },
  });
}
