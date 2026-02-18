import Replicate from 'replicate';
import logger from './logger';

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN?.trim() ?? '',
});

/**
 * Segmentation: Detect walls, rooms, doors, windows from floorplan image
 * Model: fadyazizz/floorplanto3d or similar Mask R-CNN model
 */
export async function runFloorplanSegmentation(imageUrl: string) {
  try {
    logger.info({ imageUrl }, 'Starting floorplan segmentation');

    const output = await replicate.run(
      'andreasjansson/blip-2:4b32258c42e9efd4288bb9910bc532a69727f9acd26aa08e175713a0a857a608',
      {
        input: {
          image: imageUrl,
          task: 'visual_question_answering',
          question: 'Describe this floorplan layout in detail, including rooms, walls, and openings',
        },
      }
    );

    logger.info({ output }, 'Segmentation completed');
    return parseSegmentationOutput(output);
  } catch (error) {
    logger.error({ error, imageUrl }, 'Segmentation failed');
    throw new Error(`Segmentation failed: ${error}`);
  }
}

/**
 * ControlNet Visualization: Generate photorealistic interior from floorplan contours
 * Model: rossjillian/controlnet or thibaud/controlnet-sd21
 */
export async function runControlNetVisualization(params: {
  controlImageUrl: string;
  prompt: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
}) {
  try {
    const {
      controlImageUrl,
      prompt,
      negativePrompt = 'blurry, low quality, distorted, text, watermark',
      width = 1024,
      height = 1024,
    } = params;

    logger.info({ prompt, controlImageUrl }, 'Starting ControlNet visualization');

    const output = await replicate.run(
      'rossjillian/controlnet:795433b19458d0f4fa172a7ccf93178d2adb1cb8ab2ad6c8faecc48d488cc2cf',
      {
        input: {
          image: controlImageUrl,
          prompt,
          negative_prompt: negativePrompt,
          structure: 'canny', // edge detection
          num_samples: 1,
          image_resolution: Math.max(width, height),
          guidance_scale: 9,
          num_inference_steps: 20,
        },
      }
    );

    logger.info({ output }, 'ControlNet visualization completed');

    // Output is array of image URLs
    const imageUrl = Array.isArray(output) ? output[0] : output;
    return imageUrl as string;
  } catch (error) {
    logger.error({ error, params }, 'ControlNet visualization failed');
    throw new Error(`ControlNet visualization failed: ${error}`);
  }
}

/**
 * Parse segmentation output into structured format
 * TODO: Implement actual parsing based on model output format
 */
function parseSegmentationOutput(output: any) {
  // Placeholder implementation
  // In reality, need to parse masks, extract room boundaries, etc.
  return {
    rooms: [],
    walls: [],
    doors: [],
    windows: [],
    contours: '', // URL to contours image
    raw: output,
  };
}

/**
 * Map our style names to virtual-staging model parameters
 */
export function getVirtualStagingInput(style: string) {
  const styleMap: Record<string, { furniture_style: string; furniture_items: string }> = {
    modern: {
      furniture_style: 'Modern Organic',
      furniture_items: 'sofa, armchair, coffee table, TV stand, rug, side table, floor lamp, artwork, decorative objects',
    },
    scandinavian: {
      furniture_style: 'Scandinavian',
      furniture_items: 'sofa, armchair, coffee table, wooden side table, rug, table lamp, plants, wall art, cushions',
    },
    minimalist: {
      furniture_style: 'Minimalist Contemporary',
      furniture_items: 'sofa, coffee table, floor lamp, minimal side table, simple rug, single artwork',
    },
  };
  return styleMap[style] || styleMap.modern;
}

/**
 * Create an async Replicate prediction for virtual staging.
 * Returns prediction ID immediately — Replicate calls webhook when done.
 */
