import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PARSE_API_URL =
  "https://api.cdynb.top/parse/video/share/url/parse";

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url");

  if (!rawUrl?.trim()) {
    return NextResponse.json(
      {
        code: 400,
        msg: "请输入视频分享链接",
      },
      { status: 400 }
    );
  }

  const username = process.env.PARSE_API_USERNAME;
  const password = process.env.PARSE_API_PASSWORD;

  if (!username || !password) {
    return NextResponse.json(
      {
        code: 500,
        msg: "解析接口账号或密码未配置",
      },
      { status: 500 }
    );
  }

  try {
    const basicAuth = Buffer.from(
      `${username}:${password}`,
      "utf8"
    ).toString("base64");

    // 这里必须传原始分享文案，不要提前 encodeURIComponent
    const query = new URLSearchParams({
      url: rawUrl.trim(),
    });

    const upstreamUrl = `${PARSE_API_URL}?${query.toString()}`;

    console.log("请求解析接口：", upstreamUrl);

    const response = await fetch(upstreamUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Basic ${basicAuth}`,
        "User-Agent": "Mozilla/5.0",
      },
      cache: "no-store",
      redirect: "follow",
    });

    const responseText = await response.text();

    console.log("远程状态码：", response.status);
    console.log("远程响应：", responseText);

    let data: unknown;

    try {
      data = JSON.parse(responseText);
    } catch {
      return NextResponse.json(
        {
          code: 502,
          msg: "远程接口返回的不是 JSON",
          upstreamStatus: response.status,
          upstreamResponse: responseText.slice(0, 500),
        },
        { status: 502 }
      );
    }

    return NextResponse.json(data, {
      status: response.status,
    });
  } catch (error) {
    console.error("调用视频解析接口失败：", error);

    return NextResponse.json(
      {
        code: 500,
        msg:
          error instanceof Error
            ? error.message
            : "解析服务调用失败",
      },
      { status: 500 }
    );
  }
}