"use client";
import { useState } from "react";
import Link from "next/link";
import {
  FiArrowLeft,
  FiClipboard,
  FiClock,
  FiDownload,
  FiImage,
  FiPlay,
  FiShield,
  FiTrash2,
  FiUploadCloud,
  FiVideo,
} from "react-icons/fi";

import styles from "./page.module.css";
import { recordProcessingHistory } from "@/lib/processingHistory";


interface ParseAuthor {
  uid?: string;
  name?: string;
  avatar?: string;
}

interface ParseData {
  id?: string;
  download_token?: string;
  video_url?: string;
  cover_url?: string;
  title?: string;
  music_url?: string;
  images?: ParseImageItem[];
  author?: ParseAuthor;
}

interface ParseResponse {
  code: number;
  msg: string;
  data?: ParseData;
}

interface ParseImage {
  url?: string;
  image_url?: string;
  src?: string;
}

type ParseImageItem = string | ParseImage;

export default function MediaBackupAssistantPage() {
  const [shareLink, setShareLink] = useState("");

  const [loading, setLoading] = useState(false);
  const [parseResult, setParseResult] =
    useState<ParseResponse | null>(null);
  const [parseError, setParseError] = useState("");

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setShareLink(text.trim());
    } catch (error) {
      console.error("读取剪贴板失败：", error);
      alert("无法读取剪贴板，请手动粘贴链接");
    }
  };

  const handleClear = () => {
    setShareLink("");
    setParseResult(null);
    setParseError("");
    setShowGallery(false);
  };


  const handleParse = async () => {
    const value = shareLink.trim();

    if (!value) {
      setParseError("请先输入或粘贴视频分享链接");
      return;
    }

    setLoading(true);
    setParseError("");
    setParseResult(null);

    try {
      const response = await fetch(
        `/api/video-remove-watermark?url=${encodeURIComponent(value)}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.detail ||
          data?.message ||
          `解析失败，状态码：${response.status}`
        );
      }

      const result = data as ParseResponse;

      console.log("解析结果：", result);
      console.log("素材数据：", result.data);

      if (result.code !== 200 || !result.data) {
        throw new Error(result.msg || "视频解析失败");
      }

      setParseResult(result);
      const materialId = result.data.id;
      const downloadToken = result.data.download_token;
      const hasVideo = !!result.data.video_url;
      const outputFilename = hasVideo
        ? `${(result.data.title || materialId || "video").replace(/[\\/:*?"<>|]+/g, "_")}.mp4`
        : result.data.images?.length
          ? `${(result.data.title || materialId || "images").replace(/[\\/:*?"<>|]+/g, "_")}-images`
          : undefined;
      let outputUrl: string | undefined;
      if (materialId && downloadToken && hasVideo) {
        const params = new URLSearchParams({ id: materialId, token: downloadToken, type: "video", index: "0" });
        outputUrl = `https://api.cdynb.top/parse/material/download?${params.toString()}`;
      }
      void recordProcessingHistory({
        sourceFilename: (result.data.title || value).slice(0, 255),
        sourceFileSize: 0,
        category: "video",
        toolType: "video-remove-watermark",
        toolLabel: "短视频去水印",
        outputFilename,
        outputUrl,
        outputExpiresAt: outputUrl ? Math.floor(Date.now() / 1000) + 3600 : undefined,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "视频解析失败";

      setParseError(message);
    } finally {
      setLoading(false);
    }
  };


  type MaterialType = "video" | "image";

  const buildDownloadUrl = (
    type: MaterialType,
    index = 0
  ) => {
    const data = parseResult?.data;

    const materialId = data?.id;
    const downloadToken = data?.download_token;

    if (!materialId || !downloadToken) {
      return "";
    }

    const params = new URLSearchParams({
      id: materialId,
      token: downloadToken,
      type,
      index: String(index),
    });

    return `https://api.cdynb.top/parse/material/download?${params.toString()}`;
  };

  const [showGallery, setShowGallery] = useState(false);

  const handleDownloadAll = () => {
    alert("批量下载功能暂未开发");
  };

  const getImageUrl = (item: ParseImageItem): string => {
    if (typeof item === "string") {
      return item;
    }

    return item.url || item.image_url || item.src || "";
  };

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Link className={styles.backLink} href="/media-tools">
          <FiArrowLeft aria-hidden="true" />
          返回媒体工具
        </Link>

        <section className={styles.toolCard}>
          <header className={styles.hero}>
            <div className={styles.heroIcon}>
              <FiUploadCloud aria-hidden="true" />
            </div>

            <div>
              <h1>短视频去水印</h1>
              <p>粘贴公开分享链接，解析视频、图片与封面素材。</p>
            </div>
          </header>

          <div className={styles.inputSection}>
            <label className={styles.label} htmlFor="share-link">
              分享链接
            </label>

            <input
              id="share-link"
              className={styles.input}
              type="url"
              value={shareLink}
              onChange={(event) => setShareLink(event.target.value)}
              placeholder="请输入抖音、小红书、B站等公开分享链接"
              autoComplete="off"
            />

            <div className={styles.actionRow}>
              <p className={styles.platformHint}>
                <FiClock aria-hidden="true" />
                支持平台：抖音、小红书、B站等公开分享链接
              </p>

              <div className={styles.actions}>
                <button
                  className={styles.secondaryButton}
                  type="button"
                  onClick={handlePaste}
                >
                  <FiClipboard aria-hidden="true" />
                  粘贴
                </button>

                <button
                  className={styles.secondaryButton}
                  type="button"
                  onClick={handleClear}
                  disabled={!shareLink}
                >
                  <FiTrash2 aria-hidden="true" />
                  清空
                </button>

                <button
                  className={styles.primaryButton}
                  type="button"
                  onClick={handleParse}
                  disabled={loading || !shareLink.trim()}
                >
                  <FiPlay aria-hidden="true" />
                  {loading ? "正在解析..." : "开始解析"}
                </button>
              </div>
            </div>
          </div>
        </section>

        {(loading || parseError || parseResult) && (<section className={styles.resultCard}>
          <div className={styles.resultTitleRow}>
            <h2>解析结果</h2>
          </div>

          {parseError && (
            <div className={styles.errorMessage}>
              {parseError}
            </div>
          )}

          {loading && (
            <div className={styles.loadingMessage}>
              正在解析视频链接，请稍候……
            </div>
          )}

          {parseResult?.data && (
            <article className={styles.resultContent}>
              <img
                className={styles.realCover}
                src={
                  parseResult.data.cover_url ||
                  (parseResult.data.images?.[0]
                    ? getImageUrl(parseResult.data.images[0])
                    : undefined) ||
                  parseResult.data.author?.avatar
                }
                alt={parseResult.data.title || "视频封面"}
                referrerPolicy="no-referrer"
              />

              <div className={styles.meta}>
                <div className={styles.metaItem}>
                  <span>标题</span>
                  <strong>
                    {parseResult.data.title || "未获取到标题"}
                  </strong>
                </div>

                <div className={styles.metaItem}>
                  <span>作者</span>
                  <div className={styles.authorRow}>
                    {parseResult.data.author?.avatar && (
                      <img
                        className={styles.avatar}
                        src={parseResult.data.author.avatar}
                        alt={parseResult.data.author?.name || "作者头像"}
                        referrerPolicy="no-referrer"
                      />
                    )}

                    <p>
                      {parseResult.data.author?.name || "未知作者"}
                    </p>
                  </div>
                </div>

                <div className={styles.metaItem}>
                  <span>素材类型</span>

                  <div className={styles.typeBadge}>
                    <FiVideo aria-hidden="true" />
                    {parseResult.data.images?.length
                      ? `图集 · ${parseResult.data.images.length} 张`
                      : "视频"}
                  </div>
                </div>
              </div>

              <div className={styles.downloadActions}>
                {parseResult.data.video_url &&
                  buildDownloadUrl("video") && (
                    <a
                      className={styles.downloadButton}
                      href={buildDownloadUrl("video")}
                    >
                      <FiDownload aria-hidden="true" />
                      下载视频
                    </a>
                  )}

                {!!parseResult.data.images?.length && (
                  <>
                    <button
                      className={styles.downloadButton}
                      type="button"
                      onClick={() => setShowGallery(true)}
                    >
                      <FiImage aria-hidden="true" />
                      查看全部图片
                    </button>

                    <a
                      className={styles.downloadButton}
                      href={buildDownloadUrl("image", 0)}
                    >
                      <FiDownload aria-hidden="true" />
                      下载第1张
                    </a>

                    <button
                      className={styles.downloadButton}
                      type="button"
                      disabled
                      title="批量下载功能开发中"
                    >
                      <FiDownload aria-hidden="true" />
                      下载全部
                    </button>
                  </>
                )}

                {parseResult.data.cover_url && (
                  <a
                    className={styles.downloadButton}
                    href={parseResult.data.cover_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <FiImage aria-hidden="true" />
                    查看封面
                  </a>
                )}
              </div>
            </article>
          )}
        </section>)}

        <p className={styles.compliance}>
          <FiShield aria-hidden="true" />
          仅解析本人拥有或已获授权的内容，请遵守相关法律法规与平台规则。
        </p>

        {showGallery && parseResult?.data?.images?.length && (
          <div
            className={styles.modalOverlay}
            onClick={() => setShowGallery(false)}
          >
            <div
              className={styles.galleryModal}
              onClick={(event) => event.stopPropagation()}
            >
              <div className={styles.galleryHeader}>
                <div>
                  <h3>全部图片</h3>
                  <p>共 {parseResult.data.images.length} 张</p>
                </div>

                <button
                  className={styles.closeButton}
                  type="button"
                  onClick={() => setShowGallery(false)}
                >
                  ×
                </button>
              </div>

              <div className={styles.galleryGrid}>
                {parseResult.data.images.map((item, index) => {
                  const imageUrl = getImageUrl(item);

                  if (!imageUrl) {
                    return null;
                  }

                  return (
                    <div
                      className={styles.galleryItem}
                      key={`${imageUrl}-${index}`}
                    >
                      <img
                        src={imageUrl}
                        alt={`图集第 ${index + 1} 张`}
                        referrerPolicy="no-referrer"
                      />

                      <div className={styles.galleryItemFooter}>
                        <span>第 {index + 1} 张</span>

                        <a
                          href={buildDownloadUrl("image", index)}
                          className={styles.smallDownloadButton}
                        >
                          下载
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

      </div>
    </main>
  );
}
