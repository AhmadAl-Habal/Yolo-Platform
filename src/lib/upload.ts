export type UploadResponse = { ok: boolean; status: number; body: unknown; headers: Headers };

export function uploadFormData(url: string, data: FormData, callbacks: { onProgress?: (percent: number | null) => void; onUploaded?: () => void } = {}): Promise<UploadResponse> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.upload.onprogress = (event) => callbacks.onProgress?.(event.lengthComputable && event.total > 0 ? Math.round((event.loaded / event.total) * 100) : null);
    request.upload.onload = () => callbacks.onUploaded?.();
    request.onerror = () => reject(new Error("The network connection was interrupted. Try again."));
    request.onabort = () => reject(new Error("The upload was cancelled."));
    request.onload = () => {
      let body: unknown;
      try { body = JSON.parse(request.responseText); } catch { body = { error: request.responseText || "The server returned an unreadable response." }; }
      resolve({ ok: request.status >= 200 && request.status < 300, status: request.status, body, headers: new Headers(request.getAllResponseHeaders().trim().split(/[\r\n]+/).filter(Boolean).map((line): [string, string] => { const index = line.indexOf(":"); return [line.slice(0, index).trim(), line.slice(index + 1).trim()]; })) });
    };
    request.send(data);
  });
}
