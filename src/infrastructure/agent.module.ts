import type { ModelRuntime } from '@earendil-works/pi-coding-agent';

let cachedModule: any = null;
let cachedModelRuntime: ModelRuntime | null = null;

export async function getAgentModule() {
  if (!cachedModule) {
    cachedModule = await eval("import('@earendil-works/pi-coding-agent')");
  }
  return cachedModule;
}

export async function getModelRuntime() {
  if (!cachedModelRuntime) {
    const agentModule = await getAgentModule();
    cachedModelRuntime = await agentModule.ModelRuntime.create();
  }
  return cachedModelRuntime;
}
