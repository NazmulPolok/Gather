import { ApiError, parseErrorBody } from './errors';

export type UploadFile = { uri: string; name: string; mimeType: string };

export type UploadHandle = {
  promise: Promise<unknown>;
  cancel: () => void;
};

export const UPLOAD_ABORTED = 'aborted' as const;

/**
 * Multipart upload with progress and cancel. Uses XMLHttpRequest because `fetch` has no upload progress.
 * The file is referenced by its local URI; that URI never leaves the device as a message field.
 */
export function uploadFile(options: {
  url: string;
  token: string | null;
  file: UploadFile;
  field?: string;
  timeoutMs?: number;
  onProgress?: (fraction: number) => void;
}): UploadHandle {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<unknown>((resolve, reject) => {
    const form = new FormData();
    form.append(options.field ?? 'file', {
      uri: options.file.uri,
      name: options.file.name,
      type: options.file.mimeType,
    } as unknown as Blob);

    xhr.open('POST', options.url);
    xhr.setRequestHeader('Accept', 'application/json');
    if (options.token) xhr.setRequestHeader('Authorization', `Bearer ${options.token}`);
    xhr.timeout = options.timeoutMs ?? 120_000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) options.onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      let body: unknown;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        body = undefined;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body);
        return;
      }
      const { message, fieldErrors } = parseErrorBody(body);
      reject(
        new ApiError({
          status: xhr.status,
          code: 'http',
          message: message ?? `Upload failed (${xhr.status})`,
          fieldErrors,
        }),
      );
    };
    xhr.onerror = () =>
      reject(new ApiError({ status: 0, code: 'network', message: 'Network request failed' }));
    xhr.ontimeout = () =>
      reject(new ApiError({ status: 0, code: 'timeout', message: 'Upload timed out' }));
    xhr.onabort = () =>
      reject(new ApiError({ status: 0, code: UPLOAD_ABORTED, message: 'Upload cancelled' }));
    xhr.send(form);
  });
  return { promise, cancel: () => xhr.abort() };
}
