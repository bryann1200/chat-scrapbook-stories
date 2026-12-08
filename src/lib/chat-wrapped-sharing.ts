// Called only from the mounted browser controller and its click handlers.
export function downloadImage(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function shareImage(file: File): Promise<"shared" | "downloaded" | "cancelled"> {
  try {
    if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] })) {
      // No await before this call: native sharing requires the original click.
      await navigator.share({ files: [file], title: "Chat Wrapped" });
      return "shared";
    }
  } catch (error) {
    if (typeof error === "object" && error !== null && "name" in error && error.name === "AbortError") return "cancelled";
    // Unsupported files, permissions, and blocked preview frames use the download path.
  }
  downloadImage(file);
  return "downloaded";
}