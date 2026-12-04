import { z } from 'zod';
import { isUsable, type Device, type VoiceIntent } from '@/lib/voice-controller/types';
import { isLocalMutation } from '@/lib/android/agent/request-origin';
import type { CrossPlatformExecutor } from '@/lib/voice-controller/executor';

const bodySchema = z.object({
  reference: z.string().uuid(),
  confirmed: z.boolean().default(false),
});

type FleetPlan = {
  intent: VoiceIntent;
  devices: Pick<Device, 'id' | 'serial' | 'platform'>[];
  expiresAt: number;
};

type FleetState = {
  controller?: {
    deviceManager: { scan: () => Promise<Device[]> };
    executor: Pick<CrossPlatformExecutor, 'execute'>;
  };
  plans: Map<string, FleetPlan>;
  active: boolean;
  stopRequested?: boolean;
};

const root = globalThis as typeof globalThis & { __phoneCommanderFleetState?: FleetState };

export async function POST(request: Request) {
  if (!isLocalMutation(request)) {
    return Response.json({ error: 'Origin không hợp lệ.' }, { status: 403 });
  }
  const raw = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: 'Yêu cầu stream không hợp lệ.' }, { status: 400 });
  }

  const state = root.__phoneCommanderFleetState;
  if (!state?.controller) {
    return Response.json({ error: 'Bộ điều phối chưa khởi tạo. Hãy quét lại thiết bị.' }, { status: 409 });
  }
  if (state.active) {
    return Response.json({ error: 'Một nhóm thiết bị đang chạy. Chờ hoàn tất hoặc bấm Dừng.' }, { status: 409 });
  }
  const plan = state.plans.get(parsed.data.reference);
  if (!plan || plan.expiresAt <= Date.now()) {
    state.plans.delete(parsed.data.reference);
    return Response.json({ error: 'Kế hoạch hết hạn hoặc đã dùng. Hãy gửi lại lệnh.' }, { status: 409 });
  }
  if (plan.intent.need_confirmation && !parsed.data.confirmed) {
    return Response.json({ error: 'Cần xác nhận trước khi thực thi thao tác nhạy cảm.' }, { status: 409 });
  }

  state.active = true;
  state.stopRequested = false;
  state.plans.delete(parsed.data.reference);

  const streamAbort = new AbortController();
  const signal = AbortSignal.any([request.signal, streamAbort.signal]);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controllerStream) {
      const send = (event: string, data: unknown) => {
        try {
          controllerStream.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          // stream closed by client
        }
      };

      try {
        send('status', { message: 'Đang kiểm tra kết nối từng thiết bị...' });
        const devices = await state.controller!.deviceManager.scan();
        if (state.stopRequested) {
          send('error', { error: 'Đã dừng trước khi gửi lệnh tới thiết bị.' });
          return;
        }
        const unchanged = plan.devices.every((expected) =>
          devices.some(
            (cur) =>
              cur.id === expected.id &&
              cur.serial === expected.serial &&
              cur.platform === expected.platform &&
              isUsable(cur),
          ),
        );
        if (!unchanged) {
          send('error', { error: 'Kết nối thiết bị đã thay đổi. Hãy quét và gửi lại lệnh.' });
          return;
        }

        const devicesById = new Map(devices.map(device => [device.id, device]));
        send('status', { message: `Đang thực thi và xác minh từng bước trên ${plan.devices.length} máy...` });
        const report = await state.controller!.executor.execute(plan.intent, {
          confirmed: parsed.data.confirmed,
          verifySteps: true,
          signal,
          onVerification: (deviceId, step) => send('step', {
            deviceId,
            message: `${devicesById.get(deviceId)?.name ?? deviceId} · Bước ${step.step} · ${step.status === 'VERIFIED' ? 'Đã xác minh' : 'Chưa xác minh'} · ${step.detail}`,
          }),
        });

        send('done', {
          success: true,
          report,
          devices: plan.devices.map((expected) => ({
            ...expected,
            name: devicesById.get(expected.id)?.name ?? expected.id,
          })),
        });
      } catch (err) {
        send('error', { error: err instanceof Error ? err.message : 'Lỗi thực thi stream.' });
      } finally {
        state.active = false;
        state.stopRequested = false;
        try {
          controllerStream.close();
        } catch {
          // already closed
        }
      }
    },
    cancel() { streamAbort.abort(); },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
