import { handleSettingsRequest, type WorkerEnv } from '../../worker/index';

export interface PagesContext {
  request: Request;
  env: Pick<WorkerEnv, 'SETTINGS_SECRET'>;
}

export async function onRequest(context: PagesContext): Promise<Response> {
  return handleSettingsRequest(context.request, context.env);
}
