/**
 * Unified AI Video Provider Adapter for Alibaba Wan 3.0 & ByteDance Seedance.
 * Routes live requests through /api/proxy to avoid browser CORS restrictions,
 * and provides an Offline Simulation Mode for zero-key testing.
 */

const DEFAULT_ENDPOINTS = {
  dashscope: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis',
  ark: 'https://ark.cn-beijing.volces.com/api/v3/contents/generations/tasks',
  aggregator: 'https://queue.fal.run/fal-ai/wan/v3/image-to-video',
};

export function buildProviderPayload({ model, mode, prompt, startFrame, endFrame, refFrames, provider }) {
  if (provider === 'ark' || (provider === 'mock' && model.startsWith('seedance'))) {
    // ByteDance Ark Seedance multimodal task schema
    const content = [{ type: 'text', text: prompt }];
    if (mode === 'first-last') {
      if (startFrame) content.push({ type: 'image_url', image_url: { url: startFrame }, role: 'first_frame' });
      if (endFrame) content.push({ type: 'image_url', image_url: { url: endFrame }, role: 'last_frame' });
    } else if (mode === 'i2v') {
      if (startFrame) content.push({ type: 'image_url', image_url: { url: startFrame }, role: 'first_frame' });
    } else if (mode === 'multi-ref') {
      const refs = refFrames.length > 0 ? refFrames : [startFrame, endFrame].filter(Boolean);
      for (const r of refs) {
        content.push({ type: 'image_url', image_url: { url: r }, role: 'reference_image' });
      }
    }
    return {
      model,
      content,
      parameters: {
        duration: 5,
        ratio: '16:9',
        resolution: model.includes('2.5') ? '1080p' : '720p',
      },
    };
  }

  if (provider === 'aggregator') {
    return {
      model,
      prompt,
      image_url: startFrame || refFrames[0] || null,
      end_image_url: mode === 'first-last' ? endFrame : null,
      reference_images: mode === 'multi-ref' ? refFrames : undefined,
      aspect_ratio: '16:9',
    };
  }

  // Default: Alibaba DashScope Wan 3.0 schema
  const input = { prompt };
  if (mode === 'first-last') {
    if (startFrame) input.first_frame_url = startFrame;
    if (endFrame) input.last_frame_url = endFrame;
  } else if (mode === 'i2v') {
    if (startFrame) input.img_url = startFrame;
  } else if (mode === 'multi-ref') {
    input.ref_images_url = refFrames.length > 0 ? refFrames : [startFrame].filter(Boolean);
  }

  return {
    model,
    input,
    parameters: {
      size: model.includes('prime') ? '1920*1080' : '1280*720',
      duration: 5,
      prompt_extend: true,
    },
  };
}

export async function submitVideoGeneration({
  provider,
  endpoint,
  apiKey,
  payload,
  onProgress,
}) {
  if (provider === 'mock') {
    return runMockSimulation(onProgress);
  }

  if (!apiKey) {
    throw new Error('請先填入 API Key，或切換回「離線模擬預覽模式」。');
  }

  const targetUrl = endpoint?.trim() || DEFAULT_ENDPOINTS[provider];
  if (!targetUrl) {
    throw new Error('請提供有效的 API Endpoint URL。');
  }

  onProgress(20, 'SUBMITTED', '已透過本機代理送出任務...');

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
    'X-Target-Url': targetUrl,
  };
  if (provider === 'dashscope') {
    headers['X-DashScope-Async'] = 'enable';
  }

  const res = await fetch('/api/proxy', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.error || `API 錯誤 (${res.status})`);
  }

  onProgress(55, 'PROCESSING', '任務已建立，正在輪詢雲端生成結果...');

  // Handle DashScope or Ark async task polling if task_id / id is returned
  const taskId = data.output?.task_id || data.id;
  if (!taskId) {
    // Immediate result (e.g. synchronous gateway)
    const videoUrl = data.video?.url || data.output?.video_url || data.data?.[0]?.url;
    if (!videoUrl) {
      throw new Error('任務已送出，但回傳格式中未包含 video_url，請檢視 Payload/回應。');
    }
    onProgress(100, 'SUCCEEDED', 'AI 影片生成完成！');
    return { mode: 'live', videoUrl, raw: data };
  }

  const pollUrl =
    provider === 'dashscope'
      ? `https://dashscope.aliyuncs.com/api/v1/tasks/${taskId}`
      : `${targetUrl.replace(/\/$/, '')}/${taskId}`;

  for (let attempt = 0; attempt < 40; attempt++) {
    await new Promise((r) => setTimeout(r, 3000));
    const pollRes = await fetch('/api/proxy', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'X-Target-Url': pollUrl,
      },
    });
    const pollData = await pollRes.json();
    const status = pollData.output?.task_status || pollData.status || 'RUNNING';

    if (status === 'SUCCEEDED' || status === 'completed') {
      const videoUrl =
        pollData.output?.video_url ||
        pollData.content?.video_url ||
        pollData.video?.url;
      onProgress(100, 'SUCCEEDED', 'AI 影片生成完成！');
      return { mode: 'live', videoUrl, raw: pollData };
    }
    if (status === 'FAILED' || status === 'failed') {
      throw new Error(pollData.output?.message || pollData.error?.message || '雲端生成失敗');
    }

    onProgress(Math.min(92, 55 + attempt * 2), 'PROCESSING', `雲端渲染中 (${status})...`);
  }

  throw new Error('輪詢逾時，請稍後在雲端控制台查看任務進度。');
}

async function runMockSimulation(onProgress) {
  onProgress(25, 'SUBMITTED', '模擬模式：驗證首尾幀與運鏡 Prompt...');
  await new Promise((r) => setTimeout(r, 600));
  onProgress(60, 'PROCESSING', '模擬模式：正在合成 16:9 電影級過渡預覽...');
  await new Promise((r) => setTimeout(r, 800));
  onProgress(100, 'SUCCEEDED', '模擬預覽完成！(填入 API Key 即可切換真實雲端生成)');
  return { mode: 'mock' };
}