export async function createVirtualStagingPrediction(params: {
  imageUrl: string;
  style: string;
  webhookUrl: string;
}): Promise<string> {
  const { imageUrl, style, webhookUrl } = params;
  const { furniture_style, furniture_items } = getVirtualStagingInput(style);

  logger.info({ imageUrl, style }, 'Creating async virtual staging prediction');

  const prediction = await replicate.predictions.create({
    version: '635d607efc6e3a6016ef6d655327cd35f3d792e84b8f110688b04498c6e94cfb',
    input: {
      replicate_api_key: process.env.REPLICATE_API_TOKEN?.trim(),
      image: imageUrl,
      room: 'Living Room',
      furniture_items,
      furniture_style,
    },
    webhook: webhookUrl,
    webhook_events_filter: ['completed'],
  });

  logger.info({ predictionId: prediction.id, style }, 'Prediction created async');
  return prediction.id;
}

/**
 * Virtual Staging: Transform floorplan/room image into furnished space
 * Model: proplabs/virtual-staging
 */
export async function runVirtualStaging(params: {
  imageUrl: string;
  style: string;
  viewType?: 'top' | 'isometric' | 'perspective';
}) {
  try {
    const { imageUrl, style, viewType = 'perspective' } = params;

    logger.info({ imageUrl, style, viewType }, 'Starting virtual staging');

    // Map our styles to furniture styles recognized by the model
    const furnitureStyleMap: Record<string, string> = {
      modern: 'Modern Organic',
      scandinavian: 'Scandinavian',
      minimalist: 'Minimalist Contemporary',
    };

    // Get room type based on view (fallback to Living Room)
    const roomMap: Record<string, string> = {
      top: 'Living Room',
      isometric: 'Living Room',
      perspective: 'Living Room',
    };

    const furnitureStyle = furnitureStyleMap[style] || 'Modern Organic';
    const room = roomMap[viewType] || 'Living Room';

    // Define furniture items based on style
    const furnitureItemsMap: Record<string, string> = {
      modern:
        'sofa, armchair, coffee table, TV stand, rug, side table, floor lamp, artwork, decorative objects',
      scandinavian:
        'sofa, armchair, coffee table, wooden side table, rug, table lamp, plants, wall art, cushions',
      minimalist:
        'sofa, coffee table, floor lamp, minimal side table, simple rug, single artwork',
    };

    const furnitureItems = furnitureItemsMap[style] || furnitureItemsMap.modern;

    const output = await replicate.run(
      'proplabs/virtual-staging:635d607efc6e3a6016ef6d655327cd35f3d792e84b8f110688b04498c6e94cfb',
      {
        input: {
          image: imageUrl,
          room,
          furniture_items: furnitureItems,
          furniture_style: furnitureStyle,
        },
      }
    );

    logger.info({ output }, 'Virtual staging completed');

    // Output is image URL or array of URLs
    const resultUrl = Array.isArray(output) ? output[0] : output;
    return resultUrl as string;
  } catch (error) {
    logger.error({ error, params }, 'Virtual staging failed');
    throw new Error(`Virtual staging failed: ${error}`);
  }
}

/**
 * Generate visualization prompts for different styles and views
 */
export function buildVisualizationPrompt(
  style: string,
  viewType: 'top' | 'isometric' | 'perspective'
): string {
  const stylePrompts: Record<string, string> = {
    modern:
      'modern interior design, clean lines, minimal furniture, contemporary, high-end materials',
    scandinavian:
      'scandinavian interior, wooden floors, natural light, cozy, hygge, warm tones',
    minimalist:
      'minimalist interior, white walls, spacious, simple, zen, uncluttered',
  };

  const viewPrompts: Record<string, string> = {
    top: 'top-down view, birds eye view, architectural floor plan visualization, overhead perspective',
    isometric:
      'isometric view, 45 degree angle, technical illustration, 3D axonometric projection',
    perspective:
      'realistic perspective, eye-level view, photorealistic, 8k, professional photography',
  };

  const basePrompt = `${stylePrompts[style] || stylePrompts.modern}, ${
    viewPrompts[viewType] || viewPrompts.perspective
  }`;

  return `${basePrompt}, high quality, professional interior design, natural lighting, detailed, architectural visualization`;
}
