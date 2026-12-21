export function isOpenAiConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

export function isDeviceKeyConfigured(): boolean {
  return Boolean(process.env.OPS_DEVICE_API_KEY && process.env.OPS_DEVICE_API_KEY.length >= 16);
}
