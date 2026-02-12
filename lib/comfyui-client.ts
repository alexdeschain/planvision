import axios, { AxiosInstance } from 'axios';
import logger from './logger';

interface ComfyUIConfig {
  serverUrl: string;
  authUser: string;
  authPass: string;
  clientId: string;
}

class ComfyUIClient {
  private api: AxiosInstance;
  private config: ComfyUIConfig;
  private websocket: WebSocket | null = null;

  constructor(config: ComfyUIConfig) {
    this.config = config;

    // Create axios instance with basic auth
    this.api = axios.create({
      baseURL: config.serverUrl,
      auth: {
        username: config.authUser,
        password: config.authPass,
      },
      timeout: 120000, // 2 minutes
    });
  }

  /**
   * Upload image to ComfyUI server
   */
  async uploadImage(imageData: Buffer | Blob, filename: string): Promise<string> {
    try {
      // Convert Buffer to Blob for FormData compatibility
      const blob = Buffer.isBuffer(imageData) ? new Blob([new Uint8Array(imageData)]) : imageData;

      const formData = new FormData();
      formData.append('image', blob, filename);
      formData.append('overwrite', 'true');

      const response = await this.api.post('/upload/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      logger.info({ filename, response: response.data }, 'Image uploaded to ComfyUI');
      return response.data.name; // Returns uploaded filename
    } catch (error) {
      logger.error({ error, filename }, 'Failed to upload image to ComfyUI');
      throw new Error(`Failed to upload image: ${error}`);
    }
  }

  /**
   * Queue a prompt for generation
   * Since NO ControlNet, we use simple text-to-image workflow
   */
  async queuePrompt(workflow: any): Promise<string> {
    try {
      const response = await this.api.post('/prompt', {
        prompt: workflow,
        client_id: this.config.clientId,
      });

      const promptId = response.data.prompt_id;
      logger.info({ promptId }, 'Prompt queued in ComfyUI');
      return promptId;
    } catch (error) {
      logger.error({ error }, 'Failed to queue prompt in ComfyUI');
      throw new Error(`Failed to queue prompt: ${error}`);
    }
  }

  /**
   * Get prompt history (to retrieve generated image)
   */
  async getHistory(promptId: string): Promise<any> {
    try {
      const response = await this.api.get(`/history/${promptId}`);
      return response.data[promptId];
    } catch (error) {
      logger.error({ error, promptId }, 'Failed to get history from ComfyUI');
      throw new Error(`Failed to get history: ${error}`);
    }
  }

  /**
   * Wait for prompt completion
   */
  async waitForCompletion(promptId: string, timeout: number = 120000): Promise<any> {
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      const history = await this.getHistory(promptId);

      if (history && history.status && history.status.completed) {
        logger.info({ promptId }, 'Prompt completed in ComfyUI');
        return history;
      }

      // Wait 2 seconds before next poll
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }

    throw new Error(`Prompt ${promptId} timed out after ${timeout}ms`);
  }

  /**
   * Get generated image URL
   */
  getImageUrl(filename: string): string {
    return `${this.config.serverUrl}/view?filename=${filename}`;
  }

  /**
   * Build simple text-to-image workflow for Flux Klein (NO ControlNet)
   */
  buildFluxWorkflow(params: {
    prompt: string;
    negativePrompt?: string;
    width?: number;
    height?: number;
    steps?: number;
    cfg?: number;
  }) {
    const {
      prompt,
      negativePrompt = 'blurry, low quality',
      width = 1024,
      height = 1024,
      steps = 20,
      cfg = 7.5,
    } = params;

    // Simple Flux Klein workflow
    // NOTE: Node IDs and class_types may vary based on ComfyUI setup
    return {
      '1': {
        inputs: {
          ckpt_name: 'flux1-dev.safetensors', // Adjust model name
        },
        class_type: 'CheckpointLoaderSimple',
      },
      '2': {
        inputs: {
          text: prompt,
          clip: ['1', 1],
        },
        class_type: 'CLIPTextEncode',
      },
      '3': {
        inputs: {
          text: negativePrompt,
          clip: ['1', 1],
        },
        class_type: 'CLIPTextEncode',
      },
      '4': {
        inputs: {
          width,
          height,
          batch_size: 1,
        },
        class_type: 'EmptyLatentImage',
      },
      '5': {
        inputs: {
          seed: Math.floor(Math.random() * 1000000),
          steps,
          cfg,
          sampler_name: 'euler',
          scheduler: 'normal',
          denoise: 1.0,
          model: ['1', 0],
          positive: ['2', 0],
          negative: ['3', 0],
          latent_image: ['4', 0],
        },
        class_type: 'KSampler',
      },
      '6': {
        inputs: {
          samples: ['5', 0],
          vae: ['1', 2],
        },
        class_type: 'VAEDecode',
      },
      '7': {
        inputs: {
          filename_prefix: 'planus_',
          images: ['6', 0],
        },
        class_type: 'SaveImage',
      },
    };
  }
}

// Export singleton instance
export const comfyui = new ComfyUIClient({
  serverUrl: process.env.COMFYUI_SERVER_URL!,
  authUser: process.env.COMFYUI_AUTH_USER!,
  authPass: process.env.COMFYUI_AUTH_PASS!,
  clientId: process.env.COMFYUI_CLIENT_ID || 'planus-client',
});

/**
 * High-level function to generate image via ComfyUI
 */
export async function generateWithComfyUI(params: {
  prompt: string;
  width?: number;
  height?: number;
}): Promise<string> {
  try {
    logger.info({ prompt: params.prompt }, 'Starting ComfyUI generation');

    // Build workflow
    const workflow = comfyui.buildFluxWorkflow(params);

    // Queue prompt
    const promptId = await comfyui.queuePrompt(workflow);

    // Wait for completion
    const history = await comfyui.waitForCompletion(promptId);

    // Extract generated image filename
    const outputs = history.outputs as Record<string, any>;
    const saveImageNode = Object.values(outputs).find(
      (node: any) => node.images && node.images.length > 0
    ) as { images: Array<{ filename: string }> } | undefined;

    if (!saveImageNode || !saveImageNode.images || !saveImageNode.images[0]) {
      throw new Error('No image generated');
    }

    const filename = saveImageNode.images[0].filename;
    const imageUrl = comfyui.getImageUrl(filename);

    logger.info({ imageUrl, promptId }, 'ComfyUI generation completed');
    return imageUrl;
  } catch (error) {
    logger.error({ error, params }, 'ComfyUI generation failed');
    throw new Error(`ComfyUI generation failed: ${error}`);
  }
}
