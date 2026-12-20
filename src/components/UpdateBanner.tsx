import { ArrowUpCircle, Download, ExternalLink, Loader2, X } from "lucide-react";
import type { UpdateInfo, UpdateProgress } from "../types/poe2";

interface UpdateBannerProps {
  update: UpdateInfo;
  installing: boolean;
  progress: UpdateProgress | null;
  error: string | null;
  onInstall: () => void;
  onOpenRelease: () => void;
  onDismiss: () => void;
}

function formatBytesMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function installModeLabel(mode: string): string {
  if (mode === "installer") return "установщик";
  if (mode === "portable") return "portable .exe";
  return "dev-сборка";
}

function summarizeNotes(notes: string): string {
  const cleaned = notes
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 3)
    .join(" · ");
  if (cleaned.length <= 240) return cleaned;
  return `${cleaned.slice(0, 237).trimEnd()}…`;
}

function progressLabel(progress: UpdateProgress): string {
  if (progress.stage === "verifying") return "Проверка SHA-256…";
  if (progress.stage === "installing") return "Запуск обновления…";
  if (progress.totalBytes > 0) {
    return `Скачивание: ${formatBytesMb(progress.downloadedBytes)} / ${formatBytesMb(
      progress.totalBytes
    )} (${Math.round(progress.percent)}%)`;
  }
  return `Скачивание: ${formatBytesMb(progress.downloadedBytes)}`;
}

export function UpdateBanner({
  update,
  installing,
  progress,
  error,
  onInstall,
  onOpenRelease,
  onDismiss,
}: UpdateBannerProps) {
  const notesPreview = summarizeNotes(update.releaseNotes);
  const metaParts: string[] = [installModeLabel(update.installMode)];
  if (update.assetSize) {
    metaParts.push(formatBytesMb(update.assetSize));
  }
  if (update.assetSha256) {
    metaParts.push("SHA-256");
  }

  return (
    <section className="update-banner" role="region" aria-label="Доступно обновление">
      <div className="update-banner-row">
        <div className="update-banner-main">
          <ArrowUpCircle size={16} className="update-banner-icon" aria-hidden="true" />
          <div className="update-banner-text">
            <div className="update-banner-title">
              <span>
                Доступно обновление{" "}
                <strong className="tabular">v{update.currentVersion}</strong> →{" "}
                <strong className="tabular update-ver-new">v{update.latestVersion}</strong>
              </span>
              <span className="update-banner-meta tabular">{metaParts.join(" · ")}</span>
            </div>
            {notesPreview && <p className="update-banner-notes">{notesPreview}</p>}
            {!update.canAutoInstall && (
              <p className="update-banner-notes update-banner-hint">
                Сборка .exe на GitHub ещё идёт или автоустановка недоступна — можно открыть страницу
                релиза.
              </p>
            )}
          </div>
        </div>

        <div className="update-banner-actions">
          {update.canAutoInstall && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onInstall}
              disabled={installing}
            >
              {installing ? (
                <>
                  <Loader2 size={12} className="spin" />
                  Обновление…
                </>
              ) : (
                <>
                  <Download size={12} />
                  {error ? "Повторить" : "Обновить"}
                </>
              )}
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={onOpenRelease}
            title="Открыть страницу релиза на GitHub"
          >
            <ExternalLink size={12} />
            GitHub
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onDismiss}
            disabled={installing}
            title="Скрыть уведомление для этой версии"
            aria-label="Скрыть уведомление об обновлении"
          >
            <X size={13} />
            Позже
          </button>
        </div>
      </div>

      {installing && progress && (
        <div className="update-progress">
          <div className="update-progress-track">
            <div
              className="update-progress-fill"
              style={{
                width: `${
                  progress.stage === "downloading" && progress.totalBytes <= 0
                    ? 100
                    : Math.max(0, Math.min(100, progress.percent))
                }%`,
              }}
            />
          </div>
          <span className="update-progress-label tabular">{progressLabel(progress)}</span>
        </div>
      )}

      {error && <p className="error-line">{error}</p>}
    </section>
  );
}
