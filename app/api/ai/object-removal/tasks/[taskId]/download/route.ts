import {
  fetchInpaint,
  inpaintConfigurationError,
  proxyFailure,
  TASK_ID_PATTERN,
  upstreamError,
} from "../../../_shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  const configurationError = inpaintConfigurationError();
  if (configurationError) return configurationError;
  const { taskId } = await params;
  if (!TASK_ID_PATTERN.test(taskId)) {
    return Response.json({ detail: "任务编号无效" }, { status: 400 });
  }
  try {
    const upstream = await fetchInpaint(
      `/v1/object-removal/tasks/${taskId}/download`,
      {},
      60_000,
    );
    if (!upstream.ok) {
      return Response.json(
        { detail: await upstreamError(upstream, "下载快速消除结果失败") },
        { status: upstream.status },
      );
    }
    const contentType = upstream.headers.get("content-type") || "";
    const outputFormat = contentType.startsWith("image/jpeg") ? "jpg" : "png";
    if (!contentType.startsWith("image/png") && !contentType.startsWith("image/jpeg")) {
      return Response.json({ detail: "快速消除服务返回了无效图片" }, { status: 502 });
    }
    return new Response(upstream.body, {
      headers: {
        "content-type": outputFormat === "jpg" ? "image/jpeg" : "image/png",
        "content-disposition": `attachment; filename="object-removed-${taskId}.${outputFormat}"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return proxyFailure(error, "暂时无法下载快速消除结果");
  }
}
