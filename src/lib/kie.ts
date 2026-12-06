const DEFAULT_KIE_API_BASE = "https://api.kie.ai";
const DEFAULT_KIE_UPLOAD_BASE = "https://kieai.redpandaai.co";

function getKieConfig() {
  const apiKey = process.env.KIE_API_KEY;
  if (!apiKey) {
    throw new Error("Missing KIE_API_KEY environment variable.");
  }

  const apiBase = (process.env.KIE_API_BASE_URL || DEFAULT_KIE_API_BASE).replace(
    /\/+$/,
    ""
  );
  const uploadBase = (
    process.env.KIE_UPLOAD_BASE_URL || DEFAULT_KIE_UPLOAD_BASE
  ).replace(/\/+$/, "");

  return { apiKey, apiBase, uploadBase };
}

export interface KieCreateTaskRequest {
  model: string;
  callBackUrl?: string;
  input: Record<string, unknown>;
}

export interface KieCreateTaskResponse {
  code: number;
  msg?: string;
  message?: string;
  data?: {
    taskId?: string;
    recordId?: string;
  };
}

export interface KieRecordInfoResponse {
  code: number;
  msg?: string;
  data?: {
    taskId?: string;
    model?: string;
    state?: string;
    param?: string;
    resultJson?: string;
    failCode?: string;
    failMsg?: string;
    costTime?: number;
    completeTime?: number;
    createTime?: number;
  };
}

export async function createKieTask(
  payload: KieCreateTaskRequest
): Promise<KieCreateTaskResponse> {
  const { apiKey, apiBase } = getKieConfig();

  const res = await fetch(`${apiBase}/api/v1/jobs/createTask`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json()) as KieCreateTaskResponse;
  if (!res.ok || (data.code !== undefined && data.code !== 200)) {
    throw new Error(
      data.msg || data.message || `Kie.ai createTask failed with status ${res.status}`
    );
  }

  return data;
}

export async function getKieTaskStatus(
  taskId: string
): Promise<KieRecordInfoResponse> {
  const { apiKey, apiBase } = getKieConfig();

  const url = `${apiBase}/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`;
  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    cache: "no-store",
  });

  const data = (await res.json()) as KieRecordInfoResponse;
  if (!res.ok) {
    throw new Error(
      data.msg || `Kie.ai recordInfo failed with status ${res.status}`
    );
  }

  return data;
}

export async function uploadFileUrlToKie(params: {
  fileUrl: string;
  uploadPath?: string;
  fileName?: string;
}): Promise<string> {
  const { apiKey, uploadBase } = getKieConfig();

  const res = await fetch(`${uploadBase}/api/file-url-upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fileUrl: params.fileUrl,
      uploadPath: params.uploadPath ?? "makiflow/inputs",
      ...(params.fileName ? { fileName: params.fileName } : {}),
    }),
  });

  const json = (await res.json()) as {
    success?: boolean;
    code?: number;
    msg?: string;
    data?: {
      downloadUrl?: string;
      fileUrl?: string;
    };
  };

  const uploadedUrl = json.data?.downloadUrl || json.data?.fileUrl;
  if (!res.ok || !uploadedUrl) {
    throw new Error(
      json.msg || `Kie.ai file-url-upload failed with status ${res.status}`
    );
  }

  return uploadedUrl;
}
