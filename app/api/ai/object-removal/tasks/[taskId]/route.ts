import {
  fetchInpaint,
  inpaintConfigurationError,
  proxyFailure,
  TASK_ID_PATTERN,
  upstreamError,
} from "../../_shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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
    const upstream = await fetchInpaint(`/v1/object-removal/tasks/${taskId}`);
    if (!upstream.ok) {
      return Response.json(
        { detail: await upstreamError(upstream, "查询快速消除任务失败") },
        { status: upstream.status },
      );
    }
    return Response.json(await upstream.json());
  } catch (error) {
    return proxyFailure(error, "暂时无法查询快速消除任务");
  }
}
