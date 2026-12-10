// Local-only: returns empty params — no Base44 platform needed.
export function getAppParams() {
  return {
    appId: "local",
    token: null,
    functionsVersion: null,
    appBaseUrl: "",
  };
}
