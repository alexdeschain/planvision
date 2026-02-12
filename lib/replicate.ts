import Replicate from 'replicate';
import logger from './logger';

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN!,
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
