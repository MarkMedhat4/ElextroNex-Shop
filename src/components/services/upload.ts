/** Uploads one file to a service request. Returns false on any failure. */
export async function uploadAttachment(requestId: string, file: File): Promise<boolean> {
  const body = new FormData();
  body.set("file", file);
  try {
    const res = await fetch(`/api/service-requests/${requestId}/attachments`, { method: "POST", body });
    return res.ok;
  } catch {
    return false;
  }
}
